import type { Stacks } from "./types.js";
import type { HeuristicFn } from "./solver.js";

// ── handcrafted heuristic ────────────────────────────────────────────────────

export function misplacedBlocksHeuristic(stacks: Stacks, goal: Stacks): number {
  let misplaced = 0;
  for (let si = 0; si < goal.length; si++) {
    const goalStack = goal[si] ?? [];
    const curStack = stacks[si] ?? [];
    for (let bi = 0; bi < goalStack.length; bi++) {
      if (curStack[bi] !== goalStack[bi]) misplaced++;
    }
  }
  // Also count blocks that exist in current but are in the wrong stack
  const goalFlat = goal.flat();
  for (const block of goalFlat) {
    const goalSi = goal.findIndex((s) => s.includes(block));
    const curSi = stacks.findIndex((s) => s.includes(block));
    if (goalSi !== curSi) misplaced++;
  }
  return misplaced;
}

// ── ONNX heuristic ───────────────────────────────────────────────────────────

// Maximum dimensions for state encoding (8 blocks, 5 stacks, 8 max height)
const MAX_BLOCKS = 8;
const MAX_STACKS = 5;
const MAX_HEIGHT = 8;
const BLOCK_IDS = ["A", "B", "C", "D", "E", "F", "G", "H"];

function encodeState(stacks: Stacks, goal: Stacks): Float32Array {
  // Encoding: for each (stack, height) slot, one-hot over block identity (+ empty)
  // Size = MAX_STACKS * MAX_HEIGHT * (MAX_BLOCKS + 1) * 2 (current + goal)
  const slotSize = MAX_BLOCKS + 1; // +1 for empty
  const sideSize = MAX_STACKS * MAX_HEIGHT * slotSize;
  const vec = new Float32Array(sideSize * 2);

  function encodeOneSide(side: Stacks, offset: number): void {
    for (let si = 0; si < MAX_STACKS; si++) {
      const stack = side[si] ?? [];
      for (let bi = 0; bi < MAX_HEIGHT; bi++) {
        const blockId = stack[bi];
        const base = offset + (si * MAX_HEIGHT + bi) * slotSize;
        if (blockId === undefined) {
          vec[base + MAX_BLOCKS] = 1; // empty slot
        } else {
          const idx = BLOCK_IDS.indexOf(blockId);
          if (idx >= 0) vec[base + idx] = 1;
        }
      }
    }
  }

  encodeOneSide(stacks, 0);
  encodeOneSide(goal, sideSize);
  return vec;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let onnxSession: any = null;

export async function loadOnnxModel(modelPath: string): Promise<void> {
  try {
    // Dynamic import so server starts even if onnxruntime-node is not installed
    const ort = await import("onnxruntime-node");
    onnxSession = await ort.InferenceSession.create(modelPath);
    console.log(`[AI] ONNX model loaded from ${modelPath}`);
  } catch (e) {
    console.warn("[AI] ONNX model unavailable, using handcrafted heuristic:", (e as Error).message);
    onnxSession = null;
  }
}

export async function onnxHeuristic(stacks: Stacks, goal: Stacks): Promise<number> {
  if (!onnxSession) return misplacedBlocksHeuristic(stacks, goal);
  try {
    const ort = await import("onnxruntime-node");
    const input = encodeState(stacks, goal);
    const tensor = new ort.Tensor("float32", input, [1, input.length]);
    const feeds = { state: tensor };
    const results = await onnxSession.run(feeds);
    const output = results["h_value"];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return Math.max(0, (output as any).data[0] as number);
  } catch {
    return misplacedBlocksHeuristic(stacks, goal);
  }
}

// Active heuristic exported for use in endpoints
export let activeHeuristic: HeuristicFn = misplacedBlocksHeuristic;

export function setActiveHeuristic(fn: HeuristicFn): void {
  activeHeuristic = fn;
}
