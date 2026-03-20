import { useState } from "react";
import { api } from "../api/client";
import type { Stacks, BlockId, ConfigState } from "../core/types";

const ALL_BLOCK_IDS: BlockId[] = ["A", "B", "C", "D", "E", "F", "G", "H"];

const BLOCK_COLORS: Record<string, string> = {
  A: "#7dd3fc", B: "#a78bfa", C: "#fb7185", D: "#34d399",
  E: "#fbbf24", F: "#f472b6", G: "#60a5fa", H: "#a3e635",
};

type BoardState = {
  stacks: Stacks;
  pool: BlockId[];
  selected: BlockId | null;
};

function makeFreshBoard(n: number): BoardState {
  return {
    stacks: Array.from({ length: n }, () => []),
    pool: ALL_BLOCK_IDS.slice(0, n),
    selected: null,
  };
}

function normalizeStacks(stacks: Stacks): string {
  return stacks
    .filter((s) => s.length > 0)
    .map((s) => s.join(","))
    .sort()
    .join("|");
}

type Phase = "p1" | "p2" | "solved";

type CustomConfig = Extract<ConfigState, { mode: "custom" }>;

type Props = {
  onStart: (config: CustomConfig) => void;
  onBack: () => void;
};

export function CustomSetupScreen({ onStart, onBack }: Props) {
  const [numBlocks, setNumBlocks] = useState(4);
  const [phase, setPhase] = useState<Phase>("p1");
  const [p1Stacks, setP1Stacks] = useState<Stacks>([]);
  const [board, setBoard] = useState<BoardState>(() => makeFreshBoard(4));
  const [error, setError] = useState<string | null>(null);
  const [solving, setSolving] = useState(false);
  const [minSteps, setMinSteps] = useState<number | null>(null);
  const [finalP2Stacks, setFinalP2Stacks] = useState<Stacks>([]);

  function handleNumBlocksChange(n: number) {
    setNumBlocks(n);
    setPhase("p1");
    setBoard(makeFreshBoard(n));
    setP1Stacks([]);
    setError(null);
    setMinSteps(null);
  }

  // Click anywhere in a stack column:
  //   • If holding a block → place it on top of this stack
  //   • If not holding → pick up the top block of this stack
  function handleStackClick(si: number) {
    setError(null);
    setBoard((prev) => {
      if (prev.selected !== null) {
        return {
          ...prev,
          stacks: prev.stacks.map((s, i) =>
            i === si ? [...s, prev.selected!] : s
          ),
          selected: null,
        };
      }
      const stack = prev.stacks[si];
      if (!stack || stack.length === 0) return prev;
      const topBlock = stack[stack.length - 1]!;
      return {
        ...prev,
        stacks: prev.stacks.map((s, i) => (i === si ? s.slice(0, -1) : s)),
        selected: topBlock,
      };
    });
  }

  function handlePoolClick(id: BlockId) {
    setError(null);
    setBoard((prev) => {
      if (prev.selected !== null) {
        // Swap: put current held block back in pool, pick up the clicked one
        return {
          ...prev,
          pool: [...prev.pool.filter((b) => b !== id), prev.selected!],
          selected: id,
        };
      }
      return {
        ...prev,
        pool: prev.pool.filter((b) => b !== id),
        selected: id,
      };
    });
  }

  function cancelSelection() {
    setBoard((prev) => {
      if (prev.selected === null) return prev;
      return { ...prev, pool: [...prev.pool, prev.selected], selected: null };
    });
  }

  function handleConfirmP1() {
    if (board.pool.length > 0 || board.selected !== null) {
      setError("Place all blocks into the stacks before confirming.");
      return;
    }
    setP1Stacks(board.stacks.map((s) => [...s]));
    setPhase("p2");
    setBoard(makeFreshBoard(numBlocks));
    setError(null);
  }

  async function handleConfirmP2() {
    if (board.pool.length > 0 || board.selected !== null) {
      setError("Place all blocks into the stacks before confirming.");
      return;
    }
    const p2Stacks = board.stacks.map((s) => [...s]);

    if (normalizeStacks(p1Stacks) === normalizeStacks(p2Stacks)) {
      setError(
        "Initial and goal states are identical — Player 2 must set a different arrangement."
      );
      return;
    }

    setError(null);
    setSolving(true);
    try {
      const result = await api.solveCheck(p1Stacks, p2Stacks);
      if (!result.solvable || result.optimalMoves === null) {
        setError(
          "No solution exists between these two states. Please try different arrangements."
        );
        setSolving(false);
        return;
      }
      setMinSteps(result.optimalMoves);
      setFinalP2Stacks(p2Stacks);
      setPhase("solved");
    } catch {
      setError("Cannot reach the server. Make sure the backend is running on port 3001.");
    } finally {
      setSolving(false);
    }
  }

  function handleStart() {
    if (minSteps === null) return;
    onStart({
      mode: "custom",
      numBlocks,
      initialStacks: p1Stacks,
      goalStacks: finalP2Stacks,
      minSteps,
    });
  }

  function redoSetup() {
    setPhase("p1");
    setBoard(makeFreshBoard(numBlocks));
    setError(null);
    setMinSteps(null);
  }

  const isAllPlaced = board.pool.length === 0 && board.selected === null;

  return (
    <div className="setupScreen">
      {/* ── Header ── */}
      <div className="setupHeader">
        <div className="setupPhaseLabel">
          {phase === "p1" && "Phase 1 of 2 — Player 1: Set the Initial State"}
          {phase === "p2" && "Phase 2 of 2 — Player 2: Set the Goal State"}
          {phase === "solved" && "Ready to Play!"}
        </div>
        <div className="setupSubLabel">
          {phase === "p1" &&
            `Arrange all ${numBlocks} blocks across the stacks as the starting position.`}
          {phase === "p2" &&
            "Arrange all blocks as the target configuration to reach."}
          {phase === "solved" && minSteps !== null && (
            <>
              Minimum steps to solve:{" "}
              <strong style={{ color: "var(--accent)" }}>{minSteps}</strong>
            </>
          )}
        </div>
      </div>

      {/* ── Blocks slider (Phase 1 only) ── */}
      {phase === "p1" && (
        <div className="setupBlocksControl">
          <label className="sliderLabel">
            Blocks:{" "}
            <strong style={{ margin: "0 6px" }}>{numBlocks}</strong>
            <input
              type="range"
              min={2}
              max={8}
              value={numBlocks}
              onChange={(e) => handleNumBlocksChange(Number(e.target.value))}
              style={{ width: 120 }}
            />
          </label>
        </div>
      )}

      {/* ── Setup board (Phase 1 & 2) ── */}
      {phase !== "solved" && (
        <>
          {/* Pool */}
          <div className="setupPool">
            <div className="setupPoolLabel">
              {board.selected ? (
                <>
                  Holding{" "}
                  <strong style={{ color: BLOCK_COLORS[board.selected] }}>
                    {board.selected}
                  </strong>{" "}
                  — click a stack column to place it
                </>
              ) : board.pool.length === 0 ? (
                "All blocks placed ✓"
              ) : (
                "Unplaced blocks — click one to pick it up"
              )}
            </div>
            <div className="setupPoolBlocks">
              {board.pool.map((id) => (
                <button
                  key={id}
                  className="setupBlockChip"
                  style={{ background: BLOCK_COLORS[id] ?? "#8aa0b8" }}
                  onClick={() => handlePoolClick(id)}
                >
                  {id}
                </button>
              ))}
              {board.selected && (
                <button className="btn" style={{ fontSize: 12, padding: "4px 10px" }} onClick={cancelSelection}>
                  Cancel
                </button>
              )}
            </div>
          </div>

          {/* Stacks */}
          <div className="setupStacks">
            {board.stacks.map((stack, si) => (
              <div
                key={si}
                className={`setupStackCol${board.selected ? " setupStackColActive" : ""}`}
                onClick={() => handleStackClick(si)}
              >
                <div className="setupStackLabel">S{si + 1}</div>
                <div className="setupStackBody">
                  {stack.map((id, bi) => (
                    <div
                      key={id}
                      className={`setupBlockItem${bi === stack.length - 1 ? " setupBlockItemTop" : ""}`}
                      style={{ background: BLOCK_COLORS[id] ?? "#8aa0b8" }}
                    >
                      {id}
                    </div>
                  ))}
                </div>
                <div className="setupStackBase" />
              </div>
            ))}
          </div>

          {error && <div className="setupError">{error}</div>}

          <div className="setupFooter">
            <button className="btn" onClick={onBack}>
              ← Back
            </button>
            {phase === "p1" && (
              <button
                className="btn"
                disabled={!isAllPlaced}
                onClick={handleConfirmP1}
              >
                Confirm Initial State →
              </button>
            )}
            {phase === "p2" && (
              <>
                <button className="btn" onClick={() => { setPhase("p1"); setBoard(makeFreshBoard(numBlocks)); setError(null); }}>
                  ← Re-do P1
                </button>
                <button
                  className="btn"
                  disabled={!isAllPlaced || solving}
                  onClick={() => void handleConfirmP2()}
                >
                  {solving ? "Calculating…" : "Confirm Goal State →"}
                </button>
              </>
            )}
          </div>
        </>
      )}

      {/* ── Solved panel ── */}
      {phase === "solved" && minSteps !== null && (
        <div className="setupSolvedPanel">
          <div className="setupSolvedInfo">
            <div className="setupSolvedRow">
              <span className="setupSolvedLabel">Initial State (P1)</span>
              <MiniBoard stacks={p1Stacks} />
            </div>
            <div className="setupSolvedArrow">→</div>
            <div className="setupSolvedRow">
              <span className="setupSolvedLabel">Goal State (P2)</span>
              <MiniBoard stacks={finalP2Stacks} />
            </div>
          </div>

          <div className="setupMinStepsBadge">
            <span className="badge" style={{ fontSize: 14, padding: "8px 18px" }}>
              Minimum steps: <strong>{minSteps}</strong>
            </span>
          </div>

          {error && <div className="setupError">{error}</div>}

          <div className="setupFooter">
            <button className="btn" onClick={onBack}>
              ← Main Menu
            </button>
            <button className="btn" onClick={redoSetup}>
              ↺ Redo Setup
            </button>
            <button className="btn" onClick={handleStart}>
              Start Game →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MiniBoard({ stacks }: { stacks: Stacks }) {
  const nonEmpty = stacks.filter((s) => s.length > 0);
  return (
    <div className="miniBoard">
      {nonEmpty.map((stack, i) => (
        <div key={i} className="miniStack">
          {/* column-reverse: first DOM element appears at the bottom visually */}
          {stack.map((id) => (
            <div
              key={id}
              className="miniBlock"
              style={{ background: BLOCK_COLORS[id] ?? "#8aa0b8" }}
            >
              {id}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
