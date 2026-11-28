import React from 'react';
import DecryptedText from '../decryptedText/DecryptedText';
import { Equalizer, Hint, NoVideoContainer, Title } from './styled';

const BARS = 7;

/** Shown in place of the video while nobody is DJing. */
const NoVideo: React.FC = () => (
  <NoVideoContainer>
    <Equalizer aria-hidden="true">
      {Array.from({ length: BARS }, (_, index) => (
        <span key={index} style={{ animationDelay: `${-index * 0.17}s` }} />
      ))}
    </Equalizer>
    <Title>
      <DecryptedText speed={100} text="Nobody is DJing right now" animateOn="view" revealDirection="center" />
    </Title>
    <Hint>Join the DJ rotation – or open Playlists and play a single song.</Hint>
  </NoVideoContainer>
);

export default NoVideo;
