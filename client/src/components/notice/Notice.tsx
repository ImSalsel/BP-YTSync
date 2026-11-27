import React, { useEffect } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import { IconButton } from '../ui/styled';
import { NoticeContainer } from './styled';
import type { NoticeProps } from './types';

const AUTO_HIDE_MS = 6000;

/** Short-lived message (e.g. why a song could not be added). */
const Notice: React.FC<NoticeProps> = ({ notice, onDismiss }) => {
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(onDismiss, AUTO_HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [notice, onDismiss]);

  if (!notice) return null;

  return (
    <NoticeContainer $kind={notice.kind} role={notice.kind === 'error' ? 'alert' : 'status'} data-testid="notice">
      <span>{notice.text}</span>
      <IconButton type="button" onClick={onDismiss} aria-label="Dismiss">
        <CloseIcon fontSize="small" />
      </IconButton>
    </NoticeContainer>
  );
};

export default Notice;
