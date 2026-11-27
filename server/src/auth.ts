import { randomUUID } from 'node:crypto';
import { SignJWT, createRemoteJWKSet, jwtVerify } from 'jose';
import { requireLabel } from './text.js';
import { AppError, type AuthProvider, type User } from './types.js';

const SESSION_ISSUER = 'ytsync';
const SESSION_TTL = '7d';
const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export interface AuthOptions {
  sessionSecret: string;
  googleClientId: string | null;
  guestLoginEnabled: boolean;
}

/**
 * The browser never sends a user id the server would trust blindly:
 *  - Google sign-in: the Google ID token is verified here (signature, issuer, audience),
 *  - guest sign-in: the server generates the id itself,
 * and in both cases the client receives a session token signed by this server.
 */
export class AuthService {
  private readonly secret: Uint8Array;
  private readonly googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

  constructor(private readonly options: AuthOptions) {
    this.secret = new TextEncoder().encode(options.sessionSecret);
  }

  async loginWithGoogle(credential: unknown): Promise<User> {
    if (!this.options.googleClientId) {
      throw new AppError('UNAVAILABLE', 'Google sign-in is not configured on the server.');
    }
    if (typeof credential !== 'string' || credential.length > 4096) {
      throw new AppError('INVALID', 'Missing Google credential.');
    }
    try {
      const { payload } = await jwtVerify(credential, this.googleKeys, {
        issuer: GOOGLE_ISSUERS,
        audience: this.options.googleClientId,
      });
      if (!payload.sub) throw new Error('missing sub');
      const name =
        (typeof payload.name === 'string' && payload.name.trim()) ||
        (typeof payload.email === 'string' && payload.email.split('@')[0]) ||
        'Google user';
      return {
        id: `google:${payload.sub}`,
        name: name.slice(0, 40),
        avatar: typeof payload.picture === 'string' ? payload.picture : null,
        provider: 'google',
      };
    } catch (error) {
      console.warn('[auth] Google token rejected:', error instanceof Error ? error.message : error);
      throw new AppError('UNAUTHORIZED', 'Google sign-in failed, please try again.');
    }
  }

  loginAsGuest(name: unknown): User {
    if (!this.options.guestLoginEnabled) {
      throw new AppError('UNAVAILABLE', 'Guest access is disabled on this server.');
    }
    return {
      id: `guest:${randomUUID()}`,
      name: requireLabel(name, 'Nickname', 2, 24),
      avatar: null,
      provider: 'guest',
    };
  }

  issueSession(user: User): Promise<string> {
    return new SignJWT({ name: user.name, avatar: user.avatar, provider: user.provider })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setIssuer(SESSION_ISSUER)
      .setIssuedAt()
      .setExpirationTime(SESSION_TTL)
      .sign(this.secret);
  }

  async verifySession(token: string): Promise<User> {
    const { payload } = await jwtVerify(token, this.secret, {
      issuer: SESSION_ISSUER,
      algorithms: ['HS256'],
    });
    const provider = payload.provider;
    if (!payload.sub || typeof payload.name !== 'string' || (provider !== 'google' && provider !== 'guest')) {
      throw new Error('Malformed session token');
    }
    return {
      id: payload.sub,
      name: payload.name,
      avatar: typeof payload.avatar === 'string' ? payload.avatar : null,
      provider: provider as AuthProvider,
    };
  }
}
