import { PrismaSessionRepository, type SessionRepository } from '../data/session-repository';
import { PrismaUserRepository, type UserRepository } from '../data/user-repository';
import { hashSessionToken, type SessionUser } from '../domain/session';

export interface CurrentUserDependencies {
  sessions: SessionRepository;
  users: UserRepository;
  now?: Date;
}

const defaultDependencies: CurrentUserDependencies = {
  sessions: new PrismaSessionRepository(),
  users: new PrismaUserRepository(),
};

export async function getCurrentUser(
  token: string | null | undefined,
  dependencies: CurrentUserDependencies = defaultDependencies,
): Promise<SessionUser | null> {
  if (!token) return null;

  const session = await dependencies.sessions.findActiveByHash(
    hashSessionToken(token),
    dependencies.now,
  );
  if (!session) return null;

  const user = await dependencies.users.findById(session.userId);
  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isSuperadmin: user.isSuperadmin,
    sedeId: user.sedeId,
  };
}

export function authRedirectFor(
  pathname: string,
  authenticated: boolean,
  installed: boolean,
): string | null {
  if (!installed) return pathname === '/login' ? '/setup' : null;
  if (pathname.startsWith('/admin') && !authenticated) return '/login';
  if (pathname === '/login' && authenticated) return '/admin/panel';
  return null;
}
