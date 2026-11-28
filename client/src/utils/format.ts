/** 213000 → "3:33", 3723000 → "1:02:03" */
export const formatDuration = (ms: number): string => {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
};

export const formatClock = (timestamp: number): string =>
  new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Stable colour for a user name (chat, avatars). */
export const colorFor = (seed: string): string => {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `hsl(${Math.abs(hash) % 360}, 65%, 65%)`;
};

/** Only plain https URLs may end up inside CSS `url("…")` (thumbnails from YouTube). */
export const safeImageUrl = (url: string | null | undefined): string | null =>
  url && /^https:\/\/[^"'()\\\s]+$/.test(url) ? url : null;
