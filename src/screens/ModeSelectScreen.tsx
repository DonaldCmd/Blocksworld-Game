import type { GameMode } from "../core/types";

type Props = {
  onSelect: (mode: GameMode) => void;
  onShowHistory: () => void;
};

export function ModeSelectScreen({ onSelect, onShowHistory }: Props) {
  return (
    <div className="modeScreen">
      <div className="modeScreenTitle">
        <h1>BlocksWorld</h1>
        <p>A turn-based two-player planning game</p>
      </div>

      <div className="modeRow">
        <button className="modeCard" onClick={() => onSelect("hvh")}>
          <div className="modeCardIcon">👥</div>
          <div className="modeCardTitle">Human turn-based mode</div>
          <div className="modeCardDesc">
            Two players alternate turns on the same device. 8 blocks, 3 stacks —
            cooperate to reach the goal in the fewest moves.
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

      <button className="btn" onClick={onShowHistory}>
        Match History
      </button>
    </div>
  );
}
