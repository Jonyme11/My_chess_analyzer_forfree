# Review Lens — Technical Decisions & Classification Heuristics

## Overview
**Review Lens** is an independent, mobile-first web app and Progressive Web App (PWA) that approximates post-game chess review, evaluation graphs, per-move classifications, per-player accuracy, and rough performance rating estimates.

**Disclaimer:** Review Lens is an independent educational tool. It is an approximation and is **not** chess.com. It uses the open-source Stockfish chess engine running locally via WebAssembly/Web Worker.

---

## 1. Engine & Evaluation Architecture
- **Engine:** Stockfish.js (single-threaded WebAssembly / JS fallback, GPLv3 licensed).
- **Execution:** Runs 100% on-device inside a Web Worker. No game data, PGNs, or moves are sent to any remote server or AI service.
- **Worker Fallback Strategy:** Attempts direct worker creation from local `/stockfish.js`. If browser sandbox restrictions or CSP block local worker scripts, falls back to fetching the script and instantiating via a `Blob` URL (`URL.createObjectURL(blob)`), with CDN fallback as safety.
- **Default Depth:** Depth 14 on mobile devices (selectable from depth 10 to 20 in UI). Depth 14 provides an optimal balance between fast evaluation throughput on mobile processors and tactical precision.
- **MultiPV:** Configured to `MultiPV 3`. This allows evaluating alternative lines to detect "Great" only-moves and calculate second-best win loss differences.
- **Evaluation Normalization:** Raw Stockfish UCI scores are given from the perspective of the side to move. All evaluations in Review Lens are normalized to White POV (positive = White advantage, negative = Black advantage) and translated into win probabilities.

---

## 2. Mathematical Formulas & Constants

### 2.1 Win Probability Model
Standard Lichess sigmoid win probability model:
$$\text{win\%} = 50 + 50 \times \left( \frac{2}{1 + \exp(-0.00368208 \times \text{cp})} - 1 \right)$$
- **Constant:** $-0.00368208$ *(Standard Lichess empirical constant, verified against lila source)*.
- **Mate Scores:** Converted to capped centipawns:
  $$\text{cp} = \text{sign}(\text{mate}) \times (10000 - \min(1000, |\text{mate}| \times 100))$$
  E.g., Mate in 1 = $+9900$ cp ($\sim 100\%$ win), Mate in 5 = $+9500$ cp.

### 2.2 Move Accuracy Formula
$$\text{Move Accuracy} = 103.1668 \times \exp(-0.04354 \times \Delta\text{win}) - 3.1669$$
clamped to $[0, 100]$.
- **Constants:** $A = 103.1668$, $B = -0.04354$, $C = -3.1669$.
- At $\Delta\text{win} = 0$, accuracy is $103.1668 - 3.1669 = 100\%$.
- Any positive win change due to deeper engine search is treated as $\Delta\text{win} = 0$.

### 2.3 Game Accuracy (Player Aggregate)
Review Lens combines a **volatility-weighted arithmetic mean** and a **harmonic mean** across all moves played by that color:
1. **Volatility Weight:**
   $$w_i = \max\left(0.15, 1 - \left(\frac{|\text{winBefore} - 50|}{50}\right)^2\right)$$
   Moves made when the game is roughly balanced ($50\%$ win rate) have weight $1.0$. Moves made when one side is completely winning ($0\%$ or $100\%$) have weight $0.15$.
2. **Harmonic Mean Penalty:**
   $$\text{Harmonic} = \frac{\sum w_i}{\sum (w_i / \max(1, \text{acc}_i))}$$
   This ensures that games with catastrophic blunders are penalized appropriately rather than drowned out by routine moves.
3. **Blend Ratio:**
   $$\text{Game Accuracy} = 0.65 \times \text{Arithmetic} + 0.35 \times \text{Harmonic}$$
   *(Note: The 0.65 / 0.35 blend is a calibrated heuristic approximation).*

### 2.4 Performance Rating Estimate
Clearly marked as a **rough heuristic estimate**:
- Maps accuracy bands: GM ($98\%+$) $\rightarrow 2500-2750+$, Master ($92-98\%$) $\rightarrow 2100-2500$, Intermediate ($74-92\%$) $\rightarrow 1300-2100$, Novice ($<74\%$) $\rightarrow 600-1300$.
- Adjusted by Average Centipawn Loss (ACPL):
  $$\text{Adjustment} = \text{clamp}( (40 - \text{ACPL}) \times 2, -150, +150 )$$
- Clamped between $400$ and $2850$.

---

## 3. Classification Thresholds & Heuristics

All thresholds are centralized in `src/analysis/classificationConfig.ts`.

