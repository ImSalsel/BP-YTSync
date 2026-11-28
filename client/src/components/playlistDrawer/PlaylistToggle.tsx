import React from 'react';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import QueueMusicIcon from '@mui/icons-material/QueueMusic';
import { useAuth } from '../../context/AuthContext';
import { usePlaylists } from '../../context/PlaylistContext';
import { ToggleButton, ToggleText } from './styled';

/** Opens and closes the playlist drawer; shows the playlist the DJ rotation plays from. */
const PlaylistToggle: React.FC = () => {
  const { enabled, loaded, active, drawerOpen, setDrawerOpen } = usePlaylists();
  const { serverConfig } = useAuth();

  let detail: string;
  if (!enabled) {
    detail = serverConfig?.googleClientId ? 'Sign in with Google to use them' : 'Need Google sign-in';
  } else if (!loaded) {
    detail = 'Loading…';
  } else if (active) {
    detail = `★ ${active.name} · ${active.itemCount} ${active.itemCount === 1 ? 'song' : 'songs'}`;
  } else {
    detail = 'Search and add songs';
  }

  return (
    <ToggleButton
      type="button"
      $open={drawerOpen}
      disabled={!enabled}
      onClick={() => setDrawerOpen(!drawerOpen)}
      aria-expanded={drawerOpen}
      title={enabled ? (drawerOpen ? 'Close playlists' : 'Open playlists and search') : detail}
      data-testid="playlist-toggle"
    >
      <QueueMusicIcon />
      <ToggleText>
        <strong>Playlists</strong>
        <span>{detail}</span>
      </ToggleText>
      {enabled && (drawerOpen ? <ExpandMoreIcon /> : <ExpandLessIcon />)}
    </ToggleButton>
  );
};

export default PlaylistToggle;
