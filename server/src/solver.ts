import type { Stacks, Move, SolveResult } from "./types.js";

export type HeuristicFn = (stacks: Stacks, goal: Stacks) => number;

// ── helpers ──────────────────────────────────────────────────────────────────

/** Canonical key: ignores empty stacks, sorts non-empty alphabetically */
export function stacksKey(stacks: Stacks): string {
  return stacks
    .filter((s) => s.length > 0)
    .map((s) => s.join(","))
    .sort()
    .join("|");
}

function normalizeTowers(stacks: Stacks): string[] {
  return stacks.filter((s) => s.length > 0).map((s) => s.join(",")).sort();
}

function isGoal(current: Stacks, goal: Stacks): boolean {
  const a = normalizeTowers(current);
  const b = normalizeTowers(goal);
  if (a.length !== b.length) return false;
  return a.every((s, i) => s === b[i]);
}

function generateMoves(stacks: Stacks): Move[] {
  const moves: Move[] = [];
  for (let from = 0; from < stacks.length; from++) {
    if ((stacks[from]?.length ?? 0) === 0) continue;
    for (let to = 0; to < stacks.length; to++) {
      if (from !== to) moves.push({ from, to });
    }
  }
  return moves;
}

function applyMoveToStacks(stacks: Stacks, move: Move): Stacks {
  const next = stacks.map((s) => [...s]);
  const fromStack = next[move.from];
  const toStack = next[move.to];
  if (!fromStack || !toStack) throw new Error("invalid stack index");
  const block = fromStack.pop();
  if (!block) throw new Error("empty source stack");
  toStack.push(block);
  return next;
}

// ── stacking heuristic (admissible, domain-specific) ─────────────────────────

/** Single-tower heuristic (used for HvAI hints where goal is always one tower) */
export function stackingHeuristic(stacks: Stacks, goal: Stacks): number {
  const goalTower = goal.find((s) => s.length > 0) ?? [];
  if (goalTower.length === 0) return 0;
  let best = 0;
  for (const stack of stacks) {
    let count = 0;
    for (let i = 0; i < Math.min(stack.length, goalTower.length); i++) {
      if (stack[i] === goalTower[i]) count++;
      else break;
    }
    best = Math.max(best, count);
  }
  return goalTower.length - best;
}

/**
 * Multi-tower heuristic (admissible): works for any goal configuration.
 * For each goal tower, finds the best-matching current stack and counts
 * how many bottom blocks are already correctly placed. Returns total
 * goal blocks minus correctly-placed blocks — each needs ≥1 move.
 */
export function multiTowerHeuristic(stacks: Stacks, goal: Stacks): number {
  const goalTowers = goal.filter((s) => s.length > 0);
  if (goalTowers.length === 0) return 0;
  let totalPlaced = 0;
  const usedSi = new Set<number>();
  for (const goalTower of goalTowers) {
    let bestCount = 0;
    let bestSi = -1;
    for (let si = 0; si < stacks.length; si++) {
      if (usedSi.has(si)) continue;
      const stack = stacks[si] ?? [];
      let count = 0;
      for (let i = 0; i < Math.min(stack.length, goalTower.length); i++) {
        if (stack[i] === goalTower[i]) count++;
        else break;
      }
      if (count > bestCount) { bestCount = count; bestSi = si; }
    }
    if (bestSi >= 0) usedSi.add(bestSi);
    totalPlaced += bestCount;
  }
  const totalGoalBlocks = goalTowers.reduce((s, t) => s + t.length, 0);
  return totalGoalBlocks - totalPlaced;
}

// ── BFS (solvability check) ───────────────────────────────────────────────────

export function bfsSolve(initial: Stacks, goal: Stacks): SolveResult {
  if (isGoal(initial, goal)) return { solvable: true, optimalMoves: 0, path: [] };

  type Node = { stacks: Stacks; path: Move[] };
  const queue: Node[] = [{ stacks: initial, path: [] }];
  const visited = new Set<string>([stacksKey(initial)]);
  const MAX_NODES = 200_000;
  let expanded = 0;

  while (queue.length > 0 && expanded < MAX_NODES) {
    const node = queue.shift()!;
    expanded++;
    for (const move of generateMoves(node.stacks)) {
      const next = applyMoveToStacks(node.stacks, move);
      const key = stacksKey(next);
      if (visited.has(key)) continue;
      const newPath = [...node.path, move];
      if (isGoal(next, goal)) {
        return { solvable: true, optimalMoves: newPath.length, path: newPath };
      }
      visited.add(key);
      queue.push({ stacks: next, path: newPath });
    }
  }

  return { solvable: false, optimalMoves: null, path: null };
}

// ── A* (hints) ────────────────────────────────────────────────────────────────

