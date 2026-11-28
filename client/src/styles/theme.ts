export const colors = {
  /** Page background (room) – panels sit on it in a darker tone. */
  background: '#1b1a21',
  panel: '#121117',
  raised: '#25242d',
  raisedHover: '#302f3a',
  border: '#363542',
  /** Very subtle outline that separates panels from the page. */
  hairline: 'rgba(255, 255, 255, 0.06)',
  text: '#f5f5f7',
  muted: '#a3a2b0',
  accent: '#5146e0',
  accentBright: '#6c63ff',
  /** Tinted background for selected / accent elements. */
  accentSoft: 'rgba(108, 99, 255, 0.16)',
  success: '#2ecc71',
  danger: '#e5484d',
  woot: '#2ecc71',
  meh: '#ff5c5c',
  star: '#f5c518',
};

export const gradients = {
  /** Primary actions (join, create, continue). */
  primary: 'linear-gradient(135deg, #6c63ff 0%, #a855f7 100%)',
  primaryHover: 'linear-gradient(135deg, #7c74ff 0%, #b46cf9 100%)',
};

export const shadows = {
  panel: '0 10px 30px rgba(0, 0, 0, 0.35)',
  glow: '0 6px 20px rgba(108, 99, 255, 0.35)',
};

export const fonts = {
  /** Brand and headings only – Orbitron is hard to read in small sizes. */
  display: "'Orbitron', sans-serif",
  body: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
};

export const breakpoints = {
  narrow: '1000px',
};
