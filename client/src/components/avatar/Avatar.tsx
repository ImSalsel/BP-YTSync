import React, { useState } from 'react';
import styled from 'styled-components';
import { colorFor } from '../../utils/format';

interface AvatarProps {
  id: string;
  name: string;
  src: string | null;
  size?: number;
}

const Circle = styled.span<{ $size: number; $color: string }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
  overflow: hidden;
  border-radius: 50%;
  background-color: ${({ $color }) => $color};
  color: #111;
  font-size: ${({ $size }) => Math.round($size * 0.45)}px;
  font-weight: bold;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

/** Profile picture, or the first letter of the name on a coloured circle. */
const Avatar: React.FC<AvatarProps> = ({ id, name, src, size = 32 }) => {
  const [failed, setFailed] = useState(false);
  return (
    <Circle $size={size} $color={colorFor(id)} aria-hidden="true">
      {src && !failed ? (
        <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        ([...name][0] ?? '?').toUpperCase()
      )}
    </Circle>
  );
};

export default Avatar;
