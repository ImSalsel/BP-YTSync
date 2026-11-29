import React from 'react';
import AddIcon from '@mui/icons-material/Add';
import CreateRoomModal from '../../components/createRoomModal/CreateRoomModal';
import DecryptedText from '../../components/decryptedText/DecryptedText';
import LoginModal from '../../components/loginModal/LoginModal';
import LoginPanel from '../../components/loginPanel/LoginPanel';
import Logo from '../../components/logo/Logo';
import Particles from '../../components/particles/Particles';
import PixelTransition from '../../components/pixelTransition/PixelTransition';
import RoomTile from '../../components/roomTile/RoomTile';
import UserBadge from '../../components/userBadge/UserBadge';
import { AddRoomTile, HomeContainer, HomeHeader, RoomTitle, RoomsContainer, StatusMessage, Tagline } from './styled';
import { colors } from '../../styles/theme';
import useHome from './useHome';

/** The card takes the logo's rounded-square shape (rx 15 of 64), so the pixel effect matches it. */
const heroLogoStyle: React.CSSProperties = {
  width: 'min(200px, 50vw)',
  borderRadius: '23.4%',
  boxShadow: '0 18px 60px rgba(124, 92, 246, 0.4)',
};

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
        firstContent={<Logo size="100%" animated title="SalselDJ logo" />}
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
        style={heroLogoStyle}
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
