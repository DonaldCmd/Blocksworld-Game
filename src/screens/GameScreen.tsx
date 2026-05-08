import { useCallback, useEffect, useRef, useState } from "react";
import type { ConfigState, Stacks, BlockId, HtbSaveResult } from "../core/types";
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
  onNewHtbPuzzle: () => void;
  onShowHtbHistory: () => void;
};

export function GameScreen({ config, onBack, onNewHtbPuzzle, onShowHtbHistory }: Props) {
  const { mode } = config;

  const customConf = config.mode === "custom" ? config : null;
  const hvhConf = config.mode === "hvh" ? config : null;

  const initN = hvhConf ? 8 : (customConf?.numBlocks ?? 3);
  const initBlockIds = ALL_BLOCK_IDS.slice(0, initN);

  const [numBlocks, setNumBlocks] = useState(initN);

  const [goalStacks, setGoalStacks] = useState<Stacks>(() => {
    if (hvhConf) return hvhConf.goalStacks;
    if (customConf) return customConf.goalStacks;
    return generateGoal(initBlockIds);
  });

  const getInitStacks = (): Stacks => {
    if (hvhConf) return hvhConf.initialStacks;
    if (customConf) return customConf.initialStacks;
    return makeInitial(ALL_BLOCK_IDS.slice(0, initN));
  };

  const [history, setHistory] = useState<HistoryState>(() =>
    makeHistory({
      stacks: getInitStacks(),
      currentPlayer: 1 as const,
      moveCount: 0,
    })
  );

  const [isWinPrimary, setIsWinPrimary] = useState(false);
  const [htbSaveResult, setHtbSaveResult] = useState<HtbSaveResult | null | undefined>(undefined);
  const [message, setMessage] = useState("Player 1's turn — drag the TOP block to another stack.");
  const [matchId, setMatchId] = useState<string | null>(null);

  const timer = useTimer();
  const state = history.present;
  const isWin = isWinPrimary;

  // ── Board layout measurement ───────────────────────────────────
  const boardsRef = useRef<HTMLDivElement>(null);
  const [boardDims, setBoardDims] = useState({ w: 380, h: 320 });
  const [goalDims, setGoalDims] = useState({ w: 380, h: 320 });

  useEffect(() => {
    const el = boardsRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      const h = Math.max(r.height - 44 - 20, 80);
      const w = Math.max((r.width - 10) / 2 - 20, 80);
      setBoardDims({ w, h });
      setGoalDims({ w, h });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── Timer starts the moment the game screen mounts ────────────
  useEffect(() => {
    timer.start();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Backend registration (hvai only) ──────────────────────────
  const registerMatch = useCallback(
    (n: number, goal: Stacks) => {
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
    },
    [mode]
  );

  useEffect(() => {
    registerMatch(numBlocks, goalStacks);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── New game (hvai only — slider changes) ─────────────────────
  function startNewGame(n: number) {
    if (customConf || hvhConf) return;
    const blockIds = ALL_BLOCK_IDS.slice(0, n);
    setNumBlocks(n);
    setIsWinPrimary(false);
    setHtbSaveResult(undefined);
    timer.reset();
    timer.start();
    setHistory(
      makeHistory({
        stacks: makeInitial(blockIds),
        currentPlayer: 1 as const,
        moveCount: 0,
      })
    );
    setMessage("Player 1's turn — drag the TOP block to another stack.");
    const newGoal = generateGoal(blockIds);
    setGoalStacks(newGoal);
    registerMatch(n, newGoal);
  }

  // ── Move handler ───────────────────────────────────────────────
  const handleMove = useCallback(
    (from: number, to: number) => {
      if (isWin) return;

      const res = tryMove(history, from, to, { checkReversal: mode !== "hvh" });
      if (!res.ok) { setMessage(res.reason); return; }

      const nextHistory = res.next;
      setHistory(nextHistory);

      if (mode === "hvai" && matchId) {
        api.postMove(matchId, from, to).catch(() => {/* non-fatal */});
      }

      const won = checkWin(nextHistory.present.stacks, goalStacks);
      if (won) {
        setIsWinPrimary(true);
        timer.pause();

        if (mode === "hvh" && hvhConf) {
          setHtbSaveResult(null); // show "Saving…" state in overlay
          api
            .saveHtbMatch(hvhConf.puzzleId, nextHistory.present.moveCount, timer.elapsed)
            .then((result) => setHtbSaveResult(result))
            .catch(() => setHtbSaveResult(null));
        } else if (customConf !== null) {
          const used = nextHistory.present.moveCount;
          setMessage(
            used === customConf.minSteps
              ? `Perfect Clear! Solved in the minimum ${used} steps!`
              : `Goal reached in ${used} steps. Minimum was ${customConf.minSteps}.`
          );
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
    [isWin, history, mode, matchId, goalStacks, timer, state.moveCount, customConf, hvhConf]
  );

  // ── Hint ───────────────────────────────────────────────────────
  function handleHint() {
    if (!matchId) return;
    api
      .getHint(matchId)
      .then((h) => {
        if (h.move) {
          setMessage(`Hint: Stack ${h.move.from + 1} → Stack ${h.move.to + 1}`);
        }
      })
      .catch(() => setMessage("Could not get hint."));
  }

  // ── AI move ────────────────────────────────────────────────────
  const handleAiMove = useCallback(
    (from: number, to: number) => {
      if (isWin) return;
      const res = tryMove(history, from, to);
      if (!res.ok) return;
      const nextHistory = res.next;
      setHistory(nextHistory);
      const won = checkWin(nextHistory.present.stacks, goalStacks);
      if (won) {
        setIsWinPrimary(true);
        timer.pause();
        setMessage("Goal reached! Well done!");
        return;
      }
      setMessage("Your turn (Player 1).");
    },
    [isWin, history, goalStacks, timer, state.moveCount]
  );

  const isAiTurn = mode === "hvai" && state.currentPlayer === 2 && !isWin;
  useAiPlayer({
    enabled: isAiTurn,
    matchId,
    onMove: handleAiMove,
    onError: (msg) => setMessage(`AI error: ${msg}`),
  });

  // ── Undo ───────────────────────────────────────────────────────
  function doUndo() {
    if (!canUndo(history)) return;
    let nextH = undo(history);
    if (mode === "hvai" && canUndo(nextH)) nextH = undo(nextH);
    setHistory(nextH);
    setIsWinPrimary(false);
    setMessage("Move undone.");
  }

  // ── Reset (same puzzle / same config) ─────────────────────────
  function resetGame() {
    const initStacks =
      hvhConf?.initialStacks ??
      customConf?.initialStacks ??
      makeInitial(ALL_BLOCK_IDS.slice(0, numBlocks));
    setHistory(
      makeHistory({
        stacks: initStacks,
        currentPlayer: 1 as const,
        moveCount: 0,
      })
    );
    setIsWinPrimary(false);
    setHtbSaveResult(undefined);
    timer.reset();
    timer.start();
    setMessage("Player 1's turn — drag the TOP block to another stack.");
    if (mode === "hvai") {
      registerMatch(numBlocks, goalStacks);
    }
  }

  // ── Render ─────────────────────────────────────────────────────
  return (
    <div className="gameLayout">

      {/* Header */}
      <div className="gameHeader">
        <div className="gameHeaderLeft">
          <span className="gameTitle">BlocksWorld</span>
          <span className="badge">
            {mode === "hvai"
              ? "Human vs AI"
              : mode === "custom"
              ? "Custom Challenge"
              : "Human turn-based"}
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
              ? state.currentPlayer === 1
                ? "Your Turn"
                : "AI Turn"
              : `P${state.currentPlayer}`}
          </span>
          <span className="badge">Moves: {state.moveCount}</span>
          <TimerDisplay time={timer.format()} />
        </div>
      </div>

      {/* Controls */}
      <div className="gameControls">
        {mode !== "hvh" && !customConf ? (
          <label className="sliderLabel">
            Blocks: <strong style={{ margin: "0 6px" }}>{numBlocks}</strong>
            <input
              type="range"
              min={2}
              max={8}
              value={numBlocks}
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
          {mode !== "hvh" && !customConf && (
            <button className="btn" onClick={() => startNewGame(numBlocks)}>
              New Goal
            </button>
          )}
          {mode !== "hvh" && (
            <button
              className="btn"
              onClick={doUndo}
              disabled={!canUndo(history) || isAiTurn}
            >
              Undo
            </button>
          )}
          <button className="btn btnDanger" onClick={resetGame}>
            Reset
          </button>
          {mode === "hvai" && matchId && (
            <button
              className="btn"
              onClick={handleHint}
              disabled={isWin || isAiTurn}
            >
              Hint
            </button>
          )}
          <button className="btn" onClick={onBack}>
            Menu
          </button>
        </div>
      </div>

      {/* Boards — 2-column for all modes */}
      <div className="gameBoards" ref={boardsRef}>

        {/* Goal state — LEFT */}
        <div className="gameCard goalReadonly">
          <div className="gameCardHead">
            <span className="cardTitle">Goal State</span>
            <span className="cardMeta">Reach this arrangement to win</span>
          </div>
          <div className="gameCardBody">
            {goalDims.w > 0 && (
              <GoalBoard
                stacks={goalStacks}
                availW={goalDims.w}
                availH={goalDims.h}
              />
            )}
          </div>
        </div>

        {/* Current state — RIGHT */}
        <div className="gameCard">
          <div className="gameCardHead">
            <span className="cardTitle">Current State</span>
            <span className="cardMeta">
              {mode === "hvai"
                ? "P1 = You · P2 = AI"
                : mode === "hvh"
                ? `Player ${state.currentPlayer}'s turn — drag the top block`
                : "Drag the top block to another stack"}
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
          htbSaveResult={mode === "hvh" ? htbSaveResult : undefined}
          minSteps={mode !== "hvh" ? (customConf?.minSteps ?? (numBlocks - 1)) : undefined}
          onReset={resetGame}
          onMenu={onBack}
          onNewHtbPuzzle={mode === "hvh" ? onNewHtbPuzzle : undefined}
          onShowHtbHistory={mode === "hvh" ? onShowHtbHistory : undefined}
        />
      )}
    </div>
  );
}
