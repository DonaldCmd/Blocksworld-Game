import type { HtbSaveResult } from "../core/types";

type Props = {
  moves: number;
  time: string;
  minSteps?: number;
  htbSaveResult?: HtbSaveResult | null;
  onReset: () => void;
  onMenu: () => void;
  onNewHtbPuzzle?: () => void;
  onShowHtbHistory?: () => void;
};

function getStars(moves: number, minSteps: number): 1 | 2 | 3 {
  if (moves <= minSteps) return 3;
  if (moves <= Math.ceil(minSteps * 1.5)) return 2;
  return 1;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function WinOverlay({
  moves,
  time,
  minSteps,
  htbSaveResult,
  onReset,
  onMenu,
  onNewHtbPuzzle,
  onShowHtbHistory,
}: Props) {
  // ── Human turn-based mode win ─────────────────────────────────
  if (htbSaveResult !== undefined) {
    const saved = htbSaveResult !== null;
    const isNewBestMoves = saved && htbSaveResult.moveCount === htbSaveResult.bestMoves;
    const isNewBestTime = saved && htbSaveResult.timeSeconds === htbSaveResult.bestTime;

    return (
      <div className="winOverlay">
        <div className="winBox">
          <div className="winIcon">🎉</div>
          <h2 className="winTitle">Goal Reached!</h2>

          <div className="winStats">
            <span className="badge" style={isNewBestMoves ? { color: "var(--accent)" } : {}}>
              Moves: {moves}{isNewBestMoves ? " ★" : ""}
            </span>
            <span className="badge" style={isNewBestTime ? { color: "var(--accent)" } : {}}>
              Time: {time}{isNewBestTime ? " ★" : ""}
            </span>
          </div>

          {!saved ? (
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 20 }}>
              Saving result…
            </div>
          ) : (
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 20 }}>
              {isNewBestMoves || isNewBestTime ? "New best record! " : ""}
              Best: {htbSaveResult.bestMoves} moves · {formatTime(htbSaveResult.bestTime)}
            </div>
          )}

          <div className="winActions">
            <button className="btn" onClick={onReset}>Play Again</button>
            {onNewHtbPuzzle && (
              <button className="btn" onClick={onNewHtbPuzzle}>New Puzzle</button>
            )}
            {onShowHtbHistory && (
              <button className="btn" onClick={onShowHtbHistory}>History</button>
            )}
            <button className="btn btnDanger" onClick={onMenu}>Menu</button>
          </div>
        </div>
      </div>
    );
  }

  // ── HvAI / Custom win with star rating ────────────────────────
  const stars = minSteps !== undefined ? getStars(moves, minSteps) : null;

  const titles: Record<1 | 2 | 3, string> = {
    3: "Perfect Clear!",
    2: "Goal Reached!",
    1: "Goal Reached!",
  };

  const subtitles: Record<1 | 2 | 3, string> = {
    3: "Solved in the minimum number of steps!",
    2: `Good solve — minimum was ${minSteps} steps.`,
    1: `Try again for a better score — minimum was ${minSteps} steps.`,
  };

  return (
    <div className="winOverlay">
      <div className="winBox">
        {stars !== null && (
          <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 12 }}>
            {[1, 2, 3].map((s) => (
              <span
                key={s}
                style={{
                  fontSize: 36,
                  filter: s <= stars ? "none" : "grayscale(1) opacity(0.25)",
                  transition: "filter 0.3s",
                }}
              >
                ★
              </span>
            ))}
          </div>
        )}

        <div className="winIcon">{stars === 3 ? "🏆" : "🎉"}</div>
        <h2 className="winTitle">{stars !== null ? titles[stars] : "Goal Reached!"}</h2>

        {stars !== null && (
          <div
            style={{
              fontSize: 13,
              color: stars === 3 ? "var(--accent)" : "var(--muted)",
              marginBottom: 12,
            }}
          >
            {subtitles[stars]}
          </div>
        )}

        <div className="winStats">
          <span className="badge">Moves: {moves}</span>
          <span className="badge">Time: {time}</span>
          {minSteps !== undefined && (
            <span className="badge" style={stars === 3 ? { color: "var(--accent)" } : {}}>
              Min: {minSteps}
            </span>
          )}
        </div>

        <div className="winActions">
          <button className="btn" onClick={onReset}>Play Again</button>
          <button className="btn btnDanger" onClick={onMenu}>Main Menu</button>
        </div>
      </div>
    </div>
  );
}
