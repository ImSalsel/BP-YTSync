import React from 'react';
import { useRoomContext } from '../../context/RoomContext';
import { formatDuration } from '../../utils/format';
import Song from '../song/Song';
import { EmptyState, QueueList, QueueSummary } from './styled';

const Queue: React.FC = () => {
  const { state, canRemove, removeItem } = useRoomContext();
  const queue = state?.queue ?? [];
  const totalMs = queue.reduce((sum, item) => sum + item.durationMs, 0);

  if (queue.length === 0) {
    return <EmptyState>The queue is empty. Add a song with the search bar.</EmptyState>;
  }

  return (
    <>
      <QueueSummary>
        {queue.length} {queue.length === 1 ? 'song' : 'songs'} · {formatDuration(totalMs)}
      </QueueSummary>
      <QueueList>
        {queue.map((item, index) => (
          <Song
            key={item.id}
            item={item}
            position={index + 1}
            canRemove={canRemove(item)}
            onRemove={() => void removeItem(item.id)}
          />
        ))}
      </QueueList>
    </>
  );
};

export default Queue;
