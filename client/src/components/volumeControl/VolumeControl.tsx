import React, { useEffect, useRef } from 'react';
import VolumeDownIcon from '@mui/icons-material/VolumeDown';
import VolumeMuteIcon from '@mui/icons-material/VolumeMute';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import { IconButton } from '../ui/styled';
import { SliderBox, ValueBubble, VolumeSlider, VolumeWrapper } from './styled';
import type { VolumeControlProps } from './types';

const WHEEL_STEP = 5;
/** Unmuting at volume 0 would still be silent. */
const UNMUTE_VOLUME = 30;
const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value)));

/** Local volume – affects only this listener. Drag, use the arrow keys or scroll the mouse wheel. */
const VolumeControl: React.FC<VolumeControlProps> = ({ volume, muted, onVolumeChange, onMutedChange }) => {
  const level = muted ? 0 : volume;
  const wrapperRef = useRef<HTMLDivElement>(null);

  const change = (value: number) => {
    onVolumeChange(value);
    if (muted && value > 0) onMutedChange(false);
  };
  const changeRef = useRef(change);
  changeRef.current = change;
  const levelRef = useRef(level);
  levelRef.current = level;

  // The wheel listener must not be passive, otherwise the page would scroll as well.
  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      changeRef.current(clamp(levelRef.current + (event.deltaY < 0 ? WHEEL_STEP : -WHEEL_STEP)));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  const toggleMute = () => {
    if (level > 0) {
      onMutedChange(true);
      return;
    }
    onMutedChange(false);
    if (volume === 0) onVolumeChange(UNMUTE_VOLUME);
  };

  let icon = <VolumeUpIcon />;
  if (muted) icon = <VolumeOffIcon />;
  else if (volume === 0) icon = <VolumeMuteIcon />;
  else if (volume < 50) icon = <VolumeDownIcon />;

  return (
    <VolumeWrapper ref={wrapperRef} data-testid="volume-control">
      <IconButton
        type="button"
        onClick={toggleMute}
        aria-label={level > 0 ? 'Mute' : 'Unmute'}
        title={level > 0 ? 'Mute' : 'Unmute'}
        data-testid="mute-button"
      >
        {icon}
      </IconButton>
      <SliderBox>
        <VolumeSlider
          type="range"
          min={0}
          max={100}
          step={1}
          value={level}
          style={{ '--fill': `${level}%` } as React.CSSProperties}
          onChange={(event) => change(Number(event.target.value))}
          aria-label="Volume"
          aria-valuetext={`${level} %`}
          title="Volume – drag or scroll"
          data-testid="volume-slider"
        />
        {/* The thumb is 14 px wide, so its centre moves from 7 px to (width − 7 px). */}
        <ValueBubble style={{ left: `calc(${level}% + ${7 - level * 0.14}px)` }} aria-hidden="true">
          {level}
        </ValueBubble>
      </SliderBox>
    </VolumeWrapper>
  );
};

export default VolumeControl;
