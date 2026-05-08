import { useCallback, useRef, useState } from "react";
import { Stage, Layer, Rect, Text, Group } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type Konva from "konva";
import type { BlockId, ConfigState, GameMode, Stacks } from "../core/types";
import { api } from "../api/client";

// ── layout constants ──────────────────────────────────────────────────────────
const BW = 56;
const BH = 32;
const GAP = 8;

const BLOCK_COLORS: Record<string, string> = {
  A: "#7dd3fc", B: "#a78bfa", C: "#fb7185", D: "#34d399",
  E: "#fbbf24", F: "#f472b6", G: "#60a5fa", H: "#a3e635",
};
const ALL_BLOCK_IDS: BlockId[] = ["A", "B", "C", "D", "E", "F", "G", "H"];

function blockColor(id: string): string {
  return BLOCK_COLORS[id] ?? "#8aa0b8";
}

// ── mini stack canvas ─────────────────────────────────────────────────────────

type StackZoneProps = {
  stack: BlockId[];
  stackIndex: number;
  numBlocks: number;
  hoveredZone: string | null;
  onHover: (key: string | null) => void;
  onRemove: (si: number) => void;
};

function StackZone({ stack, stackIndex, numBlocks, hoveredZone, onHover, onRemove }: StackZoneProps) {
  const zoneKey = `${stackIndex}`;
  const isHovered = hoveredZone === zoneKey;
  const canvasW = BW + GAP * 2;
  const canvasH = (numBlocks + 1) * (BH + GAP) + GAP;

  function blockY(bi: number): number {
    return canvasH - GAP - (bi + 1) * (BH + GAP);
  }

  function handleDragEnd(blockId: BlockId, e: KonvaEventObject<DragEvent>) {
    const node = e.target as Konva.Node;
    // Snap back to stack position
    node.to({ x: GAP, y: blockY(stack.indexOf(blockId)), duration: 0.1 });
    const rect = (node.getStage()?.container() as HTMLElement)?.getBoundingClientRect();
    if (!rect) return;
    const absPos = node.getAbsolutePosition();
    const cx = absPos.x + BW / 2;
    const cy = absPos.y + BH / 2;
    const pageX = rect.left + cx;
    const pageY = rect.top + cy;
    // If dragged outside this stage, remove from stack
    if (pageX < rect.left || pageX > rect.right || pageY < rect.top || pageY > rect.bottom) {
      onRemove(stackIndex);
    }
  }

  return (
    <div data-zone={zoneKey} style={{ display: "inline-block" }}>
      <Stage
        width={canvasW}
        height={canvasH}
        onMouseEnter={() => onHover(zoneKey)}
        onMouseLeave={() => onHover(null)}
      >
        <Layer>
          <Rect
            x={GAP / 2} y={GAP}
            width={BW + GAP} height={canvasH - GAP * 2}
            fill={isHovered ? "rgba(125,211,252,0.08)" : "rgba(255,255,255,0.03)"}
            stroke={isHovered ? "#7dd3fc" : "#1e2d42"}
            strokeWidth={1.5} cornerRadius={8}
          />
          <Text
            x={GAP / 2} y={GAP + 4}
            width={BW + GAP}
            text={`S${stackIndex + 1}`}
            fontSize={10} fill="#4a6080" align="center"
          />
          {stack.map((id, bi) => (
            <Group key={id} x={GAP} y={blockY(bi)} draggable onDragEnd={(e) => handleDragEnd(id, e)}>
              <Rect width={BW} height={BH} fill={blockColor(id)} cornerRadius={5} />
              <Text
                width={BW} height={BH} text={id}
                fontSize={14} fontStyle="bold" fill="#0b0f17"
                align="center" verticalAlign="middle"
              />
            </Group>
          ))}
          {stack.length === 0 && (
            <Text
              x={GAP / 2} y={canvasH / 2 - 8}
              width={BW + GAP} text="drop here"
              fontSize={10} fill="#2a3f55" align="center"
            />
          )}
        </Layer>
      </Stage>
    </div>
  );
}

// ── palette (unplaced blocks row) ─────────────────────────────────────────────

type PaletteProps = {
  blocks: BlockId[];
  onDragStart: (blockId: BlockId) => void;
  onDragEnd: (blockId: BlockId, pageX: number, pageY: number) => void;
};

