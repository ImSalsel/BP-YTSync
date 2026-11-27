export interface TimeBarProps {
  startedAt: number;
  durationMs: number;
  getServerNow: () => number;
}