export function aStarSolve(
  initial: Stacks,
  goal: Stacks,
  heuristic: HeuristicFn,
  maxNodes = 50_000
): SolveResult {
  if (isGoal(initial, goal)) return { solvable: true, optimalMoves: 0, path: [] };

  type Node = { stacks: Stacks; path: Move[]; g: number; f: number };
  const open: Node[] = [
    { stacks: initial, path: [], g: 0, f: heuristic(initial, goal) },
  ];
  const closed = new Set<string>();
  let expanded = 0;

  while (open.length > 0 && expanded < maxNodes) {
    let minIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if ((open[i]?.f ?? Infinity) < (open[minIdx]?.f ?? Infinity)) minIdx = i;
    }
    const node = open.splice(minIdx, 1)[0]!;
    const key = stacksKey(node.stacks);
    if (closed.has(key)) continue;
    closed.add(key);
    expanded++;

    if (isGoal(node.stacks, goal)) {
      return { solvable: true, optimalMoves: node.path.length, path: node.path };
    }

    for (const move of generateMoves(node.stacks)) {
      const next = applyMoveToStacks(node.stacks, move);
      const nKey = stacksKey(next);
      if (closed.has(nKey)) continue;
      const g = node.g + 1;
      const h = heuristic(next, goal);
      open.push({ stacks: next, path: [...node.path, move], g, f: g + h });
    }
  }

  return { solvable: false, optimalMoves: null, path: null };
}

// ── Greedy solver (AI moves) ──────────────────────────────────────────────────

/**
 * Greedy tower-building solver: builds goal tower bottom-to-top.
 * O(n^2) moves worst case — instant for any n <= 8, always finds a solution.
 */
export function greedySolve(initial: Stacks, goal: Stacks): SolveResult {
  if (isGoal(initial, goal)) return { solvable: true, optimalMoves: 0, path: [] };

  const goalTower = goal.find((s) => s.length > 0);
  if (!goalTower || goalTower.length === 0) {
    return { solvable: false, optimalMoves: null, path: null };
  }

  const numStacks = initial.length;
  const stacks: string[][] = initial.map((s) => [...s]);
  const moves: Move[] = [];

  function doMove(from: number, to: number): void {
    stacks[to]!.push(stacks[from]!.pop()!);
    moves.push({ from, to });
  }

  function locateBlock(block: string): { si: number; bi: number } {
    for (let si = 0; si < numStacks; si++) {
      const bi = stacks[si]?.indexOf(block) ?? -1;
      if (bi >= 0) return { si, bi };
    }
    throw new Error(`Block ${block} not found`);
  }

  function findTarget(excluded: Set<number>): number {
    for (let si = 0; si < numStacks; si++) {
      if (!excluded.has(si) && (stacks[si]?.length ?? 0) === 0) return si;
    }
    let best = -1, bestLen = Infinity;
    for (let si = 0; si < numStacks; si++) {
      if (excluded.has(si)) continue;
      const len = stacks[si]?.length ?? 0;
      if (len < bestLen) { bestLen = len; best = si; }
    }
    if (best === -1) throw new Error("No valid target stack");
    return best;
  }

  function uncover(si: number, bi: number, excluded: Set<number>): void {
    while ((stacks[si]?.length ?? 0) > bi + 1) {
      const target = findTarget(new Set([si, ...excluded]));
      doMove(si, target);
    }
  }

  // Detect already-correctly-built prefix of the goal tower
  let alreadyBuilt = 0;
  let towerSi = -1;
  for (let si = 0; si < numStacks; si++) {
    const stack = stacks[si] ?? [];
    let count = 0;
    for (let i = 0; i < Math.min(stack.length, goalTower.length); i++) {
      if (stack[i] === goalTower[i]) count++;
      else break;
    }
    if (count > alreadyBuilt) { alreadyBuilt = count; towerSi = si; }
  }

  // If the tower stack has stray blocks on top of the built prefix, remove them
  if (towerSi >= 0 && alreadyBuilt > 0) {
    uncover(towerSi, alreadyBuilt - 1, new Set([towerSi]));
  }

  for (let i = alreadyBuilt; i < goalTower.length; i++) {
    const block = goalTower[i]!;

    if (i === 0) {
      // No previously built tower — same as before
      const { si, bi } = locateBlock(block);
      uncover(si, bi, new Set([si]));
      if (bi > 0) {
        const free = findTarget(new Set([si]));
        doMove(si, free);
        towerSi = free;
      } else {
        towerSi = si;
      }
    } else {
      const { si, bi } = locateBlock(block);
      uncover(si, bi, new Set([towerSi]));
      const { si: curSi } = locateBlock(block);
      if (curSi !== towerSi) doMove(curSi, towerSi);
    }
  }

  return { solvable: true, optimalMoves: moves.length, path: moves };
}
