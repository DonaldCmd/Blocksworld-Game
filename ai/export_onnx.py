"""
export_onnx.py
--------------
Exports the trained PyTorch heuristic model to ONNX format.

Usage:
    python export_onnx.py

Requires: models/heuristic.pt  (produced by train.py)
Output:   models/blocksworld.onnx
"""

import os
import torch
import torch.nn as nn


# ── must match train.py ────────────────────────────────────────────────────────
MAX_BLOCKS = 8
MAX_STACKS = 3
MAX_HEIGHT = 8
SLOT_SIZE = MAX_BLOCKS + 1
SIDE_SIZE = MAX_STACKS * MAX_HEIGHT * SLOT_SIZE
INPUT_DIM = SIDE_SIZE * 2
HIDDEN = [64, 32]

MODEL_PATH = "models/heuristic.pt"
ONNX_PATH = "models/blocksworld.onnx"


class HeuristicNet(nn.Module):
    def __init__(self, input_dim: int):
        super().__init__()
        layers: list[nn.Module] = []
        prev = input_dim
        for h in HIDDEN:
            layers += [nn.Linear(prev, h), nn.ReLU()]
            prev = h
        layers.append(nn.Linear(prev, 1))
        self.net = nn.Sequential(*layers)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x).squeeze(-1)


def main():
    os.makedirs("models", exist_ok=True)

    model = HeuristicNet(INPUT_DIM)
    model.load_state_dict(torch.load(MODEL_PATH, map_location="cpu", weights_only=True))
    model.eval()

    dummy = torch.zeros(1, INPUT_DIM)

    torch.onnx.export(
        model,
        dummy,
        ONNX_PATH,
        input_names=["state"],
        output_names=["h_value"],
        dynamic_axes={"state": {0: "batch_size"}, "h_value": {0: "batch_size"}},
        opset_version=17,
    )

    print(f"ONNX model exported to {ONNX_PATH}")

    # Quick verification
    import onnxruntime as ort
    sess = ort.InferenceSession(ONNX_PATH)
    out = sess.run(None, {"state": dummy.numpy()})
    print(f"Verification inference output: {out[0]}")


if __name__ == "__main__":
    main()
