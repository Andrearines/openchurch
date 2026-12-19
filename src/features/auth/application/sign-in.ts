import { verifyPassword } from '../data/password-hasher';
import type { SessionRepository } from '../data/session-repository';
import type { UserRecord, UserRepository } from '../data/user-repository';
import {
  generateSessionToken,
  hashSessionToken,
  normalizeEmail,
  sessionExpiry,
  type SessionUser,
} from '../domain/session';

const DUMMY_PASSWORD_HASH = `scrypt:${'0'.repeat(32)}:${'0'.repeat(128)}`;

export interface SignInInput {
  email: string;
  password: string;
}

export type SignInResult =
  | { status: 'ok'; token: string; expiresAt: Date; user: SessionUser }
  | { status: 'invalid' };

export interface SignInDependencies {
  users: UserRepository;
  sessions: SessionRepository;
  now?: Date;
}

export const INVALID_CREDENTIALS = 'Correo o contraseña incorrectos';

function toSessionUser(user: UserRecord): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isSuperadmin: user.isSuperadmin,
    sedeId: user.sedeId,
  };
}

export async function signIn(
  input: SignInInput,
  dependencies: SignInDependencies,
): Promise<SignInResult> {
  const email = normalizeEmail(input.email);
  const user = email ? await dependencies.users.findByEmail(email) : null;
  const valid = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

  if (!user || !valid) return { status: 'invalid' };

  const now = dependencies.now ?? new Date();
  const token = generateSessionToken();
  const expiresAt = sessionExpiry(now);

  await dependencies.sessions.purgeExpired(now);
  await dependencies.sessions.create({
    tokenHash: hashSessionToken(token),
    userId: user.id,
    expiresAt,
  });

  return { status: 'ok', token, expiresAt, user: toSessionUser(user) };
}
