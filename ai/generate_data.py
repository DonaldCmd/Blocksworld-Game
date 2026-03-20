"""
generate_data.py
----------------
Generates training data for the BlocksWorld heuristic model.

Strategy: start from a goal state, apply N random valid moves (random walk
backward). Each intermediate state is labelled with its distance to the goal
(= N, N-1, ..., 1).  This guarantees every sample is solvable with a known
optimal bound.

Output: ai/data/training.csv
Columns: f0..f(FEATURE_DIM-1), label
"""

import csv
import random
import copy
import os

# ── constants ──────────────────────────────────────────────────────────────────
MAX_BLOCKS = 8
MAX_STACKS = 3
MAX_HEIGHT = 8
BLOCK_IDS = list("ABCDEFGH")

# Feature vector size: 2 sides * MAX_STACKS * MAX_HEIGHT * (MAX_BLOCKS + 1)
# +1 = empty slot token
SLOT_SIZE = MAX_BLOCKS + 1
SIDE_SIZE = MAX_STACKS * MAX_HEIGHT * SLOT_SIZE
FEATURE_DIM = SIDE_SIZE * 2   # current state + goal state


# ── helpers ────────────────────────────────────────────────────────────────────

def encode_side(stacks: list[list[str]]) -> list[float]:
    vec = [0.0] * SIDE_SIZE
    for si in range(MAX_STACKS):
        stack = stacks[si] if si < len(stacks) else []
        for bi in range(MAX_HEIGHT):
            base = (si * MAX_HEIGHT + bi) * SLOT_SIZE
            block = stack[bi] if bi < len(stack) else None
            if block is None:
                vec[base + MAX_BLOCKS] = 1.0   # empty
            else:
                idx = BLOCK_IDS.index(block) if block in BLOCK_IDS else -1
                if idx >= 0:
                    vec[base + idx] = 1.0
    return vec


def encode_state(stacks: list[list[str]], goal: list[list[str]]) -> list[float]:
    return encode_side(stacks) + encode_side(goal)


def valid_moves(stacks: list[list[str]]) -> list[tuple[int, int]]:
    moves = []
    for frm in range(len(stacks)):
        if not stacks[frm]:
            continue
        for to in range(len(stacks)):
            if frm != to:
                moves.append((frm, to))
    return moves


def apply_move(stacks: list[list[str]], frm: int, to: int) -> list[list[str]]:
    s = copy.deepcopy(stacks)
    block = s[frm].pop()
    s[to].append(block)
    return s


def generate_goal(n_blocks: int, n_stacks: int = MAX_STACKS) -> list[list[str]]:
    """All n blocks stacked in the first stack, others empty."""
    blocks = random.sample(BLOCK_IDS[:n_blocks], n_blocks)
    goal: list[list[str]] = [[] for _ in range(n_stacks)]
    goal[0] = blocks
    return goal


def generate_episode(
    goal: list[list[str]], n_random_moves: int
) -> list[tuple[list[float], int]]:
    """
    Walk n_random_moves steps away from the goal (backward), recording
    (feature_vector, distance_to_goal) at each step.
    """
    samples: list[tuple[list[float], int]] = []
    current = copy.deepcopy(goal)

    for step in range(n_random_moves, 0, -1):
        moves = valid_moves(current)
        if not moves:
            break
        frm, to = random.choice(moves)
        current = apply_move(current, frm, to)
        feat = encode_state(current, goal)
        samples.append((feat, step))

    return samples


# ── main ───────────────────────────────────────────────────────────────────────

def main():
    os.makedirs("data", exist_ok=True)

    total_samples = 0
    output_path = "data/training.csv"

    with open(output_path, "w", newline="") as f:
        writer = csv.writer(f)
        header = [f"f{i}" for i in range(FEATURE_DIM)] + ["label"]
        writer.writerow(header)

        for n_blocks in range(3, MAX_BLOCKS + 1):
            for _ in range(2000):          # episodes per block count
                max_walk = min(n_blocks * 4, 20)
                walk_len = random.randint(1, max_walk)
                goal = generate_goal(n_blocks)
                samples = generate_episode(goal, walk_len)
                for feat, label in samples:
                    writer.writerow(feat + [label])
                    total_samples += 1

    print(f"Generated {total_samples} samples → {output_path}")


if __name__ == "__main__":
    main()
