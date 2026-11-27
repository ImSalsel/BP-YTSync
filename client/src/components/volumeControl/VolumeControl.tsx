import React from 'react';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeDownIcon from '@mui/icons-material/VolumeDown';
import { IconButton } from '../ui/styled';
import { VolumeControlWrapper, VolumeSlider } from './styled';
import type { VolumeControlProps } from './types';

/** Local volume – affects only this listener. */
const VolumeControl: React.FC<VolumeControlProps> = ({ volume, muted, onVolumeChange, onMutedChange }) => {
  const silent = muted || volume === 0;

  return (
    <VolumeControlWrapper>
      <IconButton
        type="button"
        onClick={() => onMutedChange(!muted)}
        aria-label={muted ? 'Unmute' : 'Mute'}
        title={muted ? 'Unmute' : 'Mute'}
      >
        {silent ? <VolumeOffIcon /> : volume < 50 ? <VolumeDownIcon /> : <VolumeUpIcon />}
      </IconButton>
      <VolumeSlider
        type="range"
        min={0}
        max={100}
        value={muted ? 0 : volume}
        aria-label="Volume"
        onChange={(event) => {
          onVolumeChange(Number(event.target.value));
          if (muted) onMutedChange(false);
        }}
      />
    </VolumeControlWrapper>
  );
};

export default VolumeControl;
