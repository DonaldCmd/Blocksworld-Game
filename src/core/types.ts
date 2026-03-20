export type BlockId = string;
export type Stacks = BlockId[][];

export type AppScreen = "mode-select" | "config" | "game";
export type GameMode = "hvh" | "hvai" | "custom";

export type ConfigState =
  | { mode: "hvh" | "hvai" }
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
};