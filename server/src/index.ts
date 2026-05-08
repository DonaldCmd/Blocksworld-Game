import express from "express";
import cors from "cors";
import { bfsSolve, aStarSolve, greedySolve, stackingHeuristic, multiTowerHeuristic } from "./solver.js";
import {
  loadOnnxModel,
  misplacedBlocksHeuristic,
} from "./heuristic.js";
import { createPuzzle, getPuzzle, saveMatch, getAllPuzzlesWithMatches, deletePuzzle, deleteAllHistory } from "./db.js";
import type { Stacks, GameState, Player } from "./types.js";

type Match = {
  id: string;
  goal: Stacks;
  present: GameState;
  past: GameState[];
};

function cloneStacks(stacks: Stacks): Stacks {
  return stacks.map((s) => [...s]);
}

function isValidMove(stacks: Stacks, from: number, to: number) {
  if (from === to) return false;
  if (from < 0 || to < 0) return false;
  if (from >= stacks.length || to >= stacks.length) return false;
  const fromStack = stacks[from];
  if (!fromStack || fromStack.length === 0) return false;
  return true;
}

function applyMove(state: GameState, from: number, to: number): GameState {
  const newStacks = cloneStacks(state.stacks);
  const fromStack = newStacks[from];
  const toStack = newStacks[to];
  if (!fromStack || !toStack) throw new Error("invalid stack index");
  const moved = fromStack.pop();
  if (!moved) throw new Error("empty source");
  toStack.push(moved);

  return {
    stacks: newStacks,
    currentPlayer: state.currentPlayer === 1 ? 2 : 1,
    moveCount: state.moveCount + 1,
  };
}

/**
 * Location-agnostic win check:
 * Normalise each non-empty stack to "A,B,C" string, sort, compare.
 */
function normalizeTowers(stacks: Stacks): string[] {
  return stacks
    .filter((t) => t.length > 0)
    .map((t) => t.join(","))
    .sort();
}

