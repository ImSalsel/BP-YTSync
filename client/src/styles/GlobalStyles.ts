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
    font-family: ${fonts.body};
    background-color: ${colors.background};
    color: ${colors.text};
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  /* Orbitron is the brand font: headings only. */
  h1, h2 {
    font-family: ${fonts.display};
    letter-spacing: 0.3px;
  }

  button, input, select, textarea {
    font: inherit;
  }

  :focus-visible {
    outline: 2px solid ${colors.accentBright};
    outline-offset: 2px;
  }

  ::selection {
    background-color: ${colors.accentBright};
    color: ${colors.text};
  }

  * {
    scrollbar-width: thin;
    scrollbar-color: ${colors.border} transparent;
  }

  ::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  ::-webkit-scrollbar-thumb {
    border: 2px solid transparent;
    border-radius: 999px;
    background-color: ${colors.border};
    background-clip: padding-box;
  }

  ::-webkit-scrollbar-track {
    background: transparent;
  }
`;

export default GlobalStyles;
