import { useCallback, useEffect, useRef, useState } from "react";

export function useTimer() {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    if (running) return;
    setRunning(true);
  }, [running]);

  const pause = useCallback(() => {
    stop();
    setRunning(false);
  }, [stop]);

  const reset = useCallback(() => {
    stop();
    setRunning(false);
    setElapsed(0);
  }, [stop]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setElapsed((e) => e + 1);
      }, 1000);
    } else {
      stop();
    }
    return stop;
  }, [running, stop]);

  const format = useCallback((): string => {
    const m = Math.floor(elapsed / 60).toString().padStart(2, "0");
    const s = (elapsed % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }, [elapsed]);

  return { elapsed, running, format, start, pause, reset };
}
