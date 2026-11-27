import { AppError, type VideoInfo } from './types.js';

export interface VideoProvider {
  /** Search results, or the single linked video when `query` is a YouTube URL. */
  search(query: string): Promise<VideoInfo[]>;
  /** Validated metadata of a playable video; throws AppError otherwise. */
  getVideo(videoId: string): Promise<VideoInfo>;
}

export const VIDEO_ID_PATTERN = /^[\w-]{11}$/;

const YOUTUBE_HOSTS = new Set(['youtube.com', 'youtube-nocookie.com', 'youtu.be']);

/** Extracts the video id from watch/short/embed/live/youtu.be links. */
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

  let id: string | null = null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1] ?? null;
  } else if (url.pathname === '/watch') {
    id = url.searchParams.get('v');
  } else {
    id = /^\/(?:embed|shorts|live|v)\/([^/?#]+)/.exec(url.pathname)?.[1] ?? null;
  }
  return id && VIDEO_ID_PATTERN.test(id) ? id : null;
};

/** ISO 8601 duration ("PT1H2M3S", "P1DT5M") → milliseconds. Live streams ("P0D") give 0. */
export const parseIsoDuration = (iso: string): number => {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(iso);
  if (!match) return 0;
  const [, days, hours, minutes, seconds] = match;
  const totalSeconds =
    ((Number(days ?? 0) * 24 + Number(hours ?? 0)) * 60 + Number(minutes ?? 0)) * 60 + Number(seconds ?? 0);
  return Math.round(totalSeconds * 1000);
};

/** Small map-based cache with TTL and a size cap (oldest entries are evicted first). */
export class TtlCache<V> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();

  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now
  ) {}

  get(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}

// Subset of the YouTube Data API v3 `videos.list` resource we rely on.
interface ApiVideo {
  id: string;
  snippet?: {
    title?: string;
    channelTitle?: string;
    liveBroadcastContent?: string;
    thumbnails?: Record<string, { url?: string } | undefined>;
  };
  contentDetails?: { duration?: string; contentRating?: { ytRating?: string } };
  status?: { embeddable?: boolean; privacyStatus?: string; uploadStatus?: string };
}

/** Returns why a video cannot be played in an embedded player, or null if it can. */
export const unplayableReason = (video: ApiVideo): string | null => {
  if (video.status?.privacyStatus === 'private') return 'This video is private.';
  if (video.status?.embeddable === false) return 'The uploader does not allow this video to be played on other sites.';
  if (video.snippet?.liveBroadcastContent && video.snippet.liveBroadcastContent !== 'none') {
    return 'Live streams are not supported.';
  }
  if (video.contentDetails?.contentRating?.ytRating === 'ytAgeRestricted') {
    return 'Age-restricted videos cannot be played in embedded players.';
  }
  if (parseIsoDuration(video.contentDetails?.duration ?? '') <= 0) {
    return 'Videos without a duration cannot be played.';
  }
  return null;
};

const toVideoInfo = (video: ApiVideo): VideoInfo => {
  const thumbnails = video.snippet?.thumbnails ?? {};
  return {
    videoId: video.id,
    title: video.snippet?.title ?? 'Untitled video',
    channel: video.snippet?.channelTitle ?? '',
    thumbnail:
      thumbnails.medium?.url ?? thumbnails.default?.url ?? `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`,
    durationMs: parseIsoDuration(video.contentDetails?.duration ?? ''),
  };
};

const API_BASE = 'https://www.googleapis.com/youtube/v3';

/**
 * YouTube Data API v3 client.
 * Quota: search.list costs 100 units, videos.list 1 unit (default daily quota is 10 000),
 * therefore results are cached.
 */
export class YouTubeDataApi implements VideoProvider {
  private readonly videoCache = new TtlCache<VideoInfo>(2000, 6 * 60 * 60 * 1000);
  private readonly searchCache = new TtlCache<VideoInfo[]>(300, 15 * 60 * 1000);

  constructor(
    private readonly apiKey: string | null,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async search(query: string): Promise<VideoInfo[]> {
    const linkedId = parseYouTubeVideoId(query);
    if (linkedId) {
      return [await this.getVideo(linkedId)];
    }

    const cacheKey = query.trim().toLowerCase();
    const cached = this.searchCache.get(cacheKey);
    if (cached) return cached;

    const data = (await this.request('search', {
      part: 'snippet',
      type: 'video',
      videoEmbeddable: 'true',
      maxResults: '10',
      q: query.trim(),
    })) as { items?: { id?: { videoId?: string } }[] };

    const ids = (data.items ?? [])
      .map((item) => item.id?.videoId)
      .filter((id): id is string => typeof id === 'string' && VIDEO_ID_PATTERN.test(id));

    const videos = await this.fetchVideos(ids);
    const results = ids
      .map((id) => videos.get(id))
      .filter((video): video is ApiVideo => video !== undefined && unplayableReason(video) === null)
      .map(toVideoInfo);

    results.forEach((video) => this.videoCache.set(video.videoId, video));
    this.searchCache.set(cacheKey, results);
    return results;
  }

  async getVideo(videoId: string): Promise<VideoInfo> {
    if (!VIDEO_ID_PATTERN.test(videoId)) {
      throw new AppError('INVALID', 'Invalid YouTube video id.');
    }
    const cached = this.videoCache.get(videoId);
    if (cached) return cached;

    const video = (await this.fetchVideos([videoId])).get(videoId);
    if (!video) {
      throw new AppError('NOT_FOUND', 'Video not found – it may have been removed or made private.');
    }
    const reason = unplayableReason(video);
    if (reason) {
      throw new AppError('INVALID', reason);
    }
    const info = toVideoInfo(video);
    this.videoCache.set(videoId, info);
    return info;
  }

  private async fetchVideos(ids: string[]): Promise<Map<string, ApiVideo>> {
    if (ids.length === 0) return new Map();
    const data = (await this.request('videos', {
      part: 'snippet,contentDetails,status',
      id: ids.join(','),
      maxResults: String(ids.length),
    })) as { items?: ApiVideo[] };
    return new Map((data.items ?? []).map((video) => [video.id, video]));
  }

  private async request(endpoint: string, params: Record<string, string>): Promise<unknown> {
    if (!this.apiKey) {
      throw new AppError('UNAVAILABLE', 'YouTube search is not configured on the server (missing YOUTUBE_API_KEY).');
    }
    const url = new URL(`${API_BASE}/${endpoint}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    url.searchParams.set('key', this.apiKey);

    let response: Response;
    try {
      response = await this.fetchImpl(url, { signal: AbortSignal.timeout(8000) });
    } catch (error) {
      console.error(`[youtube] ${endpoint} request failed:`, error);
      throw new AppError('UNAVAILABLE', 'Could not reach YouTube, try again in a moment.');
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      console.error(`[youtube] ${endpoint} returned ${response.status}: ${body.slice(0, 500)}`);
      if (response.status === 403 && body.includes('quota')) {
        throw new AppError('UNAVAILABLE', 'The daily YouTube API quota is used up, try again tomorrow.');
      }
      throw new AppError('UNAVAILABLE', 'YouTube request failed, try again later.');
    }
    return response.json();
  }
}
