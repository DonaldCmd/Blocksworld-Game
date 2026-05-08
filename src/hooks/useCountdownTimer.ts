import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export function useCountdownTimer(totalSeconds: number, onTimeout: () => void) {
  const [remaining, setRemaining] = useState(totalSeconds);
  const [active, setActive] = useState(false);
  const onTimeoutRef = useRef(onTimeout);
  useLayoutEffect(() => {
    onTimeoutRef.current = onTimeout;
  });

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTick = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    clearTick();
    setRemaining(totalSeconds);
    setActive(true);
  }, [clearTick, totalSeconds]);

  const pause = useCallback(() => {
    clearTick();
    setActive(false);
  }, [clearTick]);

  const reset = useCallback(() => {
    clearTick();
    setActive(false);
    setRemaining(totalSeconds);
  }, [clearTick, totalSeconds]);

  useEffect(() => {
    if (!active) return;
    intervalRef.current = setInterval(() => {
      setRemaining((r) => Math.max(r - 1, 0));
    }, 1000);
    return clearTick;
  }, [active, clearTick]);

  // Fire timeout when countdown reaches zero (deferred to avoid sync setState-in-effect)
  useEffect(() => {
    if (!active || remaining !== 0) return;
    const id = setTimeout(() => {
      setActive(false);
      onTimeoutRef.current();
    }, 0);
    return () => clearTimeout(id);
  }, [active, remaining]);

  return { remaining, active, start, pause, reset };
}
