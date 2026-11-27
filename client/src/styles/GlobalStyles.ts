import { createGlobalStyle } from 'styled-components';
import '@fontsource/orbitron';
import { colors, fonts } from './theme';

const GlobalStyles = createGlobalStyle`
  *, *::before, *::after {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    padding: 0;
    font-family: ${fonts.display};
    background-color: ${colors.background};
    color: ${colors.text};
  }

  button, input {
    font: inherit;
  }

  :focus-visible {
    outline: 2px solid ${colors.accentBright};
    outline-offset: 2px;
  }
`;

export default GlobalStyles;
