import { useState } from 'react';
import type { VideoInfo } from '../../api/types';
import { useRoomContext } from '../../context/RoomContext';

/**
 * "Play once": the song plays on the user's next DJ turn without being saved to a playlist.
 * Users outside the DJ rotation join it just for this song.
 */
export const usePlayOnce = () => {
  const { state, myTurn, pickSong, showNotice } = useRoomContext();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const inRotation = myTurn !== null;

  const playOnce = async (video: Pick<VideoInfo, 'videoId' | 'title'>) => {
    const nobodyPlays = !state?.playback;
    setPendingId(video.videoId);
    const ok = await pickSong(video.videoId);
    setPendingId(null);
    if (!ok) return;

    if (nobodyPlays) {
      showNotice(`Playing "${video.title}".`, 'info');
    } else if (inRotation) {
      showNotice(`"${video.title}" plays on your next turn.`, 'info');
    } else {
      showNotice(`You joined the DJ waitlist with "${video.title}" – you leave it after the song.`, 'info');
    }
  };

  /** Drops the picked song (without a playlist that also means leaving the waitlist). */
  const cancel = async () => {
    const leaves = myTurn !== null && !myTurn.stays;
    setPendingId(myTurn?.song?.videoId ?? null);
    const ok = await pickSong(null);
    setPendingId(null);
    if (ok) showNotice(leaves ? 'You left the DJ waitlist.' : 'Your playlist plays on your next turn again.', 'info');
  };

  /** What "Play once" does for this user right now. */
  let effect = 'Join the DJ waitlist with just this song (not saved)';
  if (myTurn?.stays) effect = 'Play it on your next turn instead of your playlist (not saved)';
  else if (myTurn) effect = 'Play this song instead of the one you picked (not saved)';

  return {
    playOnce,
    cancel,
    pendingId,
    pickedId: myTurn?.song?.videoId ?? null,
    /** After the picked song the user keeps DJing from their playlist. */
    staysInRotation: myTurn?.stays ?? false,
    effect,
  };
};
