import React, { useState } from 'react';
import HeadphonesIcon from '@mui/icons-material/Headphones';
import type { Turn } from '../../api/types';
import { useAuth } from '../../context/AuthContext';
import { usePlaylists } from '../../context/PlaylistContext';
import { useRoomContext } from '../../context/RoomContext';
import Avatar from '../avatar/Avatar';
import { Button, Muted } from '../ui/styled';
import {
  ActionBox,
  ButtonRow,
  DjCard,
  DjInfo,
  EmptyText,
  LinkButton,
  Position,
  SectionTitle,
  WaitlistContainer,
  WaitlistRow,
  WaitlistRows,
} from './styled';

const Waitlist: React.FC = () => {
  const { state, user, canDj, isDjNow, waitlistPosition, myTurn, joinWaitlist, leaveWaitlist, pickSong } =
    useRoomContext();
  const { active, loaded, setDrawerOpen } = usePlaylists();
  const { serverConfig } = useAuth();
  const [busy, setBusy] = useState(false);

  if (!state) return null;
  const playback = state.playback;
  const usersById = new Map(state.users.map((member) => [member.id, member]));
  const dj = playback
    ? (usersById.get(playback.djId) ?? { id: playback.djId, name: playback.item.addedBy.name, avatar: null })
    : null;
  const playlistReady = active !== null && active.itemCount > 0;

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    await action();
    setBusy(false);
  };

  const openPlaylists = (
    <LinkButton type="button" onClick={() => setDrawerOpen(true)}>
      Open playlists
    </LinkButton>
  );

  /** What the user plays on their next turn. */
  const describeTurn = (turn: Turn) => {
    if (turn.song) {
      return (
        <Muted>
          Next: <strong>{turn.song.title}</strong> – picked just for this turn
          {turn.stays ? ', then your playlist continues.' : ', then you leave the rotation.'}
        </Muted>
      );
    }
    return active?.nextTitle ? (
      <Muted>
        Your next song: <strong>{active.nextTitle}</strong>
      </Muted>
    ) : null;
  };

  /** Only offered when there is a playlist to continue with. */
  const stayButton = (label: string) =>
    playlistReady && (
      <Button type="button" disabled={busy} onClick={() => void run(joinWaitlist)} data-testid="join-waitlist">
        {label}
      </Button>
    );

  let action: React.ReactNode;
  if (!canDj) {
    action = (
      <Muted>
        {serverConfig?.googleClientId
          ? 'Sign in with Google to create playlists and DJ. Guests can listen, vote and chat.'
          : 'DJing needs Google sign-in, which is not configured on this server.'}
      </Muted>
    );
  } else if (myTurn) {
    // In the rotation: waiting in line, or DJing with another turn coming.
    let leaveLabel = 'Leave the rotation';
    if (isDjNow) leaveLabel = myTurn.stays ? 'Leave after this song' : 'Cancel my next song';
    else if (!myTurn.stays) leaveLabel = 'Leave the waitlist';

    action = (
      <>
        <span>
          {isDjNow ? (
            'You are DJing right now.'
          ) : (
            <>
              You are <strong>#{waitlistPosition}</strong> in line.
            </>
          )}
        </span>
        {describeTurn(myTurn)}
        <ButtonRow>
          {!myTurn.stays && stayButton('Stay with my playlist')}
          {myTurn.stays && myTurn.song && (
            <Button
              type="button"
              $variant="ghost"
              disabled={busy}
              onClick={() => void run(() => pickSong(null))}
              data-testid="cancel-pick"
            >
              Play my playlist instead
            </Button>
          )}
          <Button
            type="button"
            $variant="ghost"
            disabled={busy}
            onClick={() => void run(leaveWaitlist)}
            data-testid="leave-waitlist"
          >
            {leaveLabel}
          </Button>
        </ButtonRow>
      </>
    );
  } else if (isDjNow) {
    action = (
      <>
        <span>This is your last song for now.</span>
        {playlistReady && <ButtonRow>{stayButton('Stay in the rotation')}</ButtonRow>}
      </>
    );
  } else {
    action = (
      <>
        <Button
          type="button"
          disabled={!playlistReady || busy}
          onClick={() => void run(joinWaitlist)}
          data-testid="join-waitlist"
        >
          <HeadphonesIcon fontSize="small" /> Join the DJ rotation
        </Button>
        {playlistReady ? (
          <Muted>
            Plays from &quot;{active.name}&quot;. {active.nextTitle && <>Next: {active.nextTitle}</>}
          </Muted>
        ) : (
          <Muted>{loaded ? 'Add some songs to your active playlist first.' : 'Loading your playlists…'}</Muted>
        )}
        <Muted>Or pick any song and play it just once. {openPlaylists}</Muted>
      </>
    );
  }

  let djNote: string | null = null;
  if (playback?.djNextSong) {
    djNote = `${playback.djStays ? 'Next turn' : 'One more song'}: ${playback.djNextSong.title}`;
  } else if (playback && !playback.djStays) {
    djNote = 'Last song, then leaves the rotation';
  }

  return (
    <WaitlistContainer data-testid="waitlist">
      <ActionBox>{action}</ActionBox>

      <SectionTitle>Now DJing</SectionTitle>
      {dj && playback ? (
        <DjCard data-testid="current-dj">
          <Avatar id={dj.id} name={dj.name} src={dj.avatar} size={40} />
          <DjInfo>
            <strong>
              {dj.name}
              {dj.id === user?.id && ' (you)'}
            </strong>
            <Muted title={playback.item.title}>{playback.item.title}</Muted>
            {djNote && <Muted title={djNote}>{djNote}</Muted>}
          </DjInfo>
        </DjCard>
      ) : (
        <EmptyText>Nobody is DJing. Join the rotation and start the music!</EmptyText>
      )}

      <SectionTitle>Waitlist ({state.waitlist.length})</SectionTitle>
      {state.waitlist.length === 0 ? (
        <EmptyText>No one is waiting for a turn.</EmptyText>
      ) : (
        <WaitlistRows>
          {state.waitlist.map((entry, index) => {
            const member = usersById.get(entry.userId);
            const name = member?.name ?? 'Unknown';
            const songNote = entry.song && `${entry.stays ? 'Picked' : 'One song'}: ${entry.song.title}`;
            return (
              <WaitlistRow key={entry.userId} $me={entry.userId === user?.id} data-testid="waitlist-entry">
                <Position>{index + 1}</Position>
                <Avatar id={entry.userId} name={name} src={member?.avatar ?? null} size={28} />
                <DjInfo>
                  <span>
                    {name}
                    {entry.userId === user?.id && ' (you)'}
                  </span>
                  {songNote && <Muted title={songNote}>{songNote}</Muted>}
                </DjInfo>
              </WaitlistRow>
            );
          })}
        </WaitlistRows>
      )}
    </WaitlistContainer>
  );
};

export default Waitlist;
