type Props = {
  moves: number;
  time: string;
  minSteps?: number;
  onReset: () => void;
  onMenu: () => void;
};

export function WinOverlay({ moves, time, minSteps, onReset, onMenu }: Props) {
  const isPerfect = minSteps !== undefined && moves === minSteps;

  return (
    <div className="winOverlay">
      <div className="winBox">
        <div className="winIcon">{isPerfect ? "🏆" : "🎉"}</div>
        <h2 className="winTitle">
          {isPerfect ? "Perfect Clear!" : "Goal Reached!"}
        </h2>
        {isPerfect && (
          <div style={{ fontSize: 13, color: "var(--accent)", marginBottom: 12 }}>
            Solved in the minimum number of steps!
          </div>
        )}
        {minSteps !== undefined && !isPerfect && (
          <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 12 }}>
            Used {moves} steps — minimum was {minSteps}.
          </div>
        )}
        <div className="winStats">
          <span className="badge">Moves: {moves}</span>
          <span className="badge">Time: {time}</span>
          {minSteps !== undefined && (
            <span className="badge" style={isPerfect ? { color: "var(--accent)" } : {}}>
              Min: {minSteps}
            </span>
          )}
        </div>
        <div className="winActions">
          <button className="btn" onClick={onReset}>
            Play Again
          </button>
          <button className="btn btnDanger" onClick={onMenu}>
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
