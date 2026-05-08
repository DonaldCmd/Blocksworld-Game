export type BlockId = string;
export type Stacks = BlockId[][];

export type AppScreen = "mode-select" | "config" | "game" | "htb-history";
export type GameMode = "hvh" | "hvai" | "custom";

export type ConfigState =
  | { mode: "hvh"; puzzleId: string; initialStacks: Stacks; goalStacks: Stacks }
  | { mode: "hvai" }
  | {
      mode: "custom";
      numBlocks: number;
      initialStacks: Stacks;
      goalStacks: Stacks;
      minSteps: number;
    };

export type Player = 1 | 2;

export type GameState = {
  stacks: Stacks;
  currentPlayer: Player;
  moveCount: number;
};

export type Move = {
  from: number;
  to: number;
  moved: BlockId;
  player: Player;
  at: number;
};

export type HistoryState = {
  present: GameState;
  past: GameState[];
  moves: Move[];
  lastMove: Move | null;
};

export type HtbPuzzleRecord = {
  id: string;
  initialStacks: Stacks;
  goalStacks: Stacks;
};

export type HtbMatchRecord = {
  id: string;
  puzzleId: string;
  moveCount: number;
  timeSeconds: number;
  completedAt: number;
};

export type HtbSaveResult = {
  id: string;
  puzzleId: string;
  moveCount: number;
  timeSeconds: number;
  completedAt: number;
  bestMoves: number;
  bestTime: number;
};

export type HtbPuzzleWithMatches = HtbPuzzleRecord & {
  createdAt: number;
  matches: HtbMatchRecord[];
  bestMoves: number | null;
  bestTime: number | null;
};
