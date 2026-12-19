import type { SessionRepository } from '../data/session-repository';
import { hashSessionToken } from '../domain/session';

export async function signOut(
  token: string | undefined,
  sessions: SessionRepository,
): Promise<void> {
  if (!token) return;
  await sessions.deleteByHash(hashSessionToken(token));
}
