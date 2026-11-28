import React from 'react';
import { useNavigate } from 'react-router-dom';
import JoinCodeForm from '../../components/joinCodeForm/JoinCodeForm';
import Notice from '../../components/notice/Notice';
import NowPlaying from '../../components/nowPlaying/NowPlaying';
import PlaylistDrawer from '../../components/playlistDrawer/PlaylistDrawer';
import PlaylistToggle from '../../components/playlistDrawer/PlaylistToggle';
import SidePanel from '../../components/sidePanel/SidePanel';
import SyncedPlayer from '../../components/syncedPlayer/SyncedPlayer';
import TopBar from '../../components/topBar/TopBar';
import { Button, Card, CenteredScreen, Muted } from '../../components/ui/styled';
import { PlaylistProvider } from '../../context/PlaylistContext';
import { useRoomContext } from '../../context/RoomContext';
import { usePersistentState } from '../../hooks/usePersistentState';
import { BottomBar, MainColumn, RoomContainer, Stage } from './styled';
import { RoomProvider } from './useRoom';

const RoomContent: React.FC = () => {
  const { roomId, status, joinError, state, join, getServerNow, reportPlaybackError, notice, dismissNotice } =
    useRoomContext();
  const navigate = useNavigate();
  const [volume, setVolume] = usePersistentState('ytsync.volume', 50);
  const [muted, setMuted] = usePersistentState('ytsync.muted', false);

  if (status === 'notFound') {
    return (
      <CenteredScreen>
        <Card>
          <h1>Room not found</h1>
          <p>The room &quot;{roomId}&quot; does not exist or was closed after everybody left.</p>
          <Button type="button" onClick={() => navigate('/')}>
            Back to the lobby
          </Button>
        </Card>
      </CenteredScreen>
    );
  }

  if (status === 'needsCode') {
    return <JoinCodeForm roomId={roomId} error={joinError} onSubmit={(code) => void join(code)} />;
  }

  if (status === 'error' && !state) {
    return (
      <CenteredScreen>
        <Card>
          <h1>Cannot join the room</h1>
          <p>{joinError}</p>
          <Button type="button" onClick={() => void join()}>
            Try again
          </Button>
        </Card>
      </CenteredScreen>
    );
  }

  if (!state) {
    return (
      <CenteredScreen>
        <Muted>Joining the room…</Muted>
      </CenteredScreen>
    );
  }

  return (
    <RoomContainer data-testid="room-container">
      <TopBar />
      <MainColumn>
        <Stage>
          <SyncedPlayer
            playback={state.playback}
            volume={volume}
            muted={muted}
            getServerNow={getServerNow}
            onPlaybackError={reportPlaybackError}
          />
          <PlaylistDrawer />
        </Stage>
        <BottomBar>
          <PlaylistToggle />
          <NowPlaying volume={volume} muted={muted} onVolumeChange={setVolume} onMutedChange={setMuted} />
        </BottomBar>
      </MainColumn>
      <SidePanel />
      <Notice notice={notice} onDismiss={dismissNotice} />
    </RoomContainer>
  );
};

const Room: React.FC = () => (
  <RoomProvider>
    <PlaylistProvider>
      <RoomContent />
    </PlaylistProvider>
  </RoomProvider>
);

export default Room;
