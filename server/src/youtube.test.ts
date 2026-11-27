import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AppError } from './types.js';
import { TtlCache, YouTubeDataApi, parseIsoDuration, parseYouTubeVideoId, unplayableReason } from './youtube.js';

describe('parseYouTubeVideoId', () => {
  const id = 'dQw4w9WgXcQ';

  it('understands the common link formats', () => {
    for (const link of [
      `https://www.youtube.com/watch?v=${id}`,
      `https://youtube.com/watch?feature=share&v=${id}&t=42`,
      `youtube.com/watch?v=${id}`,
      `https://m.youtube.com/watch?v=${id}`,
      `https://music.youtube.com/watch?v=${id}&list=RD`,
      `https://youtu.be/${id}?si=abc`,
      `https://www.youtube.com/shorts/${id}`,
      `https://www.youtube.com/embed/${id}`,
      `https://www.youtube.com/live/${id}`,
      `https://www.youtube-nocookie.com/embed/${id}`,
    ]) {
      assert.equal(parseYouTubeVideoId(link), id, link);
    }
  });

  it('ignores search phrases and foreign links', () => {
    assert.equal(parseYouTubeVideoId('daft punk around the world'), null);
    assert.equal(parseYouTubeVideoId('Despacito12'), null);
    assert.equal(parseYouTubeVideoId(`https://evil.example/youtube.com/watch?v=${id}`), null);
    assert.equal(parseYouTubeVideoId('https://www.youtube.com/watch?v=short'), null);
    assert.equal(parseYouTubeVideoId('https://www.youtube.com/@channel'), null);
  });
});

describe('parseIsoDuration', () => {
  it('converts ISO 8601 durations to milliseconds', () => {
    assert.equal(parseIsoDuration('PT3M33S'), 213_000);
    assert.equal(parseIsoDuration('PT1H'), 3_600_000);
    assert.equal(parseIsoDuration('PT1H2M3S'), 3_723_000);
    assert.equal(parseIsoDuration('P1DT1S'), 86_401_000);
    assert.equal(parseIsoDuration('PT45S'), 45_000);
  });

  it('returns 0 for live streams and garbage', () => {
    assert.equal(parseIsoDuration('P0D'), 0);
    assert.equal(parseIsoDuration(''), 0);
    assert.equal(parseIsoDuration('3:33'), 0);
  });
});

describe('unplayableReason', () => {
  const base = {
    id: 'aaaaaaaaaaa',
    snippet: { liveBroadcastContent: 'none' },
    contentDetails: { duration: 'PT3M' },
    status: { embeddable: true, privacyStatus: 'public' },
  };

  it('accepts a normal video', () => {
    assert.equal(unplayableReason(base), null);
  });

  it('rejects videos that cannot be embedded', () => {
    assert.match(unplayableReason({ ...base, status: { embeddable: false } }) ?? '', /not allow/);
    assert.match(unplayableReason({ ...base, snippet: { liveBroadcastContent: 'live' } }) ?? '', /Live/);
    assert.match(
      unplayableReason({ ...base, contentDetails: { duration: 'PT3M', contentRating: { ytRating: 'ytAgeRestricted' } } }) ?? '',
      /Age-restricted/
    );
    assert.match(unplayableReason({ ...base, contentDetails: { duration: 'P0D' } }) ?? '', /duration/);
  });
});

describe('TtlCache', () => {
  it('expires entries and evicts the oldest ones', () => {
    let now = 0;
    const cache = new TtlCache<number>(2, 100, () => now);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    assert.equal(cache.get('a'), undefined);
    assert.equal(cache.get('c'), 3);
    now = 100;
    assert.equal(cache.get('c'), undefined);
  });
});

describe('YouTubeDataApi', () => {
  const apiVideo = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    snippet: { title: `Title ${id}`, channelTitle: 'Channel', liveBroadcastContent: 'none', thumbnails: {} },
    contentDetails: { duration: 'PT4M' },
    status: { embeddable: true, privacyStatus: 'public' },
    ...extra,
  });

  const fakeFetch = (calls: string[]) =>
    (async (input: string | URL | Request) => {
      const url = new URL(String(input));
      calls.push(url.pathname.split('/').pop() ?? '');
      if (url.pathname.endsWith('/search')) {
        return Response.json({
          items: [{ id: { videoId: 'aaaaaaaaaaa' } }, { id: { videoId: 'bbbbbbbbbbb' } }, { id: { channelId: 'x' } }],
        });
      }
      const ids = (url.searchParams.get('id') ?? '').split(',');
      return Response.json({
        items: ids.map((id) => (id === 'bbbbbbbbbbb' ? apiVideo(id, { status: { embeddable: false } }) : apiVideo(id))),
      });
    }) as typeof fetch;

  it('returns only playable search results and caches them', async () => {
    const calls: string[] = [];
    const api = new YouTubeDataApi('key', fakeFetch(calls));

    const results = await api.search('some song');
    assert.deepEqual(
      results.map((video) => [video.videoId, video.durationMs]),
      [['aaaaaaaaaaa', 240_000]]
    );
    assert.equal(results[0].thumbnail, 'https://i.ytimg.com/vi/aaaaaaaaaaa/mqdefault.jpg');

    await api.search('  Some Song ');
    await api.getVideo('aaaaaaaaaaa');
    assert.deepEqual(calls, ['search', 'videos']); // everything else came from the cache
  });

  it('explains why a linked video cannot be added', async () => {
    const api = new YouTubeDataApi('key', fakeFetch([]));
    await assert.rejects(api.search('https://youtu.be/bbbbbbbbbbb'), (error: unknown) => {
      return error instanceof AppError && error.code === 'INVALID';
    });
  });

  it('reports a missing API key instead of crashing', async () => {
    const api = new YouTubeDataApi(null);
    await assert.rejects(api.search('anything'), (error: unknown) => {
      return error instanceof AppError && error.code === 'UNAVAILABLE';
    });
  });
});
