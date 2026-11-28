import styled from 'styled-components';
import { colors, fonts, gradients } from '../../styles/theme';

const THUMB = '14px';
const TRACK = '4px';

export const ValueBubble = styled.span`
  position: absolute;
  bottom: calc(100% + 4px);
  transform: translateX(-50%) translateY(4px);
  min-width: 28px;
  padding: 2px 6px;
  border-radius: 6px;
  background-color: ${colors.raised};
  color: ${colors.text};
  font-family: ${fonts.body};
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
  text-align: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
  opacity: 0;
  pointer-events: none;
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
`;

export const VolumeWrapper = styled.div`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  padding-right: 4px;

  &:hover ${ValueBubble}, &:focus-within ${ValueBubble} {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
`;

export const SliderBox = styled.div`
  position: relative;
  display: flex;
  align-items: center;
`;

/** Range input with a gradient-filled part (`--fill` is the volume in %). */
export const VolumeSlider = styled.input`
  width: 104px;
  height: 22px;
  margin: 0;
  background: transparent;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;

  &:focus-visible {
    outline: none;
  }

  /* Chrome, Edge, Safari */
  &::-webkit-slider-runnable-track {
    height: ${TRACK};
    border-radius: 999px;
    background:
      ${gradients.primary} 0 0 / var(--fill, 50%) 100% no-repeat,
      ${colors.border};
  }

  &::-webkit-slider-thumb {
    width: ${THUMB};
    height: ${THUMB};
    margin-top: calc((${TRACK} - ${THUMB}) / 2);
    border: none;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 0 0 0 rgba(108, 99, 255, 0.35);
    transition:
      box-shadow 0.15s ease,
      transform 0.15s ease;
    -webkit-appearance: none;
  }

  &:hover::-webkit-slider-thumb,
  &:focus-visible::-webkit-slider-thumb {
    box-shadow: 0 0 0 5px rgba(108, 99, 255, 0.35);
  }

  &:active::-webkit-slider-thumb {
    transform: scale(1.15);
  }

  /* Firefox */
  &::-moz-range-track {
    height: ${TRACK};
    border-radius: 999px;
    background: ${colors.border};
  }

  &::-moz-range-progress {
    height: ${TRACK};
    border-radius: 999px;
    background: ${gradients.primary};
  }

  &::-moz-range-thumb {
    width: ${THUMB};
    height: ${THUMB};
    border: none;
    border-radius: 50%;
    background: #fff;
    transition: box-shadow 0.15s ease;
  }

  &:hover::-moz-range-thumb,
  &:focus-visible::-moz-range-thumb {
    box-shadow: 0 0 0 5px rgba(108, 99, 255, 0.35);
  }
`;
