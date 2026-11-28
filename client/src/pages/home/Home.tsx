import React from 'react';
import AddIcon from '@mui/icons-material/Add';
import homeIcon from '../../assets/homeIcon.svg';
import CreateRoomModal from '../../components/createRoomModal/CreateRoomModal';
import DecryptedText from '../../components/decryptedText/DecryptedText';
import LoginModal from '../../components/loginModal/LoginModal';
import LoginPanel from '../../components/loginPanel/LoginPanel';
import Particles from '../../components/particles/Particles';
import PixelTransition from '../../components/pixelTransition/PixelTransition';
import RoomTile from '../../components/roomTile/RoomTile';
import UserBadge from '../../components/userBadge/UserBadge';
import { AddRoomTile, HomeContainer, HomeHeader, RoomTitle, RoomsContainer, StatusMessage, Tagline } from './styled';
import { colors } from '../../styles/theme';
import useHome from './useHome';

const Home: React.FC = () => {
  const {
    rooms,
    connected,
    isCreateOpen,
    isLoginOpen,
    particlesProps,
    handleRoomClick,
    handleCreateRoom,
    openCreate,
    closeCreate,
    openLogin,
    closeLogin,
    onLoginSuccess,
  } = useHome();

  return (
    <HomeContainer>
      <Particles {...particlesProps} />
      <HomeHeader>
        <UserBadge onSignIn={openLogin} />
      </HomeHeader>
      <PixelTransition
        firstContent={
          <img src={homeIcon} alt="SalselDJ logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        }
        secondContent={
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'grid',
              placeItems: 'center',
              backgroundColor: colors.panel,
            }}
          >
            <p style={{ fontWeight: 900, fontSize: '3rem', color: '#ffffff' }}>uWu</p>
          </div>
        }
        gridSize={12}
        pixelColor={colors.panel}
        animationStepDuration={0.4}
      />
      <RoomTitle>
        <DecryptedText text="SalselDJ" animateOn="view" revealDirection="center" />
      </RoomTitle>
      <Tagline>Create a room, invite friends and listen to YouTube together – in sync.</Tagline>
      {!connected && <StatusMessage role="status">Connecting to the server…</StatusMessage>}
      <RoomsContainer>
        {rooms.map((room) => (
          <RoomTile key={room.id} room={room} onClick={() => handleRoomClick(room)} />
        ))}
        <AddRoomTile type="button" onClick={openCreate} data-testid="add-room-tile">
          <span>
            <AddIcon />
          </span>
          Create a room
        </AddRoomTile>
      </RoomsContainer>
      <CreateRoomModal isOpen={isCreateOpen} onClose={closeCreate} onCreateRoom={handleCreateRoom} />
      <LoginModal isOpen={isLoginOpen} onClose={closeLogin}>
        <LoginPanel onSuccess={onLoginSuccess} />
      </LoginModal>
    </HomeContainer>
  );
};

export default Home;