function isWinIgnoreStackOrder(current: Stacks, goal: Stacks): boolean {
  const a = normalizeTowers(current);
  const b = normalizeTowers(goal);
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function makeId() {
  return Math.random().toString(36).slice(2, 10);
}

function matchResponse(match: Match) {
  return {
    matchId: match.id,
    state: match.present,
    goal: match.goal,
    canUndo: match.past.length > 0,
    isWin: isWinIgnoreStackOrder(match.present.stacks, match.goal),
  };
}

const matches = new Map<string, Match>();

const app = express();
app.use(cors());
app.use(express.json());

// ── existing endpoints ────────────────────────────────────────────────────────

app.post("/api/match/new", (req, res) => {
  const initial: GameState = req.body?.initial ?? {
    stacks: [["A", "B"], ["C"], []],
    currentPlayer: 1 as Player,
    moveCount: 0,
  };

  const goal: Stacks = req.body?.goal ?? [[], [], ["A", "B", "C"]];

  const id = makeId();
  const match: Match = { id, goal, present: initial, past: [] };
  matches.set(id, match);

  res.json(matchResponse(match));
});

app.get("/api/match/:id/state", (req, res) => {
  const match = matches.get(req.params.id);
  if (!match) return res.status(404).json({ error: "match not found" });
  res.json(matchResponse(match));
});

app.post("/api/match/:id/move", (req, res) => {
  const match = matches.get(req.params.id);
  if (!match) return res.status(404).json({ error: "match not found" });

  const { from, to } = req.body ?? {};
  if (typeof from !== "number" || typeof to !== "number") {
    return res.status(400).json({ error: "from/to must be numbers" });
  }
  if (!isValidMove(match.present.stacks, from, to)) {
    return res.status(400).json({ error: "invalid move" });
  }

  match.past.push(match.present);
  match.present = applyMove(match.present, from, to);

  res.json(matchResponse(match));
});

app.post("/api/match/:id/undo", (req, res) => {
  const match = matches.get(req.params.id);
  if (!match) return res.status(404).json({ error: "match not found" });

  if (match.past.length === 0) {
    return res.status(400).json({ error: "nothing to undo" });
  }

  match.present = match.past.pop()!;
  res.json(matchResponse(match));
});

// ── new endpoints ─────────────────────────────────────────────────────────────

/** GET hint: next optimal move for the current player */
app.post("/api/match/:id/hint", (req, res) => {
  const match = matches.get(req.params.id);
  if (!match) return res.status(404).json({ error: "match not found" });

  if (isWinIgnoreStackOrder(match.present.stacks, match.goal)) {
    return res.json({ move: null, depth: 0 });
  }

  const result = aStarSolve(match.present.stacks, match.goal, stackingHeuristic);
  if (!result.solvable || !result.path || result.path.length === 0) {
    return res.status(400).json({ error: "no solution found" });
  }

  res.json({ move: result.path[0], depth: result.path.length });
});

/** AI move: greedy solver — instant for any board size */
app.post("/api/match/:id/ai-move", (req, res) => {
  const match = matches.get(req.params.id);
  if (!match) return res.status(404).json({ error: "match not found" });

  if (isWinIgnoreStackOrder(match.present.stacks, match.goal)) {
    return res.json({ move: null, ...matchResponse(match) });
  }

  const result = greedySolve(match.present.stacks, match.goal);
  if (!result.solvable || !result.path || result.path.length === 0) {
    return res.status(400).json({ error: "no solution found from current state" });
  }

  const move = result.path[0]!;
  match.past.push(match.present);
  match.present = applyMove(match.present, move.from, move.to);

  res.json({ move, ...matchResponse(match) });
});

/** Solvability check: used by CustomSetupScreen to find optimal move count */
app.post("/api/solve/check", (req, res) => {
  const { initial, goal } = req.body ?? {};
  if (!Array.isArray(initial) || !Array.isArray(goal)) {
    return res.status(400).json({ error: "initial and goal must be arrays" });
  }

  // BlocksWorld is always solvable when there are enough stacks.
  // Use A* with multi-tower heuristic (handles any goal shape) for optimal count.
  // Node limit of 1M handles up to ~7 blocks comfortably; 8-block edge cases
  // fall back to greedy upper bound so we never falsely report "no solution".
  const result = aStarSolve(initial as Stacks, goal as Stacks, multiTowerHeuristic, 1_000_000);
  if (result.solvable && result.optimalMoves !== null) {
    return res.json({ solvable: true, optimalMoves: result.optimalMoves });
  }

  // A* hit node limit — use greedy path length as upper bound (always terminates)
  // Only works when goal has a single tower; for multi-tower goal use BFS fallback
  const goalTowers = (goal as Stacks).filter((s: string[]) => s.length > 0);
  if (goalTowers.length === 1) {
    const greedy = greedySolve(initial as Stacks, goal as Stacks);
    if (greedy.solvable && greedy.optimalMoves !== null) {
      return res.json({ solvable: true, optimalMoves: greedy.optimalMoves });
    }
  }

  // Final fallback: BFS with large limit
  const bfs = bfsSolve(initial as Stacks, goal as Stacks);
  res.json({ solvable: bfs.solvable, optimalMoves: bfs.optimalMoves });
});

// ── HTB (Human turn-based) endpoints ─────────────────────────────────────────

/** Generate a new random 8-block, 3-stack puzzle and persist it */
app.post("/api/htb/puzzle/new", (_req, res) => {
  const puzzle = createPuzzle();
  res.json({ id: puzzle.id, initialStacks: puzzle.initialStacks, goalStacks: puzzle.goalStacks });
});

/** Fetch a specific puzzle by ID (used for replay) */
app.get("/api/htb/puzzle/:id", (req, res) => {
  const puzzle = getPuzzle(req.params.id ?? "");
  if (!puzzle) return res.status(404).json({ error: "puzzle not found" });
  res.json({ id: puzzle.id, initialStacks: puzzle.initialStacks, goalStacks: puzzle.goalStacks });
});

/** Save a completed match and return result with global best stats */
app.post("/api/htb/match/save", (req, res) => {
  const { puzzleId, moveCount, timeSeconds } = (req.body ?? {}) as Record<string, unknown>;
  if (
    typeof puzzleId !== "string" ||
    typeof moveCount !== "number" ||
    typeof timeSeconds !== "number"
  ) {
    return res.status(400).json({ error: "puzzleId (string), moveCount (number), timeSeconds (number) required" });
  }
  if (!getPuzzle(puzzleId)) {
    return res.status(404).json({ error: "puzzle not found" });
  }
  const result = saveMatch(puzzleId, moveCount, timeSeconds);
  res.json(result);
});

/** List all puzzles with their match history and best stats */
app.get("/api/htb/matches", (_req, res) => {
  res.json(getAllPuzzlesWithMatches());
});

/** Delete a single puzzle and all its match records */
app.delete("/api/htb/puzzle/:id", (req, res) => {
  const id = req.params.id ?? "";
  if (!getPuzzle(id)) return res.status(404).json({ error: "puzzle not found" });
  deletePuzzle(id);
  res.json({ ok: true });
});

/** Delete all puzzles and match records */
app.delete("/api/htb/all", (_req, res) => {
  deleteAllHistory();
  res.json({ ok: true });
});

// ── health & root ─────────────────────────────────────────────────────────────

app.get("/", (_req, res) => {
  res.send("BlocksWorld API is running");
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, time: Date.now() });
});

// ── startup ───────────────────────────────────────────────────────────────────

const PORT = 3001;

// Try to load ONNX model (optional; AI moves use greedy solver, not ONNX)
void loadOnnxModel("ai/models/blocksworld.onnx").catch(() => {
  void misplacedBlocksHeuristic; // suppress unused warning
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
