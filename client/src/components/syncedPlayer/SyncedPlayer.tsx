import React, { useCallback, useEffect, useRef, useState } from 'react';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import type { Playback } from '../../api/types';
import { PlayerState, describePlayerError, loadYouTubeApi, type YTPlayer } from '../../utils/youtubeApi';
import NoVideo from '../noVideo/NoVideo';
import { ClickShield, Layer, PlayerFrame, PlayerHost, PlayerMessage, SoundButton } from './styled';
import type { SyncedPlayerProps } from './types';

/** Larger differences from the server position are corrected by seeking. */
const DRIFT_TOLERANCE_S = 1.5;
const SYNC_INTERVAL_MS = 2000;

/**
 * YouTube player that follows the server: it plays `playback.item` from position
 * `serverNow - playback.startedAt` and keeps correcting drift (buffering, ads,
 * background tabs, users clicking pause in the iframe, …).
 */
const SyncedPlayer: React.FC<SyncedPlayerProps> = ({ playback, volume, muted, getServerNow, onPlaybackError }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const playbackRef = useRef<Playback | null>(playback);
  const audioRef = useRef({ volume, muted });
  const onErrorRef = useRef(onPlaybackError);
  const stalledChecksRef = useRef(0);
  const autoplayMutedRef = useRef(false);
  const videoFailedRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [autoplayMuted, setAutoplayMuted] = useState(false);

  // Callbacks below read the latest props through refs.
  useEffect(() => {
    playbackRef.current = playback;
    audioRef.current = { volume, muted };
    onErrorRef.current = onPlaybackError;
  });

  const applyAudio = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    player.setVolume(audioRef.current.volume);
    if (audioRef.current.muted || autoplayMutedRef.current) {
      player.mute();
    } else {
      player.unMute();
    }
  }, []);

  /** Moves the local player to the position dictated by the server clock. */
  const syncToServer = useCallback(() => {
    const player = playerRef.current;
    const current = playbackRef.current;
    if (!player || !current || videoFailedRef.current) return;

    const expected = (getServerNow() - current.startedAt) / 1000;
    if (expected >= current.item.durationMs / 1000 - 1) return; // the server switches tracks in a moment

    const state = player.getPlayerState();
    if (state === PlayerState.PLAYING) {
      stalledChecksRef.current = 0;
      if (Math.abs(player.getCurrentTime() - expected) > DRIFT_TOLERANCE_S) {
        player.seekTo(expected, true);
      }
      return;
    }
    if (state === PlayerState.BUFFERING || state === PlayerState.ENDED) return;

    // Paused, cued or not started although it should be playing.
    stalledChecksRef.current += 1;
    if (stalledChecksRef.current >= 2 && !autoplayMutedRef.current) {
      // Browsers block autoplay with sound until the user interacts with the page,
      // muted autoplay is always allowed – start muted and offer a button.
      autoplayMutedRef.current = true;
      setAutoplayMuted(true);
      player.mute();
    }
    player.seekTo(Math.max(0, expected), true);
    player.playVideo();
  }, [getServerNow]);

  // Create the player once.
  useEffect(() => {
    let cancelled = false;
    let player: YTPlayer | null = null;
    const host = hostRef.current;

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !host) return;
        const target = document.createElement('div');
        host.appendChild(target);
        player = new YT.Player(target, {
          width: '100%',
          height: '100%',
          playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, playsinline: 1, rel: 0 },
          events: {
            onReady: () => {
              if (cancelled) return;
              playerRef.current = player;
              applyAudio();
              setReady(true);
            },
            onStateChange: ({ data }) => {
              if (data === PlayerState.PLAYING) syncToServer();
            },
            onError: ({ data }) => {
              const current = playbackRef.current;
              videoFailedRef.current = true;
              setVideoError(describePlayerError(data));
              if (current) onErrorRef.current(current.item.id);
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) setApiError('The YouTube player could not be loaded. Check your connection or ad blocker.');
      });

    return () => {
      cancelled = true;
      player?.destroy();
      playerRef.current = null;
      host?.replaceChildren();
      setReady(false);
    };
  }, [applyAudio, syncToServer]);

  // Load the track whenever the server switches to another queue item.
  const itemId = playback?.item.id ?? null;
  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) return;
    const current = playbackRef.current;
    stalledChecksRef.current = 0;
    videoFailedRef.current = false;
    setVideoError(null);

    if (!current) {
      player.stopVideo();
      return;
    }
    const startSeconds = Math.max(0, (getServerNow() - current.startedAt) / 1000);
    player.loadVideoById({ videoId: current.item.videoId, startSeconds });
  }, [ready, itemId, getServerNow]);

  // Keep correcting drift while something plays.
  useEffect(() => {
    if (!ready || !itemId) return;
    const timer = window.setInterval(syncToServer, SYNC_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [ready, itemId, syncToServer]);

  useEffect(() => {
    if (ready) applyAudio();
  }, [ready, volume, muted, applyAudio]);

  const enableSound = () => {
    autoplayMutedRef.current = false;
    stalledChecksRef.current = 0;
    setAutoplayMuted(false);
    applyAudio();
    playerRef.current?.playVideo();
    syncToServer();
  };

  return (
    <PlayerFrame data-testid="video-player">
      <PlayerHost ref={hostRef} />
      {/* The stream is shared: nobody can pause or seek it for themselves. */}
      <ClickShield />
      {!playback && (
        <Layer>
          <NoVideo />
        </Layer>
      )}
      {playback && videoError && (
        <Layer>
          <PlayerMessage>
            {videoError}
            <br />
            Waiting for the next track…
          </PlayerMessage>
        </Layer>
      )}
      {apiError && (
        <Layer>
          <PlayerMessage>{apiError}</PlayerMessage>
        </Layer>
      )}
      {playback && autoplayMuted && !videoError && (
        <SoundButton type="button" onClick={enableSound} data-testid="enable-sound">
          <VolumeUpIcon fontSize="small" /> Click to enable sound
        </SoundButton>
      )}
    </PlayerFrame>
  );
};

export default SyncedPlayer;