function Palette({ blocks, onDragStart, onDragEnd }: PaletteProps) {
  const canvasW = Math.max(blocks.length, 1) * (BW + GAP) + GAP;
  const canvasH = BH + GAP * 2;

  function handleDragEnd(blockId: BlockId, e: KonvaEventObject<DragEvent>) {
    const node = e.target as Konva.Node;
    const idx = blocks.indexOf(blockId);
    const absPos = node.getAbsolutePosition();
    const rect = (node.getStage()?.container() as HTMLElement)?.getBoundingClientRect();
    const pageX = rect ? rect.left + absPos.x + BW / 2 : 0;
    const pageY = rect ? rect.top + absPos.y + BH / 2 : 0;
    node.to({ x: GAP + idx * (BW + GAP), y: GAP, duration: 0.12 });
    onDragEnd(blockId, pageX, pageY);
  }

  return (
    <Stage width={Math.max(canvasW, 80)} height={canvasH}>
      <Layer>
        {blocks.map((id, idx) => (
          <Group
            key={id}
            x={GAP + idx * (BW + GAP)} y={GAP}
            draggable
            onDragStart={() => onDragStart(id)}
            onDragEnd={(e) => handleDragEnd(id, e)}
          >
            <Rect
              width={BW} height={BH} fill={blockColor(id)} cornerRadius={6}
              shadowColor="rgba(0,0,0,0.4)" shadowBlur={6} shadowOffsetY={2}
            />
            <Text
              width={BW} height={BH} text={id}
              fontSize={15} fontStyle="bold" fill="#0b0f17"
              align="center" verticalAlign="middle"
            />
          </Group>
        ))}
        {blocks.length === 0 && (
          <Text x={0} y={GAP + 12} width={80} text="all placed" fontSize={11} fill="#2a3f55" align="center" />
        )}
      </Layer>
    </Stage>
  );
}

// ── helper: initial stacks = each block on its own ───────────────────────────

function makeInitialStacks(n: number): Stacks {
  return ALL_BLOCK_IDS.slice(0, n).map((id) => [id]);
}

// ── main ConfigScreen ─────────────────────────────────────────────────────────

type Props = {
  mode: GameMode;
  onBack: () => void;
  onStart: (config: ConfigState) => void;
};

type SolvabilityStatus = "unchecked" | "checking" | "solvable" | "unsolvable";

