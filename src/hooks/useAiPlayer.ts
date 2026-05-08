import { useEffect, useLayoutEffect, useRef } from "react";
import { api } from "../api/client";

type Options = {
  enabled: boolean;
  matchId: string | null;
  onMove: (from: number, to: number) => void;
  onError?: (msg: string) => void;
};

export function useAiPlayer({ enabled, matchId, onMove, onError }: Options) {
  // Keep callbacks in refs so they never cause the effect to re-run
  const onMoveRef = useRef(onMove);
  const onErrorRef = useRef(onError);
  useLayoutEffect(() => {
    onMoveRef.current = onMove;
    onErrorRef.current = onError;
  });

  useEffect(() => {
    if (!enabled || !matchId) return;

    const timer = setTimeout(() => {
      api
        .aiMove(matchId)
        .then((data) => {
          if (data.move) onMoveRef.current(data.move.from, data.move.to);
        })
        .catch((e: unknown) => {
          onErrorRef.current?.((e as Error).message ?? "AI move failed");
        });
    }, 800);

    return () => clearTimeout(timer);
  }, [enabled, matchId]); // only re-run when turn changes, NOT on every render
}
