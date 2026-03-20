import type { Stacks } from "../core/types";

function computeProgress(
  current: Stacks,
  goal: Stacks
): { correct: number; total: number } {
  const total = goal.flat().length;
  let correct = 0;
  for (let si = 0; si < goal.length; si++) {
    const gStack = goal[si] ?? [];
    const cStack = current[si] ?? [];
    for (let bi = 0; bi < gStack.length; bi++) {
      if (cStack[bi] === gStack[bi]) correct++;
      else break; // stop at first mismatch from bottom
    }
  }
  return { correct, total };
}

type Props = { currentStacks: Stacks; goalStacks: Stacks };

export function ProgressBar({ currentStacks, goalStacks }: Props) {
  const { correct, total } = computeProgress(currentStacks, goalStacks);
  const pct = total === 0 ? 0 : Math.round((correct / total) * 100);

  return (
    <div className="progressWrapper">
      <div className="progressLabel">
        Progress: {correct}/{total} blocks
      </div>
      <div className="progressTrack">
        <div className="progressFill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