export function ConfigScreen({ mode, onBack, onStart }: Props) {
  const [numBlocks, setNumBlocks] = useState(3);
  const [palette, setPalette] = useState<BlockId[]>(ALL_BLOCK_IDS.slice(0, 3));
  const [goalStacks, setGoalStacks] = useState<Stacks>([[], [], []]);
  const [hoveredZone, setHoveredZone] = useState<string | null>(null);
  const [solvability, setSolvability] = useState<SolvabilityStatus>("unchecked");
  const [optimalMoves, setOptimalMoves] = useState<number | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const draggingBlock = useRef<BlockId | null>(null);

  // Zone element refs for hit-testing (keyed by stack index string)
  const zoneRefs = useRef<Map<string, DOMRect>>(new Map());

  function resetAll(n: number) {
    setNumBlocks(n);
    setPalette(ALL_BLOCK_IDS.slice(0, n));
    setGoalStacks(Array.from({ length: n }, () => []));
    setSolvability("unchecked");
    setOptimalMoves(null);
    setValidationError(null);
  }

  function validate(gStacks: Stacks, n: number): string | null {
    const allIds = ALL_BLOCK_IDS.slice(0, n);
    const gFlat = gStacks.flat().sort().join(",");
    const expected = allIds.join(",");
    if (gFlat !== expected)
      return `Goal state must contain all ${n} blocks (${allIds.join(", ")}) exactly once.`;
    return null;
  }

  async function checkSolvability(gStacks: Stacks, n: number) {
    const err = validate(gStacks, n);
    if (err) { setValidationError(err); setSolvability("unchecked"); return; }
    setValidationError(null);
    setSolvability("checking");
    const iStacks = makeInitialStacks(n);
    try {
      const res = await api.solveCheck(iStacks, gStacks);
      setSolvability(res.solvable ? "solvable" : "unsolvable");
      setOptimalMoves(res.optimalMoves);
    } catch {
      setSolvability("unchecked");
      setValidationError("Could not connect to server for solvability check.");
    }
  }

  function placeBlock(blockId: BlockId, si: number, fromPalette: boolean) {
    const newGoal = goalStacks.map((s) => [...s]);
    const stack = newGoal[si];
    if (!stack) return;
    stack.push(blockId);
    if (fromPalette) setPalette((p) => p.filter((b) => b !== blockId));
    setGoalStacks(newGoal);
    setSolvability("unchecked");
    setOptimalMoves(null);
    void checkSolvability(newGoal, numBlocks);
  }

  function removeFromStack(si: number) {
    const newGoal = goalStacks.map((s) => [...s]);
    const stack = newGoal[si];
    if (!stack || stack.length === 0) return;
    const removed = stack.pop()!;
    setPalette((p) => [...p, removed]);
    setGoalStacks(newGoal);
    setSolvability("unchecked");
    void checkSolvability(newGoal, numBlocks);
  }

  const handlePaletteDragEnd = useCallback(
    (blockId: BlockId, pageX: number, pageY: number) => {
      let dropped = false;
      zoneRefs.current.forEach((rect, key) => {
        if (dropped) return;
        if (pageX >= rect.left && pageX <= rect.right && pageY >= rect.top && pageY <= rect.bottom) {
          placeBlock(blockId, parseInt(key, 10), true);
          dropped = true;
        }
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [goalStacks, numBlocks]
  );

  function zoneRef(key: string, el: HTMLDivElement | null) {
    if (el) zoneRefs.current.set(key, el.getBoundingClientRect());
    else zoneRefs.current.delete(key);
  }

  function handleStart() {
    if (mode === "custom") {
      onStart({ mode: "custom", numBlocks, initialStacks: makeInitialStacks(numBlocks), goalStacks, minSteps: optimalMoves ?? 0 });
    } else {
      onStart({ mode: "hvai" });
    }
  }

  const canStart = solvability === "solvable";

  return (
    <div className="app">
      <div className="topbar">
        <div style={{ textAlign: "center", flex: 1 }}>
          <h1 className="h1Sm">Configure Game</h1>
          <p className="sub">
            Mode: <strong style={{ color: "var(--accent)" }}>{mode === "hvai" ? "Human vs AI" : "Human vs Human"}</strong>
            &nbsp;· 设定目标状态，方块初始各自单独在地上。
          </p>
        </div>
        <div className="toolbar">
          <button className="btn" onClick={onBack}>Back</button>
        </div>
      </div>

      {/* Block count slider */}
      <div className="card" style={{ marginBottom: 10 }}>
        <div className="cardBd" style={{ padding: "10px 16px" }}>
          <label className="sliderLabel">
            方块数量: <strong style={{ margin: "0 8px" }}>{numBlocks}</strong>
            <input
              type="range" min={2} max={8} value={numBlocks}
              onChange={(e) => resetAll(Number(e.target.value))}
              style={{ width: 180, verticalAlign: "middle" }}
            />
          </label>
        </div>
      </div>

      {/* Palette */}
      <div className="card" style={{ marginBottom: 10 }}>
        <div className="cardHd" style={{ justifyContent: "center", textAlign: "center" }}>
          <div>
            <div className="cardTitle">方块调色板</div>
            <div className="cardMeta">把方块拖入下方目标状态的堆栈中</div>
          </div>
        </div>
        <div className="cardBd" style={{ padding: "10px 16px", display: "flex", justifyContent: "center" }}>
          <Palette
            blocks={palette}
            onDragStart={(id) => { draggingBlock.current = id; }}
            onDragEnd={handlePaletteDragEnd}
          />
        </div>
      </div>

      {/* Goal state only */}
      <div className="card" style={{ marginBottom: 10 }}>
        <div className="cardHd" style={{ justifyContent: "center", textAlign: "center" }}>
          <div>
            <div className="cardTitle">目标状态 (Goal State)</div>
            <div className="cardMeta">拖入方块，设计你想要达到的堆叠形态</div>
          </div>
        </div>
        <div className="cardBd" style={{ padding: "10px 16px", display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
          {goalStacks.map((stack, si) => (
            <div
              key={si}
              ref={(el) => zoneRef(`${si}`, el)}
              style={{ display: "inline-block" }}
            >
              <StackZone
                stack={stack}
                stackIndex={si}
                numBlocks={numBlocks}
                hoveredZone={hoveredZone}
                onHover={setHoveredZone}
                onRemove={removeFromStack}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Validation + solvability feedback */}
      <div className="card">
        <div className="cardBd" style={{ textAlign: "center" }}>
          {validationError && <div className="validationError">{validationError}</div>}
          {!validationError && solvability === "checking" && <div className="sub">检查可解性中…</div>}
          {!validationError && solvability === "solvable" && (
            <div className="solvableMsg">
              可解！最优步数：{optimalMoves} 步。
            </div>
          )}
          {!validationError && solvability === "unsolvable" && (
            <div className="validationError">不可解，请换一种排列方式。</div>
          )}
          <div style={{ marginTop: 12, display: "flex", gap: 10, justifyContent: "center" }}>
            <button className="btn" onClick={handleStart} disabled={!canStart}>
              开始游戏
            </button>
            <button className="btn btnDanger" onClick={() => resetAll(numBlocks)}>
              清空重置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
