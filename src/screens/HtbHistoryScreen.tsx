import { useEffect, useState } from "react";
import type { HtbPuzzleWithMatches, Stacks } from "../core/types";
import { api } from "../api/client";

const BLOCK_COLORS: Record<string, string> = {
  A: "#f87171", B: "#fb923c", C: "#fbbf24", D: "#a3e635",
  E: "#34d399", F: "#22d3ee", G: "#818cf8", H: "#c084fc",
};

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function formatDate(ms: number): string {
  return new Date(ms).toLocaleString();
}

function StacksPreview({ stacks }: { stacks: Stacks }) {
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "flex-end" }}>
      {stacks.map((stack, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            flexDirection: "column-reverse",
            alignItems: "center",
            gap: 2,
            minWidth: 22,
            minHeight: 52,
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: 6,
            padding: "3px 2px",
          }}
        >
          {stack.map((block) => (
            <div
              key={block}
              style={{
                width: 18,
                height: 13,
                background: BLOCK_COLORS[block] ?? "#888",
                color: "#0b0f17",
                fontSize: 8,
                fontWeight: 800,
                textAlign: "center",
                lineHeight: "13px",
                borderRadius: 2,
              }}
            >
              {block}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

type Props = {
  onBack: () => void;
  onReplay: (puzzleId: string, initialStacks: Stacks, goalStacks: Stacks) => void;
};

export function HtbHistoryScreen({ onBack, onReplay }: Props) {
  const [puzzles, setPuzzles] = useState<HtbPuzzleWithMatches[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [deleteMode, setDeleteMode] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null); // puzzle id being deleted

  useEffect(() => {
    api
      .getHtbMatches()
      .then((data) => { setPuzzles(data); setLoading(false); })
      .catch(() => {
        setError("Failed to load history. Make sure the server is running.");
        setLoading(false);
      });
  }, []);

  function handleDeletePuzzle(id: string) {
    setDeleting(id);
    api
      .deleteHtbPuzzle(id)
      .then(() => {
        setPuzzles((prev) => prev?.filter((p) => p.id !== id) ?? null);
        if (expanded === id) setExpanded(null);
      })
      .catch(() => setError("Delete failed."))
      .finally(() => setDeleting(null));
  }

  function handleDeleteAll() {
    if (!confirm("Delete all match history? This cannot be undone.")) return;
    api
      .deleteAllHtbHistory()
      .then(() => {
        setPuzzles([]);
        setDeleteMode(false);
        setExpanded(null);
      })
      .catch(() => setError("Delete failed."));
  }

  const hasRecords = (puzzles?.length ?? 0) > 0;

  return (
    <div className="htbHistoryScreen">
      {/* Top bar */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8, flexWrap: "wrap" }}>
        <button className="btn" onClick={onBack}>← Back</button>
        <div style={{ flex: 1 }}>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Match History</h2>
          <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
            Human turn-based mode — all puzzle records
          </p>
        </div>
        {hasRecords && !deleteMode && (
          <button
            className="btn"
            style={{ borderColor: "rgba(251,113,133,0.4)", color: "var(--danger)" }}
            onClick={() => setDeleteMode(true)}
          >
            Delete mode
          </button>
        )}
        {deleteMode && (
          <>
            <button
              className="btn btnDanger"
              onClick={handleDeleteAll}
            >
              Delete all
            </button>
            <button className="btn" onClick={() => setDeleteMode(false)}>
              Cancel
            </button>
          </>
        )}
      </div>

      <div className="htbHistoryList">
      {loading && (
        <p style={{ color: "var(--muted)", textAlign: "center", marginTop: 40 }}>Loading…</p>
      )}

      {error && (
        <div className="setupError" style={{ marginTop: 8 }}>{error}</div>
      )}

      {!loading && !error && puzzles?.length === 0 && (
        <p style={{ color: "var(--muted)", textAlign: "center", marginTop: 40 }}>
          No matches yet — play a game first!
        </p>
      )}

      {puzzles?.map((puzzle, idx) => (
        <div
          key={puzzle.id}
          className="historyCard"
          style={deleteMode ? { borderColor: "rgba(251,113,133,0.3)" } : {}}
        >
          {/* Puzzle header row */}
          <div className="historyCardTop">
            <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", flex: 1 }}>
              <span style={{ fontSize: 12, color: "var(--muted)", flexShrink: 0 }}>
                #{(puzzles.length - idx).toString().padStart(2, "0")}
              </span>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div>
                  <div style={{ fontSize: 10, color: "var(--muted)", marginBottom: 3 }}>Initial</div>
                  <StacksPreview stacks={puzzle.initialStacks} />
                </div>
                <span style={{ color: "var(--accent)", fontSize: 16, padding: "0 4px" }}>→</span>
                <div>
                  <div style={{ fontSize: 10, color: "var(--muted)", marginBottom: 3 }}>Goal</div>
                  <StacksPreview stacks={puzzle.goalStacks} />
                </div>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {puzzle.bestMoves !== null ? (
                  <>
                    <span className="badge" style={{ color: "var(--accent)" }}>
                      Best: {puzzle.bestMoves} moves
                    </span>
                    <span className="badge" style={{ color: "var(--accent)" }}>
                      Best: {formatTime(puzzle.bestTime!)}
                    </span>
                    <span className="badge">
                      {puzzle.matches.length} {puzzle.matches.length === 1 ? "play" : "plays"}
                    </span>
                  </>
                ) : (
                  <span className="badge" style={{ color: "var(--muted)" }}>Not played yet</span>
                )}
              </div>
            </div>

            <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
              {!deleteMode && puzzle.matches.length > 0 && (
                <button
                  className="btn"
                  onClick={() => setExpanded(expanded === puzzle.id ? null : puzzle.id)}
                >
                  {expanded === puzzle.id ? "Hide" : "Runs"}
                </button>
              )}
              {!deleteMode && (
                <button
                  className="btn"
                  style={{ borderColor: "rgba(125,211,252,0.4)", color: "var(--accent)" }}
                  onClick={() => onReplay(puzzle.id, puzzle.initialStacks, puzzle.goalStacks)}
                >
                  Play
                </button>
              )}
              {deleteMode && (
                <button
                  className="btn btnDanger"
                  disabled={deleting === puzzle.id}
                  onClick={() => handleDeletePuzzle(puzzle.id)}
                >
                  {deleting === puzzle.id ? "…" : "Delete"}
                </button>
              )}
            </div>
          </div>

          {/* Expandable run list */}
          {!deleteMode && expanded === puzzle.id && puzzle.matches.length > 0 && (
            <div className="historyRunList">
              {puzzle.matches.map((match, i) => {
                const isBestMoves = match.moveCount === puzzle.bestMoves;
                const isBestTime =
                  puzzle.bestTime !== null &&
                  Math.abs(match.timeSeconds - puzzle.bestTime) < 0.01;
                return (
                  <div key={match.id} className="historyRunRow">
                    <span style={{ fontSize: 11, color: "var(--muted)", minWidth: 20 }}>
                      {i + 1}.
                    </span>
                    <span className="badge" style={isBestMoves ? { color: "var(--accent)" } : {}}>
                      {match.moveCount} moves{isBestMoves ? " ★" : ""}
                    </span>
                    <span className="badge" style={isBestTime ? { color: "var(--accent)" } : {}}>
                      {formatTime(match.timeSeconds)}{isBestTime ? " ★" : ""}
                    </span>
                    <span style={{ fontSize: 11, color: "var(--muted)" }}>
                      {formatDate(match.completedAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ))}
      </div>
    </div>
  );
}
