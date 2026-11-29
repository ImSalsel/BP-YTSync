export interface LogoProps {
  /** Width and height; a number is in pixels. */
  size?: number | string;
  /** Bounces the equalizer bars (off when the user prefers reduced motion). */
  animated?: boolean;
  /** Accessible name. Without it the logo is decorative and hidden from screen readers. */
  title?: string;
}
