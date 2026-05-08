import { useState } from "react";
import type { ConfigState, Stacks } from "./core/types";
import { ModeSelectScreen } from "./screens/ModeSelectScreen";
import { CustomSetupScreen } from "./screens/CustomSetupScreen";
import { GameScreen } from "./screens/GameScreen";
import { HtbHistoryScreen } from "./screens/HtbHistoryScreen";
import { api } from "./api/client";

type RouterState =
  | { screen: "mode-select" }
  | { screen: "loading" }
  | { screen: "custom-setup" }
  | { screen: "game"; config: ConfigState }
  | { screen: "htb-history" };

export default function App() {
  const [route, setRoute] = useState<RouterState>({ screen: "mode-select" });

  function startHtbGame() {
    setRoute({ screen: "loading" });
    api
      .generateHtbPuzzle()
      .then((puzzle) => {
        setRoute({
          screen: "game",
          config: {
            mode: "hvh",
            puzzleId: puzzle.id,
            initialStacks: puzzle.initialStacks,
            goalStacks: puzzle.goalStacks,
          },
        });
      })
      .catch(() => setRoute({ screen: "mode-select" }));
  }

  if (route.screen === "mode-select") {
    return (
      <ModeSelectScreen
        onSelect={(mode) => {
          if (mode === "hvh") {
            startHtbGame();
          } else if (mode === "custom") {
            setRoute({ screen: "custom-setup" });
          } else {
            setRoute({ screen: "game", config: { mode } });
          }
        }}
        onShowHistory={() => setRoute({ screen: "htb-history" })}
      />
    );
  }

  if (route.screen === "loading") {
    return (
      <div className="modeScreen">
        <div className="modeScreenTitle">
          <h1>BlocksWorld</h1>
          <p>Generating puzzle…</p>
        </div>
      </div>
    );
  }

  if (route.screen === "custom-setup") {
    return (
      <CustomSetupScreen
        onStart={(config) => setRoute({ screen: "game", config })}
        onBack={() => setRoute({ screen: "mode-select" })}
      />
    );
  }

  if (route.screen === "htb-history") {
    return (
      <HtbHistoryScreen
        onBack={() => setRoute({ screen: "mode-select" })}
        onReplay={(puzzleId: string, initialStacks: Stacks, goalStacks: Stacks) => {
          setRoute({
            screen: "game",
            config: { mode: "hvh", puzzleId, initialStacks, goalStacks },
          });
        }}
      />
    );
  }

  return (
    <GameScreen
      config={route.config}
      onBack={() => setRoute({ screen: "mode-select" })}
      onNewHtbPuzzle={startHtbGame}
      onShowHtbHistory={() => setRoute({ screen: "htb-history" })}
    />
  );
}
