import { hashPassword } from '../data/password-hasher';
import type { SessionRepository } from '../data/session-repository';
import type { UserRecord, UserRepository } from '../data/user-repository';
import type { SessionWrite } from '../domain/session';

export const NOW = new Date('2026-12-18T12:00:00.000Z');
export const PASSWORD = 'clave-segura-123';

export async function makeSuperadmin(): Promise<UserRecord> {
  return {
    id: 'user-1',
    name: 'Luis Gómez',
    email: 'admin@gracia.org',
    passwordHash: await hashPassword(PASSWORD),
    role: 'SUPERADMIN',
    isSuperadmin: true,
    sedeId: null,
  };
}

export function makeRepositories(user: UserRecord) {
  const stored = new Map<string, SessionWrite>();

  const users: UserRepository = {
    findByEmail: async (email) => (email === user.email ? user : null),
    findById: async (id) => (id === user.id ? user : null),
  };

  const sessions: SessionRepository = {
    create: async (session) => {
      stored.set(session.tokenHash, { ...session });
    },
    findActiveByHash: async (tokenHash, now = NOW) => {
      const session = stored.get(tokenHash);
      if (!session || session.expiresAt.getTime() <= now.getTime()) return null;
      return { ...session };
    },
    deleteByHash: async (tokenHash) => {
      stored.delete(tokenHash);
    },
    purgeExpired: async (now = NOW) => {
      let count = 0;
      for (const [key, session] of stored) {
        if (session.expiresAt.getTime() <= now.getTime()) {
          stored.delete(key);
          count += 1;
        }
      }
      return count;
    },
  };

  return { users, sessions, stored };
}
