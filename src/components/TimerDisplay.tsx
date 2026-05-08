type Props = {
  time?: string;
  countdown?: number;
  countdownActive?: boolean;
};

export function TimerDisplay({ time, countdown, countdownActive }: Props) {
  if (countdown !== undefined) {
    const urgent = countdownActive && countdown <= 10;
    return (
      <div
        className="badge"
        style={{
          color: urgent ? "#ef4444" : undefined,
          borderColor: urgent ? "rgba(239,68,68,0.4)" : undefined,
          transition: "color 0.3s, border-color 0.3s",
        }}
      >
        Turn: {countdown}s
      </div>
    );
  }
  return <div className="badge">Time: {time}</div>;
}
