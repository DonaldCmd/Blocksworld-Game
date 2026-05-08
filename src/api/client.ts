import type { GameState, Stacks, HtbPuzzleRecord, HtbSaveResult, HtbPuzzleWithMatches } from "../core/types";

const BASE = "http://localhost:3001";

export type MatchResponse = {
  matchId: string;
  state: GameState;
  goal: Stacks;
  canUndo: boolean;
  isWin: boolean;
};

export type HintResponse = {
  move: { from: number; to: number } | null;
  depth: number;
};

export type AiMoveResponse = MatchResponse & {
  move: { from: number; to: number } | null;
};

export type SolveCheckResponse = {
  solvable: boolean;
  optimalMoves: number | null;
};

async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error: string }).error ?? res.statusText);
  }
  return res.json() as Promise<T>;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(res.statusText);
  return res.json() as Promise<T>;
}

async function del<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { method: "DELETE" });
  if (!res.ok) throw new Error(res.statusText);
  return res.json() as Promise<T>;
}

export const api = {
  // ── Existing match endpoints ───────────────────────────────────────────────
  newMatch(initial: GameState, goal: Stacks): Promise<MatchResponse> {
    return post<MatchResponse>("/api/match/new", { initial, goal });
  },

  getState(id: string): Promise<MatchResponse> {
    return get<MatchResponse>(`/api/match/${id}/state`);
  },

  postMove(id: string, from: number, to: number): Promise<MatchResponse> {
    return post<MatchResponse>(`/api/match/${id}/move`, { from, to });
  },

  postUndo(id: string): Promise<MatchResponse> {
    return post<MatchResponse>(`/api/match/${id}/undo`);
  },

  getHint(id: string): Promise<HintResponse> {
    return post<HintResponse>(`/api/match/${id}/hint`);
  },

  aiMove(id: string): Promise<AiMoveResponse> {
    return post<AiMoveResponse>(`/api/match/${id}/ai-move`);
  },

  solveCheck(initial: Stacks, goal: Stacks): Promise<SolveCheckResponse> {
    return post<SolveCheckResponse>("/api/solve/check", { initial, goal });
  },

  // ── HTB (Human turn-based) endpoints ──────────────────────────────────────
  generateHtbPuzzle(): Promise<HtbPuzzleRecord> {
    return post<HtbPuzzleRecord>("/api/htb/puzzle/new");
  },

  getHtbPuzzle(id: string): Promise<HtbPuzzleRecord> {
    return get<HtbPuzzleRecord>(`/api/htb/puzzle/${id}`);
  },

  saveHtbMatch(puzzleId: string, moveCount: number, timeSeconds: number): Promise<HtbSaveResult> {
    return post<HtbSaveResult>("/api/htb/match/save", { puzzleId, moveCount, timeSeconds });
  },

  getHtbMatches(): Promise<HtbPuzzleWithMatches[]> {
    return get<HtbPuzzleWithMatches[]>("/api/htb/matches");
  },

  deleteHtbPuzzle(id: string): Promise<{ ok: boolean }> {
    return del<{ ok: boolean }>(`/api/htb/puzzle/${id}`);
  },

  deleteAllHtbHistory(): Promise<{ ok: boolean }> {
    return del<{ ok: boolean }>("/api/htb/all");
  },
};
