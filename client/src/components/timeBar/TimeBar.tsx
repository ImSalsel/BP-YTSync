import React, { useEffect, useState } from 'react';
import { formatDuration } from '../../utils/format';
import { ProgressFill, ProgressTrack, TimeBarContainer, TimeText } from './styled';
import type { TimeBarProps } from './types';

/** Progress of the current track, computed from the server clock (same for everybody). */
const TimeBar: React.FC<TimeBarProps> = ({ startedAt, durationMs, getServerNow }) => {
  const [now, setNow] = useState(getServerNow);

  useEffect(() => {
    setNow(getServerNow());
    const timer = window.setInterval(() => setNow(getServerNow()), 500);
    return () => window.clearInterval(timer);
  }, [getServerNow, startedAt]);

  const elapsed = Math.min(Math.max(now - startedAt, 0), durationMs);
  const progress = durationMs > 0 ? (elapsed / durationMs) * 100 : 0;

  return (
    <TimeBarContainer>
      <TimeText>{formatDuration(elapsed)}</TimeText>
      <ProgressTrack
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
      >
        <ProgressFill style={{ width: `${progress}%` }} />
      </ProgressTrack>
      <TimeText>{formatDuration(durationMs)}</TimeText>
    </TimeBarContainer>
  );
};

export default TimeBar;
