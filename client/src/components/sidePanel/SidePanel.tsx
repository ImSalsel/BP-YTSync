import React, { useEffect, useState } from 'react';
import ChatIcon from '@mui/icons-material/ChatBubbleOutline';
import HeadphonesIcon from '@mui/icons-material/Headphones';
import PeopleIcon from '@mui/icons-material/PeopleOutline';
import { useRoomContext } from '../../context/RoomContext';
import Chat from '../chat/Chat';
import UserList from '../userList/UserList';
import Waitlist from '../waitlist/Waitlist';
import { PanelBody, PanelContainer, ScrollArea, Tab, TabBar, UnreadBadge } from './styled';

type TabId = 'djs' | 'chat' | 'users';

const SidePanel: React.FC = () => {
  const { state, chat, getServerNow } = useRoomContext();
  const [tab, setTab] = useState<TabId>('djs');
  // Messages from before entering the room count as read.
  const [lastSeenAt, setLastSeenAt] = useState(getServerNow);

  const latestMessageAt = chat.length > 0 ? chat[chat.length - 1].sentAt : 0;
  useEffect(() => {
    if (tab === 'chat') setLastSeenAt((previous) => Math.max(previous, latestMessageAt));
  }, [tab, latestMessageAt]);

  const unread = tab === 'chat' ? 0 : chat.filter((message) => message.user && message.sentAt > lastSeenAt).length;
  const djCount = (state?.waitlist.length ?? 0) + (state?.playback ? 1 : 0);

  const tabs: { id: TabId; label: string; icon: React.ReactNode; extra?: React.ReactNode }[] = [
    { id: 'djs', label: `DJs (${djCount})`, icon: <HeadphonesIcon fontSize="small" /> },
    {
      id: 'chat',
      label: 'Chat',
      icon: <ChatIcon fontSize="small" />,
      extra: unread > 0 ? <UnreadBadge>{unread > 99 ? '99+' : unread}</UnreadBadge> : null,
    },
    { id: 'users', label: `${state?.users.length ?? 0}`, icon: <PeopleIcon fontSize="small" /> },
  ];

  return (
    <PanelContainer data-testid="side-panel">
      <TabBar role="tablist">
        {tabs.map(({ id, label, icon, extra }) => (
          <Tab
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-label={id === 'users' ? `People (${label})` : undefined}
            title={id === 'users' ? 'People in the room' : undefined}
            $active={tab === id}
            onClick={() => setTab(id)}
            data-testid={`tab-${id}`}
          >
            {icon}
            {label}
            {extra}
          </Tab>
        ))}
      </TabBar>
      <PanelBody role="tabpanel">
        {tab === 'djs' && (
          <ScrollArea>
            <Waitlist />
          </ScrollArea>
        )}
        {tab === 'chat' && <Chat />}
        {tab === 'users' && (
          <ScrollArea>
            <UserList />
          </ScrollArea>
        )}
      </PanelBody>
    </PanelContainer>
  );
};

export default SidePanel;
