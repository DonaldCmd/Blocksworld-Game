import { useCallback, useEffect, useRef, useState } from "react";
import type { ConfigState, Stacks, BlockId } from "../core/types";
import { makeHistory, tryMove, undo, canUndo } from "../core/history";
import { isWin as checkWin } from "../core/rules";
import { GameBoard } from "../components/GameBoard";
import { GoalBoard } from "../components/GoalBoard";
import { ProgressBar } from "../components/ProgressBar";
import { TimerDisplay } from "../components/TimerDisplay";
import { WinOverlay } from "../components/WinOverlay";
import { useTimer } from "../hooks/useTimer";
import { useAiPlayer } from "../hooks/useAiPlayer";
import { api } from "../api/client";
import type { HistoryState } from "../core/types";

const ALL_BLOCK_IDS: BlockId[] = ["A", "B", "C", "D", "E", "F", "G", "H"];

function generateGoal(blockIds: BlockId[]): Stacks {
  const shuffled = [...blockIds].sort(() => Math.random() - 0.5);
  const stacks: Stacks = blockIds.map(() => []);
  stacks[0] = shuffled;
  return stacks;
}

function makeInitial(blockIds: BlockId[]): Stacks {
  return blockIds.map((id) => [id]);
}

type Props = {
  config: ConfigState;
  onBack: () => void;
};

