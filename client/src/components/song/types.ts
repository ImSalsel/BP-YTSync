import type { HTMLAttributes, ReactNode } from 'react';
import type { VideoInfo } from '../../api/types';

export interface SongProps extends HTMLAttributes<HTMLDivElement> {
  item: Pick<VideoInfo, 'title' | 'thumbnail' | 'durationMs'>;
  position?: number;
  /** Extra text after the duration (channel, who added it, …). */
  meta?: ReactNode;
  actions?: ReactNode;
  highlighted?: boolean;
}
