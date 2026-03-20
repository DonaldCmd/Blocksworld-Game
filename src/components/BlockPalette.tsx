import { Stage, Layer, Rect, Text, Group } from "react-konva";
import type { KonvaEventObject } from "konva/lib/Node";
import type Konva from "konva";
import type { BlockId } from "../core/types";

const BW = 64;
const BH = 40;
const GAP = 10;

const BLOCK_COLORS: Record<string, string> = {
  A: "#7dd3fc",
  B: "#a78bfa",
  C: "#fb7185",
  D: "#34d399",
  E: "#fbbf24",
  F: "#f472b6",
  G: "#60a5fa",
  H: "#a3e635",
};

function blockColor(id: string): string {
  return BLOCK_COLORS[id] ?? "#8aa0b8";
}

type DropTarget = { side: "initial" | "goal"; stackIndex: number };

type Props = {
  blocks: BlockId[];
  /** Called when a block is successfully dropped on a stack zone */
  onPlace: (blockId: BlockId, target: DropTarget) => void;
  /** Absolute bounding boxes of each stack zone, relative to the page */
  dropZones: {
    side: "initial" | "goal";
    stackIndex: number;
    x: number;
    y: number;
    w: number;
    h: number;
  }[];
};

export function BlockPalette({ blocks, onPlace, dropZones }: Props) {
  const canvasW = blocks.length * (BW + GAP) + GAP;
  const canvasH = BH + GAP * 2;

  function handleDragEnd(blockId: BlockId, e: KonvaEventObject<DragEvent>) {
    const node = e.target as Konva.Node;
    // Get absolute position of the dragged node
    const absPos = node.getAbsolutePosition();
    const centerX = absPos.x + BW / 2;
    const centerY = absPos.y + BH / 2;

    // Find matching drop zone
    const target = dropZones.find(
      (z) =>
        centerX >= z.x &&
        centerX <= z.x + z.w &&
        centerY >= z.y &&
        centerY <= z.y + z.h
    );

    // Snap back to palette position
    const idx = blocks.indexOf(blockId);
    node.to({
      x: GAP + idx * (BW + GAP),
      y: GAP,
      duration: 0.12,
    });

    if (target) {
      onPlace(blockId, { side: target.side, stackIndex: target.stackIndex });
    }
  }

  return (
    <Stage width={canvasW} height={canvasH}>
      <Layer>
        {blocks.map((id, idx) => (
          <Group
            key={id}
            x={GAP + idx * (BW + GAP)}
            y={GAP}
            draggable
            onDragEnd={(e) => handleDragEnd(id, e)}
          >
            <Rect
              width={BW}
              height={BH}
              fill={blockColor(id)}
              cornerRadius={6}
              shadowColor="rgba(0,0,0,0.4)"
              shadowBlur={6}
              shadowOffsetY={2}
            />
            <Text
              width={BW}
              height={BH}
              text={id}
              fontSize={15}
              fontStyle="bold"
              fill="#0b0f17"
              align="center"
              verticalAlign="middle"
            />
          </Group>
        ))}
      </Layer>
    </Stage>
  );
}
