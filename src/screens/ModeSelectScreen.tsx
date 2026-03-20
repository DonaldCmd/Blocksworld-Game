import type { GameMode } from "../core/types";

type Props = {
  onSelect: (mode: GameMode) => void;
};

export function ModeSelectScreen({ onSelect }: Props) {
  return (
    <div className="modeScreen">
      <div className="modeScreenTitle">
        <h1>BlocksWorld</h1>
        <p>A turn-based two-player planning game</p>
      </div>

      <div className="modeRow">
        <button className="modeCard" onClick={() => onSelect("hvh")}>
          <div className="modeCardIcon">👥</div>
          <div className="modeCardTitle">Human vs Human</div>
          <div className="modeCardDesc">
            Two players take turns on the same device, cooperating to reach the
            goal configuration.
          </div>
        </button>

        <button className="modeCard" onClick={() => onSelect("hvai")}>
          <div className="modeCardIcon">🤖</div>
          <div className="modeCardTitle">Human vs AI</div>
          <div className="modeCardDesc">
            Player 1 makes a move, then the AI automatically plays the optimal
            next move using A* search.
          </div>
        </button>

        <button className="modeCard" onClick={() => onSelect("custom")}>
          <div className="modeCardIcon">🎯</div>
          <div className="modeCardTitle">Custom Challenge</div>
          <div className="modeCardDesc">
            Player 1 sets the initial state, Player 2 sets the goal. Both
            cooperate to solve it in the fewest steps possible.
          </div>
        </button>
      </div>
    </div>
  );
}
