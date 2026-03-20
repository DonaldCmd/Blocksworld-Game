import express from "express";
import cors from "cors";
import { bfsSolve, aStarSolve, greedySolve, stackingHeuristic } from "./solver.js";
import {
  loadOnnxModel,
  misplacedBlocksHeuristic,
} from "./heuristic.js";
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

/** Solvability check: used by ConfigScreen before allowing game start */
app.post("/api/solve/check", (req, res) => {
  const { initial, goal } = req.body ?? {};
  if (!Array.isArray(initial) || !Array.isArray(goal)) {
    return res.status(400).json({ error: "initial and goal must be arrays" });
  }

  const result = bfsSolve(initial as Stacks, goal as Stacks);
  res.json({ solvable: result.solvable, optimalMoves: result.optimalMoves });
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
