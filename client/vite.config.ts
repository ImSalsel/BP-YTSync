import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The API server (see ../server). In development the client talks to it through
// this proxy, so both run on the same origin and no CORS setup is needed.
const API_TARGET = process.env.API_TARGET ?? 'http://localhost:4000';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': API_TARGET,
      '/socket.io': { target: API_TARGET, ws: true },
    },
  },
});
