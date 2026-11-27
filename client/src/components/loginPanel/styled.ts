import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const PanelContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: min(340px, 100%);

  h2 {
    margin: 0 0 4px;
    font-size: 1.2rem;
    text-align: center;
  }
`;

export const Divider = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.85rem;

  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background-color: ${colors.border};
  }
`;

export const GuestForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
`;
