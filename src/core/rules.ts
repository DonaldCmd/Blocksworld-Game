import type { BlockId, GameState, Move, Player, Stacks } from "./types";

export function cloneStacks(stacks: Stacks): Stacks {
  return stacks.map((s) => [...s]);
}

export function isValidMove(stacks: Stacks, from: number, to: number, lastMove?: Move | null): boolean {
  if (from === to) return false;
  if (from < 0 || to < 0) return false;
  if (from >= stacks.length || to >= stacks.length) return false;
  const fromStack = stacks[from];
  if (!fromStack || fromStack.length === 0) return false;
  // Anti-loop: forbid immediately reversing the previous move
  if (lastMove) {
    const top = fromStack[fromStack.length - 1];
    if (top === lastMove.moved && from === lastMove.to && to === lastMove.from) return false;
  }
  return true;
}

export function applyMove(state: GameState, from: number, to: number): { next: GameState; moved: BlockId } {
  const newStacks = cloneStacks(state.stacks);
  const moved = newStacks[from].pop();
  if (!moved) throw new Error("applyMove called with empty source stack");
  newStacks[to].push(moved);

  const nextPlayer: Player = state.currentPlayer === 1 ? 2 : 1;

  return {
    moved,
    next: {
      stacks: newStacks,
      currentPlayer: nextPlayer,
      moveCount: state.moveCount + 1,
    },
  };
}

/**
 * Normalize stacks for comparison: remove empty stacks, sort remaining
 * stacks lexicographically (order within each stack preserved).
 */
function normalizeStacks(stacks: Stacks): string[] {
  return stacks
    .filter((s) => s.length > 0)
    .map((s) => s.join(","))
    .sort();
}

/**
 * Location-agnostic win check: current matches goal regardless of column order.
 * Each non-empty stack must have an identical counterpart in the goal.
 */
export function isWin(current: Stacks, goal: Stacks): boolean {
  const cn = normalizeStacks(current);
  const gn = normalizeStacks(goal);
  if (cn.length !== gn.length) return false;
  return cn.every((s, i) => s === gn[i]);
}