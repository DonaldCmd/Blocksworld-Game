import { useEffect, useRef, useState } from "react";
import { Stage, Layer, Rect, Text, Group } from "react-konva";
import type Konva from "konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Stacks } from "../core/types";

const BLOCK_COLORS: Record<string, string> = {
  A: "#7dd3fc", B: "#a78bfa", C: "#fb7185", D: "#34d399",
  E: "#fbbf24", F: "#f472b6", G: "#60a5fa", H: "#a3e635",
};

function blockColor(id: string): string {
  return BLOCK_COLORS[id] ?? "#8aa0b8";
}

/** Compute block dimensions that fill the available space. */
function computeLayout(availW: number, availH: number, numStacks: number, maxH: number) {
  const GAP = 8;
  const LABEL_H = 18;
  // Candidate block width from horizontal space
  const bwByW = Math.floor((availW - (numStacks + 1) * GAP) / numStacks);
  // Candidate block height from vertical space
  const bhByH = Math.floor((availH - LABEL_H - (maxH + 2) * GAP) / (maxH + 1));
  // Block aspect ratio ~2:1 (width:height)
  const RATIO = 0.48;
  // Pick the limiting dimension
  const BW = Math.min(Math.max(bwByW, 40), Math.max(Math.round(bhByH / RATIO), 40), 100);
  const BH = Math.max(Math.round(BW * RATIO), 22);
  const GAP_FINAL = Math.max(Math.round(BW * 0.1), 6);
  return { BW, BH, GAP: GAP_FINAL, LABEL_H };
}

type Props = {
  stacks: Stacks;
  onMove: (from: number, to: number) => void;
  disabled?: boolean;
  availW?: number;
  availH?: number;
};

export function GameBoard({ stacks, onMove, disabled = false, availW = 380, availH = 300 }: Props) {
  const numStacks = stacks.length;
  const maxH = Math.max(...stacks.map((s) => s.length), 3);

  const { BW, BH, GAP, LABEL_H } = computeLayout(availW, availH, numStacks, maxH);

  const stackX = (si: number) => GAP + si * (BW + GAP);
  const blockY = (bi: number, cH: number) => cH - GAP - (bi + 1) * (BH + GAP);

  const canvasW = numStacks * (BW + GAP) + GAP;
  const canvasH = LABEL_H + (maxH + 1) * (BH + GAP) + GAP;

  const [hovered, setHovered] = useState<number | null>(null);
  const nodeRefs = useRef<Map<string, Konva.Group>>(new Map());

  useEffect(() => {
    stacks.forEach((stack, si) => {
      stack.forEach((id, bi) => {
        const node = nodeRefs.current.get(id);
        if (node) node.to({ x: stackX(si), y: blockY(bi, canvasH), duration: 0.18 });
      });
    });
  }, [stacks, canvasH]); // eslint-disable-line react-hooks/exhaustive-deps

  function findDropZone(centerX: number): number | null {
    for (let i = 0; i < numStacks; i++) {
      const zx = stackX(i);
      if (centerX >= zx && centerX <= zx + BW) return i;
    }
    return null;
  }

  function handleDragEnd(fromSi: number, e: KonvaEventObject<DragEvent>) {
    const node = e.target as Konva.Group;
    const centerX = node.x() + BW / 2;
    const toSi = findDropZone(centerX);
    const stack = stacks[fromSi];
    const bi = (stack?.length ?? 1) - 1;
    node.to({ x: stackX(fromSi), y: blockY(bi, canvasH), duration: 0.12 });
    if (toSi !== null && toSi !== fromSi) onMove(fromSi, toSi);
  }

  return (
    <Stage width={canvasW} height={canvasH} style={{ cursor: "default" }}>
      <Layer>
        {/* Drop zone backgrounds */}
        {Array.from({ length: numStacks }, (_, si) => (
          <Rect
            key={`zone-${si}`}
            x={stackX(si)} y={LABEL_H}
            width={BW} height={canvasH - LABEL_H - GAP}
            fill={hovered === si ? "rgba(125,211,252,0.09)" : "rgba(255,255,255,0.03)"}
            stroke={hovered === si ? "#7dd3fc" : "#1e2d42"}
            strokeWidth={1.5} cornerRadius={8}
            onMouseEnter={() => setHovered(si)}
            onMouseLeave={() => setHovered(null)}
          />
        ))}
        {/* Stack labels */}
        {Array.from({ length: numStacks }, (_, si) => (
          <Text
            key={`label-${si}`}
            x={stackX(si)} y={LABEL_H - 14}
            width={BW} text={`S${si + 1}`}
            fontSize={10} fill="#4a6080" align="center"
          />
        ))}
        {/* Blocks */}
        {stacks.map((stack, si) =>
          stack.map((id, bi) => {
            const isTop = bi === stack.length - 1;
            const draggable = isTop && !disabled;
            return (
              <Group
                key={id}
                x={stackX(si)} y={blockY(bi, canvasH)}
                draggable={draggable}
                onDragEnd={draggable ? (e) => handleDragEnd(si, e) : undefined}
                onMouseEnter={(e) => {
                  if (draggable) {
                    const stage = e.target.getStage();
                    if (stage) stage.container().style.cursor = "grab";
                  }
                }}
                onMouseLeave={(e) => {
                  const stage = e.target.getStage();
                  if (stage) stage.container().style.cursor = "default";
                }}
                ref={(node) => {
                  if (node) nodeRefs.current.set(id, node);
                  else nodeRefs.current.delete(id);
                }}
              >
                <Rect
                  width={BW} height={BH}
                  fill={blockColor(id)} cornerRadius={6}
                  shadowColor="rgba(0,0,0,0.4)"
                  shadowBlur={isTop ? 8 : 3}
                  shadowOffsetY={isTop ? 2 : 1}
                  opacity={isTop ? 1 : 0.85}
                />
                <Text
                  width={BW} height={BH} text={id}
                  fontSize={Math.round(BH * 0.55)} fontStyle="bold" fill="#0b0f17"
                  align="center" verticalAlign="middle"
                />
                {isTop && BH >= 28 && (
                  <Text
                    y={BH - Math.round(BH * 0.32)}
                    width={BW} text="top"
                    fontSize={Math.round(BH * 0.28)}
                    fill="rgba(0,0,0,0.4)" align="center"
                  />
                )}
              </Group>
            );
          })
        )}
      </Layer>
    </Stage>
  );
}
