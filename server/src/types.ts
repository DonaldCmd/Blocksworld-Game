export type BlockId = string;
export type Stacks = BlockId[][];
export type Player = 1 | 2;

export type GameState = {
  stacks: Stacks;
  currentPlayer: Player;
  moveCount: number;
};

export type Move = { from: number; to: number };

export type SolveResult = {
  solvable: boolean;
  optimalMoves: number | null;
  path: Move[] | null;
};
