import type { GameState, HistoryState, Move } from "./types";
import { applyMove, isValidMove } from "./rules";

export function makeHistory(initial: GameState): HistoryState {
  return { present: initial, past: [], moves: [], lastMove: null };
}

export function canUndo(h: HistoryState): boolean {
  return h.past.length > 0;
}

export function undo(h: HistoryState): HistoryState {
  if (!canUndo(h)) return h;
  const prev = h.past[h.past.length - 1];
  const prevMoves = h.moves.slice(0, -1);
  return {
    present: prev,
    past: h.past.slice(0, -1),
    moves: prevMoves,
    lastMove: prevMoves.length > 0 ? (prevMoves[prevMoves.length - 1] ?? null) : null,
  };
}

export function tryMove(
  h: HistoryState,
  from: number,
  to: number,
  options?: { checkReversal?: boolean }
): { ok: true; next: HistoryState } | { ok: false; reason: string } {
  const s = h.present;
  const lastMove = options?.checkReversal ? h.lastMove : null;

  if (!isValidMove(s.stacks, from, to, lastMove)) {
    const fromStack = s.stacks[from];
    const top = fromStack?.[fromStack.length - 1];
    if (lastMove && top === lastMove.moved && from === lastMove.to && to === lastMove.from) {
      return { ok: false, reason: "Cannot immediately reverse the opponent's last move!" };
    }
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
      lastMove: record,
    },
  };
}
