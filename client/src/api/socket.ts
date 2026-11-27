import type { Socket } from 'socket.io-client';
import type { AckResponse } from './types';

const ACK_TIMEOUT_MS = 10_000;

/** Emits an event and resolves with the server's acknowledgement (never rejects). */
export const emitWithAck = async <T extends object = object>(
  socket: Socket,
  event: string,
  payload?: object
): Promise<AckResponse<T>> => {
  try {
    const timed = socket.timeout(ACK_TIMEOUT_MS);
    return payload === undefined ? await timed.emitWithAck(event) : await timed.emitWithAck(event, payload);
  } catch {
    return { ok: false, error: 'The server did not respond. Check your connection.', code: 'TIMEOUT' };
  }
};