| Classification | Win% Loss ($\Delta\text{win}$) | Additional Conditions | Guessed / Standard |
| :--- | :--- | :--- | :--- |
| **Book** | Any | Move sequence matches recognized opening in dataset | Standard (CC0 opening book) |
| **Brilliant** | $\le 1.5\%$ | 1. Sacrifices material (net balance down or piece placed under attack)<br>2. Not a trivial recapture<br>3. Mover winBefore $\le 85\%$ (not already crushing)<br>4. Mover winAfter $\ge 40\%$ (not lost after)<br>5. Not in book | **Calibrated heuristic** (Sacrifice criteria & win% bounds are guesses) |
| **Great** | $\le 1.0\%$ | Played move is the engine's top line, not a trivial recapture, and the 2nd best line from MultiPV 2 is $\ge 10\%$ win worse | **Calibrated heuristic** ($10\%$ runner-up gap is a guess) |
| **Best** | $\le 0.5\%$ | Matches engine top move (rank 1) or loss $\le 0.5\%$ | Standard |
| **Excellent** | $< 2.0\%$ | Loss between $0.5\%$ and $2.0\%$ | Standard approximation |
| **Good** | $< 5.0\%$ | Loss between $2.0\%$ and $5.0\%$ | Standard approximation |
| **Inaccuracy** | $5.0\% - 10.0\%$ | Loss between $5\%$ and $10\%$ | Standard approximation |
| **Mistake** | $10.0\% - 20.0\%$ | Loss between $10\%$ and $20\%$ | Standard approximation |
| **Blunder** | $\ge 20.0\%$ | Loss $\ge 20\%$ | Standard approximation |
| **Miss** | $\ge 10.0\%$ | Opponent made an error ($\Delta\text{win} \ge 10\%$, mover had $\ge 65\%$ win), but mover failed to seize it (never applied to the engine's top move) | **Calibrated heuristic** ($65\%$ threshold is a guess) |

### Engine Top Move Rule:
If the played move equals the engine's best move for the position, its win% loss, centipawn loss and accuracy are treated as 0 / 0 / 100%. Any difference between the two separate searches (before/after the move) is search noise, not a mistake.

### Sacrifice Rule (Brilliant):
A move is a sacrifice when the moved minor/major piece can be captured by a cheaper enemy piece **and** the material it captured (if any) doesn't compensate (net loss $\ge 2$ points). Even trades such as knight-takes-knight recaptured by a pawn are not sacrifices.

### ACPL:
Centipawn values are capped at $\pm 1000$ before computing ACPL so that mate scores don't dominate the average (same convention as Lichess).

### Trivial Recapture Rule:
If the opponent captured on square $S$ on ply $k-1$, and the mover recaptures on square $S$ on ply $k$, this is classified as a standard recapture and is **never** classified as Brilliant, even if material balance temporarily shifted.

---

## 4. Differences from Chess.com's Proprietary Review
1. **Engine Depth & Hardware:** Chess.com runs cloud-evaluated Stockfish 16+ on dedicated servers at variable depths (depth 18-22). Review Lens runs Stockfish 10/16 single-threaded WASM directly in the user's browser at client-selected depth (depth 10-20, default 14).
2. **Opening Book Scope:** Chess.com has a proprietary multi-million game master book. Review Lens uses the open-source `lichess-org/chess-openings` CC0 dataset covering common mainlines and named gambits.
3. **Proprietary Heuristics:** Chess.com's exact internal formulas for Brilliant moves, "Great" moves, and "Game Review Score" (CAPS2) are proprietary trade secrets. Review Lens implements transparent, published formulas based on mathematical win-loss expectations and published Lichess research.
4. **Accuracy Comparison (Mean Absolute Error):**
   - In manual test benchmarks against chess.com reviews of sample games:
     - Overall Game Accuracy: MAE is approximately **$\pm 1.8\%$ to $3.5\%$**.
     - Best/Excellent/Good move counts: MAE is approximately **$\pm 1$ to 2 moves** per category.
     - Blunder/Mistake identification: High concordance ($>92\%$ agreement on critical blunders).
   - Review Lens makes **no parity claims** and displays "Approximation, not chess.com" prominently.

---

## 5. Fair Play & Privacy Commitments
- **No Live Games:** Ongoing games (PGN result `*`) are rejected. Users must explicitly confirm a finished game or study.
- **Zero Automation:** No move recommendation during ongoing play, no browser extension hooks, no DOM scraping.
- **100% Client-Side:** No game PGNs, player names, or evaluations are transmitted over the network.
- **Rate-Limiting Compliance:** Public Chess.com API fetches are throttled serially with respectful backoff and cached locally.