export function GameScreen({ config, onBack }: Props) {
  const { mode } = config;

  // Resolve custom config once (config prop is stable for the lifetime of this component)
  const customConf = config.mode === "custom" ? config : null;
  const initN = customConf?.numBlocks ?? 3;

  const [numBlocks, setNumBlocks] = useState(initN);
  const [goalStacks, setGoalStacks] = useState<Stacks>(() =>
    customConf?.goalStacks ?? generateGoal(ALL_BLOCK_IDS.slice(0, initN))
  );

  const [history, setHistory] = useState<HistoryState>(() =>
    makeHistory({
      stacks: customConf?.initialStacks ?? makeInitial(ALL_BLOCK_IDS.slice(0, initN)),
      currentPlayer: 1 as const,
      moveCount: 0,
    })
  );
  const [isWin, setIsWin] = useState(false);
  const [message, setMessage] = useState("Player 1's turn — drag the TOP block to another stack.");
  const [matchId, setMatchId] = useState<string | null>(null);
  const timer = useTimer();

  const state = history.present;

  // Measure the boards container so canvases fill available space
  const boardsRef = useRef<HTMLDivElement>(null);
  const [boardDims, setBoardDims] = useState({ w: 380, h: 320 });

  useEffect(() => {
    const el = boardsRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      const cardW = (r.width - 10) / 2 - 20;
      const cardH = r.height - 44 - 20;
      setBoardDims({ w: Math.max(cardW, 80), h: Math.max(cardH, 80) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const registerMatch = useCallback((n: number, goal: Stacks) => {
    if (mode !== "hvai") return;
    const initState = {
      stacks: makeInitial(ALL_BLOCK_IDS.slice(0, n)),
      currentPlayer: 1 as const,
      moveCount: 0,
    };
    api
      .newMatch(initState, goal)
      .then((res) => setMatchId(res.matchId))
      .catch(() => setMessage("Warning: could not connect to AI server."));
  }, [mode]);

  useEffect(() => {
    registerMatch(numBlocks, goalStacks);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function startNewGame(n: number) {
    if (customConf) return; // locked in custom mode
    const newGoal = generateGoal(ALL_BLOCK_IDS.slice(0, n));
    setNumBlocks(n);
    setGoalStacks(newGoal);
    setHistory(makeHistory({
      stacks: makeInitial(ALL_BLOCK_IDS.slice(0, n)),
      currentPlayer: 1 as const,
      moveCount: 0,
    }));
    setIsWin(false);
    timer.reset();
    setMessage("Player 1's turn — drag the TOP block to another stack.");
    registerMatch(n, newGoal);
  }

  const handleMove = useCallback(
    (from: number, to: number) => {
      if (isWin) return;
      if (state.moveCount === 0) timer.start();

      const res = tryMove(history, from, to);
      if (!res.ok) { setMessage(res.reason); return; }

      const nextHistory = res.next;
      setHistory(nextHistory);

      // Mirror to backend only for hvai player-made moves (not AI moves)
      if (mode === "hvai" && matchId) {
        api.postMove(matchId, from, to).catch(() => {/* non-fatal */});
      }

      const win = checkWin(nextHistory.present.stacks, goalStacks);
      if (win) {
        setIsWin(true);
        timer.pause();
        if (customConf !== null) {
          const used = nextHistory.present.moveCount;
          if (used === customConf.minSteps) {
            setMessage(`Perfect Clear! Solved in the minimum ${used} steps!`);
          } else {
            setMessage(`Goal reached in ${used} steps. Minimum was ${customConf.minSteps}.`);
          }
        } else {
          setMessage("Goal reached! Well done!");
        }
        return;
      }

      const nextPlayer = nextHistory.present.currentPlayer;
      if (mode === "hvai") {
        setMessage(nextPlayer === 1 ? "Your turn (Player 1)." : "AI is thinking…");
      } else {
        setMessage(`Player ${nextPlayer}'s turn.`);
      }
    },
    [isWin, history, mode, matchId, goalStacks, timer, state.moveCount, customConf]
  );

  const hintRef = useRef<string | null>(null);
  function handleHint() {
    if (!matchId) return;
    api
      .getHint(matchId)
      .then((h) => {
        if (h.move) {
          hintRef.current = `Hint: Stack ${h.move.from + 1} → Stack ${h.move.to + 1}`;
          setMessage(hintRef.current);
        }
      })
      .catch(() => setMessage("Could not get hint."));
  }

  // AI move: apply locally only — backend already applied it inside the ai-move endpoint
  const handleAiMove = useCallback(
    (from: number, to: number) => {
      if (isWin) return;
      if (state.moveCount === 0) timer.start();
      const res = tryMove(history, from, to);
      if (!res.ok) return; // backend and frontend are in sync; this shouldn't happen
      const nextHistory = res.next;
      setHistory(nextHistory);
      const win = checkWin(nextHistory.present.stacks, goalStacks);
      if (win) {
        setIsWin(true);
        timer.pause();
        setMessage("Goal reached! Well done!");
        return;
      }
      setMessage("Your turn (Player 1).");
    },
    [isWin, history, goalStacks, timer, state.moveCount]
  );

  const isAiTurn = mode === "hvai" && state.currentPlayer === 2 && !isWin;
  useAiPlayer({ enabled: isAiTurn, matchId, onMove: handleAiMove, onError: (msg) => setMessage(`AI error: ${msg}`) });

  function doUndo() {
    if (!canUndo(history)) return;
    let nextH = undo(history);
    if (mode === "hvai" && canUndo(nextH)) nextH = undo(nextH);
    setHistory(nextH);
    setIsWin(false);
    setMessage("Move undone.");
  }

  function resetGame() {
    const initStacks = customConf?.initialStacks ?? makeInitial(ALL_BLOCK_IDS.slice(0, numBlocks));
    setHistory(makeHistory({
      stacks: initStacks,
      currentPlayer: 1 as const,
      moveCount: 0,
    }));
    setIsWin(false);
    timer.reset();
    setMessage("Player 1's turn — drag the TOP block to another stack.");
    if (mode === "hvai") registerMatch(numBlocks, goalStacks);
  }

  return (
    <div className="gameLayout">

      {/* Header row */}
      <div className="gameHeader">
        <div className="gameHeaderLeft">
          <span className="gameTitle">BlocksWorld</span>
          <span className="badge">
            {mode === "hvai" ? "Human vs AI" : mode === "custom" ? "Custom Challenge" : "2-Player"}
          </span>
        </div>
        <div className="gameHeaderMsg">{message}</div>
        <div className="gameHeaderRight">
          {customConf && (
            <span className="badge" style={{ color: "var(--accent)" }}>
              Min: {customConf.minSteps}
            </span>
          )}
          <span className="badge">
            {mode === "hvai"
              ? state.currentPlayer === 1 ? "Your Turn" : "AI Turn"
              : `P${state.currentPlayer}`}
          </span>
          <span className="badge">Moves: {state.moveCount}</span>
          <TimerDisplay time={timer.format()} />
        </div>
      </div>

      {/* Controls row */}
      <div className="gameControls">
        {!customConf ? (
          <label className="sliderLabel">
            Blocks: <strong style={{ margin: "0 6px" }}>{numBlocks}</strong>
            <input
              type="range" min={2} max={8} value={numBlocks}
              onChange={(e) => startNewGame(Number(e.target.value))}
              style={{ width: 110 }}
            />
          </label>
        ) : (
          <span className="sliderLabel">
            Blocks: <strong style={{ margin: "0 6px" }}>{numBlocks}</strong>
          </span>
        )}
        <div style={{ display: "flex", gap: 6 }}>
          {!customConf && (
            <button className="btn" onClick={() => startNewGame(numBlocks)}>New Goal</button>
          )}
          <button className="btn" onClick={doUndo} disabled={!canUndo(history) || isAiTurn}>Undo</button>
          <button className="btn btnDanger" onClick={resetGame}>Reset</button>
          {mode === "hvai" && matchId && (
            <button className="btn" onClick={handleHint} disabled={isWin || isAiTurn}>Hint</button>
          )}
          <button className="btn" onClick={onBack}>Menu</button>
        </div>
      </div>

      {/* Boards — Goal LEFT, Current RIGHT */}
      <div className="gameBoards" ref={boardsRef}>

        {/* Goal state — LEFT */}
        <div className="gameCard goalReadonly">
          <div className="gameCardHead">
            <span className="cardTitle">Goal State</span>
            <span className="cardMeta">Reach this arrangement to win</span>
          </div>
          <div className="gameCardBody">
            {boardDims.w > 0 && (
              <GoalBoard
                stacks={goalStacks}
                availW={boardDims.w}
                availH={boardDims.h}
              />
            )}
          </div>
        </div>

        {/* Current state — RIGHT */}
        <div className="gameCard">
          <div className="gameCardHead">
            <span className="cardTitle">Current State</span>
            <span className="cardMeta">
              {mode === "hvai" ? "P1 = You · P2 = AI" : "Drag the top block to another stack"}
            </span>
          </div>
          <div className="gameCardBody">
            {boardDims.w > 0 && (
              <GameBoard
                stacks={state.stacks}
                onMove={handleMove}
                disabled={isWin || isAiTurn}
                availW={boardDims.w}
                availH={boardDims.h}
              />
            )}
            <ProgressBar currentStacks={state.stacks} goalStacks={goalStacks} />
          </div>
        </div>

      </div>

      {isWin && (
        <WinOverlay
          moves={state.moveCount}
          time={timer.format()}
          minSteps={customConf?.minSteps}
          onReset={resetGame}
          onMenu={onBack}
        />
      )}
    </div>
  );
}
