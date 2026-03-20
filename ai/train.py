"""
train.py
--------
Trains a PyTorch MLP to predict h(state, goal) = moves remaining to goal.

Usage:
    python train.py

Requires: data/training.csv  (produced by generate_data.py)
Output:   models/heuristic.pt
"""

import csv
import os
import random

import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset

# ── config ─────────────────────────────────────────────────────────────────────
DATA_PATH = "data/training.csv"
MODEL_PATH = "models/heuristic.pt"
HIDDEN = [64, 32]
EPOCHS = 200
BATCH_SIZE = 256
LR = 1e-3
VAL_SPLIT = 0.1
SEED = 42

random.seed(SEED)
np.random.seed(SEED)
torch.manual_seed(SEED)


# ── model ──────────────────────────────────────────────────────────────────────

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


# ── data loading ───────────────────────────────────────────────────────────────

def load_data(path: str):
    print(f"Loading data from {path}...")
    rows = []
    with open(path, newline="") as f:
        reader = csv.reader(f)
        next(reader)   # skip header
        for row in reader:
            rows.append([float(v) for v in row])

    data = np.array(rows, dtype=np.float32)
    X = data[:, :-1]
    y = data[:, -1]
    print(f"  {len(X)} samples, {X.shape[1]} features")
    return X, y


# ── training ───────────────────────────────────────────────────────────────────

def main():
    os.makedirs("models", exist_ok=True)

    X, y = load_data(DATA_PATH)

    # Train/val split
    n = len(X)
    idx = np.random.permutation(n)
    val_n = int(n * VAL_SPLIT)
    val_idx, train_idx = idx[:val_n], idx[val_n:]

    X_train = torch.from_numpy(X[train_idx])
    y_train = torch.from_numpy(y[train_idx])
    X_val = torch.from_numpy(X[val_idx])
    y_val = torch.from_numpy(y[val_idx])

    train_ds = TensorDataset(X_train, y_train)
    val_ds = TensorDataset(X_val, y_val)
    train_dl = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True)
    val_dl = DataLoader(val_ds, batch_size=BATCH_SIZE)

    model = HeuristicNet(X.shape[1])
    optim = torch.optim.Adam(model.parameters(), lr=LR)
    criterion = nn.MSELoss()

    best_val = float("inf")

    for epoch in range(1, EPOCHS + 1):
        model.train()
        train_loss = 0.0
        for xb, yb in train_dl:
            optim.zero_grad()
            pred = model(xb)
            loss = criterion(pred, yb)
            loss.backward()
            optim.step()
            train_loss += loss.item() * len(xb)
        train_loss /= len(train_ds)

        model.eval()
        val_loss = 0.0
        with torch.no_grad():
            for xb, yb in val_dl:
                pred = model(xb)
                val_loss += criterion(pred, yb).item() * len(xb)
        val_loss /= len(val_ds)

        if epoch % 20 == 0 or epoch == 1:
            print(f"Epoch {epoch:3d}/{EPOCHS}  train={train_loss:.4f}  val={val_loss:.4f}")

        if val_loss < best_val:
            best_val = val_loss
            torch.save(model.state_dict(), MODEL_PATH)

    print(f"\nBest val MSE: {best_val:.4f}")
    print(f"Model saved to {MODEL_PATH}")


if __name__ == "__main__":
    main()
