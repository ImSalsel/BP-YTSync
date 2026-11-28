// Same rules as server/src/youtube.ts – the server validates the link again.

const VIDEO_ID_PATTERN = /^[\w-]{11}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'youtube-nocookie.com', 'youtu.be']);

/** Extracts the video id from watch/shorts/embed/live/youtu.be links, or returns null. */
export const parseYouTubeVideoId = (input: string): string | null => {
  const trimmed = input.trim();
  if (!/(youtube(-nocookie)?\.com|youtu\.be)\//i.test(trimmed)) return null;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  if (!YOUTUBE_HOSTS.has(host)) return null;

  let id: string | null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1] ?? null;
  } else if (url.pathname === '/watch') {
    id = url.searchParams.get('v');
  } else {
    id = /^\/(?:embed|shorts|live|v)\/([^/?#]+)/.exec(url.pathname)?.[1] ?? null;
  }
  return id && VIDEO_ID_PATTERN.test(id) ? id : null;
};
