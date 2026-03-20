import { useState } from "react";
import type { GameMode, ConfigState } from "./core/types";
import { ModeSelectScreen } from "./screens/ModeSelectScreen";
import { CustomSetupScreen } from "./screens/CustomSetupScreen";
import { GameScreen } from "./screens/GameScreen";

type RouterState =
  | { screen: "mode-select" }
  | { screen: "custom-setup" }
  | { screen: "game"; config: ConfigState };

export default function App() {
  const [route, setRoute] = useState<RouterState>({ screen: "mode-select" });

  if (route.screen === "mode-select") {
    return (
      <ModeSelectScreen
        onSelect={(mode: GameMode) => {
          if (mode === "custom") {
            setRoute({ screen: "custom-setup" });
          } else {
            setRoute({ screen: "game", config: { mode } });
          }
        }}
      />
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

  return (
    <GameScreen
      config={route.config}
      onBack={() => setRoute({ screen: "mode-select" })}
    />
  );
}
