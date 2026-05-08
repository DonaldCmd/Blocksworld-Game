import { createRequire } from "node:module";
import type { Stacks } from "./types.js";

const _req = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const BetterSqlite3: new (path: string) => any = _req("better-sqlite3");
const db = new BetterSqlite3("blocksworld.db");

db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS puzzles (
    id        TEXT    PRIMARY KEY,
    initial_stacks TEXT NOT NULL,
    goal_stacks    TEXT NOT NULL,
    created_at     INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS htb_matches (
    id            TEXT    PRIMARY KEY,
    puzzle_id     TEXT    NOT NULL REFERENCES puzzles(id),
    move_count    INTEGER NOT NULL,
    time_seconds  REAL    NOT NULL,
    completed_at  INTEGER NOT NULL
  );
`);

export type DbPuzzle = {
  id: string;
  initialStacks: Stacks;
  goalStacks: Stacks;
  createdAt: number;
};

export type DbMatch = {
  id: string;
  puzzleId: string;
  moveCount: number;
  timeSeconds: number;
  completedAt: number;
};

export type DbMatchSaveResult = DbMatch & {
  bestMoves: number;
  bestTime: number;
};

export type DbPuzzleWithMatches = DbPuzzle & {
  matches: DbMatch[];
  bestMoves: number | null;
  bestTime: number | null;
};

function makeId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function normalize(stacks: Stacks): string[] {
  return stacks
    .filter((s) => s.length > 0)
    .map((s) => s.join(","))
    .sort();
}

function generateRandomStacks(blocks: string[]): Stacks {
  const shuffled = [...blocks].sort(() => Math.random() - 0.5);
  const n = shuffled.length;
  // Two random cut points to split into 3 non-empty groups
  const cut1 = 1 + Math.floor(Math.random() * (n - 2));
  const cut2 = cut1 + 1 + Math.floor(Math.random() * (n - cut1 - 1));
  return [shuffled.slice(0, cut1), shuffled.slice(cut1, cut2), shuffled.slice(cut2)];
}

export function createPuzzle(): DbPuzzle {
  const blocks = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const initial = generateRandomStacks(blocks);
  let goal = generateRandomStacks(blocks);
  let attempts = 0;
  while (
    JSON.stringify(normalize(initial)) === JSON.stringify(normalize(goal)) &&
    attempts++ < 100
  ) {
    goal = generateRandomStacks(blocks);
  }

  const puzzle: DbPuzzle = {
    id: makeId(),
    initialStacks: initial,
    goalStacks: goal,
    createdAt: Date.now(),
  };

   
  db.prepare(
    "INSERT INTO puzzles (id, initial_stacks, goal_stacks, created_at) VALUES (?, ?, ?, ?)"
  ).run(puzzle.id, JSON.stringify(initial), JSON.stringify(goal), puzzle.createdAt);

  return puzzle;
}

export function getPuzzle(id: string): DbPuzzle | null {
   
  const row = db.prepare("SELECT * FROM puzzles WHERE id = ?").get(id) as
    | { id: string; initial_stacks: string; goal_stacks: string; created_at: number }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    initialStacks: JSON.parse(row.initial_stacks) as Stacks,
    goalStacks: JSON.parse(row.goal_stacks) as Stacks,
    createdAt: row.created_at,
  };
}

export function saveMatch(
  puzzleId: string,
  moveCount: number,
  timeSeconds: number
): DbMatchSaveResult {
  const id = makeId();
  const completedAt = Date.now();

   
  db.prepare(
    "INSERT INTO htb_matches (id, puzzle_id, move_count, time_seconds, completed_at) VALUES (?, ?, ?, ?, ?)"
  ).run(id, puzzleId, moveCount, timeSeconds, completedAt);

   
  const best = db
    .prepare(
      "SELECT MIN(move_count) as best_moves, MIN(time_seconds) as best_time FROM htb_matches WHERE puzzle_id = ?"
    )
    .get(puzzleId) as { best_moves: number; best_time: number };

  return {
    id,
    puzzleId,
    moveCount,
    timeSeconds,
    completedAt,
    bestMoves: best.best_moves,
    bestTime: best.best_time,
  };
}

export function getAllPuzzlesWithMatches(): DbPuzzleWithMatches[] {
   
  const puzzleRows = db
    .prepare("SELECT * FROM puzzles ORDER BY created_at DESC")
    .all() as { id: string; initial_stacks: string; goal_stacks: string; created_at: number }[];

  return puzzleRows.map((row) => {
     
    const matchRows = db
      .prepare(
        "SELECT * FROM htb_matches WHERE puzzle_id = ? ORDER BY completed_at DESC"
      )
      .all(row.id) as {
        id: string;
        puzzle_id: string;
        move_count: number;
        time_seconds: number;
        completed_at: number;
      }[];

     
    const best = db
      .prepare(
        "SELECT MIN(move_count) as best_moves, MIN(time_seconds) as best_time FROM htb_matches WHERE puzzle_id = ?"
      )
      .get(row.id) as { best_moves: number | null; best_time: number | null };

    return {
      id: row.id,
      initialStacks: JSON.parse(row.initial_stacks) as Stacks,
      goalStacks: JSON.parse(row.goal_stacks) as Stacks,
      createdAt: row.created_at,
      matches: matchRows.map((m) => ({
        id: m.id,
        puzzleId: m.puzzle_id,
        moveCount: m.move_count,
        timeSeconds: m.time_seconds,
        completedAt: m.completed_at,
      })),
      bestMoves: best.best_moves,
      bestTime: best.best_time,
    };
  });
}

export function deletePuzzle(id: string): void {
  db.prepare("DELETE FROM htb_matches WHERE puzzle_id = ?").run(id);
  db.prepare("DELETE FROM puzzles WHERE id = ?").run(id);
}

export function deleteAllHistory(): void {
  db.prepare("DELETE FROM htb_matches").run();
  db.prepare("DELETE FROM puzzles").run();
}
