/**
 * Base URL of the API / Socket.IO server.
 * Empty string = same origin (Vite dev proxy, or the client served by the server in production).
 * Set VITE_SERVER_URL when the client is hosted somewhere else.
 */
export const SERVER_URL = (import.meta.env.VITE_SERVER_URL ?? '').replace(/\/+$/, '');
