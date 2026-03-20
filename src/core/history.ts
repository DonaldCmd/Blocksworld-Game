import type { GameState, HistoryState, Move } from "./types";
import { applyMove, isValidMove } from "./rules";

export function makeHistory(initial: GameState): HistoryState {
  return { present: initial, past: [], moves: [] };
}

export function canUndo(h: HistoryState): boolean {
  return h.past.length > 0;
}

export function undo(h: HistoryState): HistoryState {
  if (!canUndo(h)) return h;
  const prev = h.past[h.past.length - 1];
  return {
    present: prev,
    past: h.past.slice(0, -1),
    moves: h.moves.slice(0, -1),
  };
}

export function tryMove(
  h: HistoryState,
  from: number,
  to: number
): { ok: true; next: HistoryState } | { ok: false; reason: string } {
  const s = h.present;

  if (!isValidMove(s.stacks, from, to)) {
    return { ok: false, reason: "Invalid move (only top block, different stack)." };
  }

  const { next, moved } = applyMove(s, from, to);

  const record: Move = {
    from,
    to,
    moved,
    player: s.currentPlayer,
    at: Date.now(),
  };

  return {
    ok: true,
    next: {
      present: next,
      past: [...h.past, s],
      moves: [...h.moves, record],
    },
  };
}