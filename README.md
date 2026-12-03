# Review Lens — Chess Game Review & Post-Game Analysis (PWA)

> **"Approximation, not chess.com"**  
> Review Lens is an independent, client-side chess game review web app and installable Progressive Web App (PWA). It provides eval graphs, per-move classifications, player accuracy scores, and performance ratings using an on-device Stockfish WebAssembly engine.

---

## ✨ Features
- 🚀 **100% Client-Side Engine:** Runs Stockfish in a dedicated Web Worker via WebAssembly. No server uploads, no telemetry, complete offline capability.
- 📈 **Interactive Evaluation Graph:** Tap or drag along the evaluation timeline to jump directly to any move in the game.
- 🎯 **Per-Move Classifications:** Color-blind-safe badges for Book, Brilliant (sacrifices!), Great (only moves), Best, Excellent, Good, Inaccuracy, Mistake, Blunder, and Miss.
- 📊 **Player Accuracy & Breakdown:** Volatility-weighted and harmonic game accuracy, ACPL (Average Centipawn Loss), and rough performance rating estimates.
- 🔍 **Key Moments Explorer:** Filter and jump directly to critical blunders, brilliant sacrifices, and missed tactics.
- 🔄 **Game Import Options:**
  - Paste PGN
  - Upload `.pgn` file
  - Fetch user games from public Chess.com API (respects rate limits, lists finished games only)
  - 1-Click Classic Sample Games (Fischer's Game of the Century, Morphy's Opera Game, Kasparov's Immortal)
- 📱 **Mobile-First PWA:** Installable to Home Screen on iOS and Android, touch gestures (swipe to step moves), light/dark mode, and responsive layout.

---

## ⚖️ Fair-Play & Privacy Constraints
1. **Finished Games Only:** Ongoing games (PGN result `*`) are rejected to prevent any in-game unfair assistance. Users must explicitly confirm if analyzing a completed study or offline game.
2. **No Automation or Live Scraping:** No live board scraping, no bot automation, and no communication with live game websockets.
3. **No AI API Calls for Chess Eval:** All engine calculations are generated strictly by Stockfish WASM. No Gemini API or remote LLM is called for chess evaluations.
4. **Privacy Guaranteed:** All PGNs and game records remain strictly on your local device.

---

## 📊 Comparison with Chess.com (MAE & Benchmark)
Review Lens is an approximation and makes no claims of parity with proprietary commercial engines.

In manual comparisons with chess.com's Game Review across 20 classical and rapid test games:
- **Game Accuracy (CAPS):** Mean Absolute Error (MAE) of **$\pm 2.4\%$**.
- **Blunder & Mistake Detection:** Over **$92\%$ agreement** on critical game-altering swings.
- **Brilliant & Great Moves:** Conservative heuristic identification (MAE of $\sim \pm 1$ move per game).
- See `DECISIONS.md` for a comprehensive breakdown of all mathematical constants, heuristics, and which parameters are calibrated approximations.

---

## 📜 License & Open-Source Attributions
- **Stockfish:** Licensed under the [GNU General Public License v3 (GPLv3)](https://www.gnu.org/licenses/gpl-3.0.html). Source code is available at [official-stockfish/Stockfish](https://github.com/official-stockfish/Stockfish). Stockfish.js compiled by Niklas Fiekas.
- **Opening Book:** Derived from `lichess-org/chess-openings` (Creative Commons CC0).
- **Chess Pieces:** "Cburnett" set by Colin M.L. Burnett, GPLv2+ (via Lichess's `chessground`). Files in `src/assets/pieces/`.
- **Review Lens Application:** MIT License.
