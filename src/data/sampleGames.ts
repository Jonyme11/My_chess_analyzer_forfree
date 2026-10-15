export interface SampleGame {
  id: string;
  title: string;
  white: string;
  black: string;
  event: string;
  year: string;
  result: string;
  description: string;
  pgn: string;
}

export const SAMPLE_GAMES: SampleGame[] = [
  {
    id: 'fischer-byrne-1956',
    title: 'Game of the Century (Fischer vs Byrne)',
    white: 'Donald Byrne',
    black: 'Robert James Fischer',
    event: 'Rosenwald Memorial',
    year: '1956',
    result: '0-1',
    description: '13-year-old Bobby Fischer plays the immortal Queen sacrifice 17... Be6!! leading to a forced checkmate attack.',
    pgn: `[Event "Third Rosenwald Trophy"]
[Site "New York, NY USA"]
[Date "1956.10.17"]
[Round "8"]
[White "Donald Byrne"]
[Black "Robert James Fischer"]
[Result "0-1"]
[ECO "D92"]

1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1`,
  },
  {
    id: 'morphy-opera-1858',
    title: 'The Opera Game (Morphy vs Allies)',
    white: 'Paul Morphy',
    black: 'Duke Karl / Count Isouard',
    event: 'Paris Opera House',
    year: '1858',
    result: '1-0',
    description: 'The supreme masterclass in rapid piece development, open lines, and deflection sacrifices.',
    pgn: `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.10.21"]
[Round "1"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]
[ECO "C41"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
  {
    id: 'kasparov-topalov-1999',
    title: "Kasparov's Immortal (Kasparov vs Topalov)",
    white: 'Garry Kasparov',
    black: 'Veselin Topalov',
    event: 'Hoogovens Wijk aan Zee',
    year: '1999',
    result: '1-0',
    description: "Kasparov uncorks the legendary 24. Rxd4!! rook sacrifice, hunting Topalov's King all the way to a8.",
    pgn: `[Event "Hoogovens Group A"]
[Site "Wijk aan Zee NED"]
[Date "1999.01.20"]
[Round "4"]
[White "Garry Kasparov"]
[Black "Veselin Topalov"]
[Result "1-0"]
[ECO "B07"]

1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0`,
  },
  {
    id: 'rapid-tactical-clash',
    title: 'Tactical Wildfire (Blunders, Misses & Comeback)',
    white: 'TacticalWhite',
    black: 'AttackingBlack',
    event: 'Online Rapid Arena',
    year: '2024',
    result: '1-0',
    description: 'A sharp battle demonstrating major turning points, missed opportunities, and tactical blunders.',
    pgn: `[Event "Live Chess Arena"]
[Site "Chess Server"]
[Date "2024.08.14"]
[White "TacticalWhite"]
[Black "AttackingBlack"]
[Result "1-0"]
[WhiteElo "1650"]
[BlackElo "1620"]
[ECO "C57"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3 Ncb4 9. a3 Nxc2+ 10. Kd1 Nxa1 11. Nxd5 Kd6 12. d4 Be6 13. dxe5+ Kd7 14. Ke2 Kc8 15. Rd1 Qe8 16. Bg5 Nc2 17. Nb6+ axb6 18. Bxe6+ Kb8 19. Rd8+ Qxd8 20. Bxd8 Nd4+ 21. Ke3 Nxf3 22. Kxf3 Bxa3 23. bxa3 Rxd8 24. Ke4 Rxa3 25. f4 c5 26. f5 Rd4# 1-0`,
  },
];
