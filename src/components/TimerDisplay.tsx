type Props = { time: string };

export function TimerDisplay({ time }: Props) {
  return <div className="badge">Time: {time}</div>;
}
