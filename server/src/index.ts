import 'dotenv/config';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();

if (!config.youtubeApiKey) {
  console.warn('[config] YOUTUBE_API_KEY is not set – searching and adding videos will not work.');
}
if (!config.googleClientId) {
  console.warn('[config] GOOGLE_CLIENT_ID is not set – Google sign-in is disabled.');
}
if (!config.googleClientId && !config.guestLoginEnabled) {
  console.warn('[config] No sign-in method is enabled – nobody will be able to join a room.');
}
if (config.sessionSecretGenerated) {
  console.warn('[config] SESSION_SECRET is not set – using a random one; users must sign in again after every restart.');
}

const { httpServer, close } = createApp(config);

httpServer.listen(config.port, () => {
  console.log(`YTSync server listening on http://localhost:${config.port}`);
});

const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down…`);
  void close().finally(() => process.exit(0));
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('[process] Unhandled promise rejection:', reason);
});
