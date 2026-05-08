import { Stage, Layer, Rect, Text, Group } from "react-konva";
import type { Stacks } from "../core/types";

const BLOCK_COLORS: Record<string, string> = {
  A: "#7dd3fc", B: "#a78bfa", C: "#fb7185", D: "#34d399",
  E: "#fbbf24", F: "#f472b6", G: "#60a5fa", H: "#a3e635",
};

function blockColor(id: string): string {
  return BLOCK_COLORS[id] ?? "#8aa0b8";
}

function computeLayout(availW: number, availH: number, numStacks: number, maxH: number) {
  const GAP = 8;
  const LABEL_H = 18;
  const bwByW = Math.floor((availW - (numStacks + 1) * GAP) / numStacks);
  const bhByH = Math.floor((availH - LABEL_H - (maxH + 2) * GAP) / (maxH + 1));
  const RATIO = 0.48;
  const BW = Math.min(Math.max(bwByW, 40), Math.max(Math.round(bhByH / RATIO), 40), 100);
  const BH = Math.max(Math.round(BW * RATIO), 22);
  const GAP_FINAL = Math.max(Math.round(BW * 0.1), 6);
  return { BW, BH, GAP: GAP_FINAL, LABEL_H };
}

type Props = {
  stacks: Stacks;
  availW?: number;
  availH?: number;
  highlighted?: boolean;
};

export function GoalBoard({ stacks, availW = 380, availH = 300, highlighted = false }: Props) {
  const numStacks = stacks.length;
  const maxH = Math.max(...stacks.map((s) => s.length), 3);

  const { BW, BH, GAP, LABEL_H } = computeLayout(availW, availH, numStacks, maxH);

  const stackX = (si: number) => GAP + si * (BW + GAP);
  const blockY = (bi: number, cH: number) => cH - GAP - (bi + 1) * (BH + GAP);

  const canvasW = numStacks * (BW + GAP) + GAP;
  const canvasH = LABEL_H + (maxH + 1) * (BH + GAP) + GAP;

  return (
    <Stage
      width={canvasW}
      height={canvasH}
      style={{
        opacity: 0.8,
        filter: highlighted ? "drop-shadow(0 0 8px rgba(125,211,252,0.55))" : undefined,
      }}
    >
      <Layer>
        {/* Stack zone backgrounds */}
        {Array.from({ length: numStacks }, (_, si) => (
          <Rect
            key={`zone-${si}`}
            x={stackX(si)} y={LABEL_H}
            width={BW} height={canvasH - LABEL_H - GAP}
            fill="rgba(255,255,255,0.02)"
            stroke="#1e2d42" strokeWidth={1.5} cornerRadius={8}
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
        {/* Blocks (non-draggable) */}
        {stacks.map((stack, si) =>
          stack.map((id, bi) => (
            <Group key={id} x={stackX(si)} y={blockY(bi, canvasH)}>
              <Rect
                width={BW} height={BH}
                fill={blockColor(id)} cornerRadius={6} opacity={0.75}
              />
              <Text
                width={BW} height={BH} text={id}
                fontSize={Math.round(BH * 0.55)} fontStyle="bold" fill="#0b0f17"
                align="center" verticalAlign="middle"
              />
            </Group>
          ))
        )}
      </Layer>
    </Stage>
  );
}
