import { beforeAll, describe, expect, it } from 'vitest';
import {
  hashSessionToken,
  SESSION_TTL_MS,
  type SessionUser,
} from '../../domain/session';
import type { UserRecord } from '../../data/user-repository';
import { INVALID_CREDENTIALS, signIn } from '../sign-in';
import { makeRepositories, makeSuperadmin, NOW, PASSWORD } from '../../__tests__/fixtures';

describe('signIn', () => {
  let user: UserRecord;

  beforeAll(async () => {
    user = await makeSuperadmin();
  });

  it('autentica al superadmin y crea una sesión con el hash del token y TTL de 30 días', async () => {
    const { users, sessions, stored } = makeRepositories(user);

    const result = await signIn(
      { email: user.email, password: PASSWORD },
      { users, sessions, now: NOW },
    );

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.user).toEqual({
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'SUPERADMIN',
      isSuperadmin: true,
      sedeId: null,
    } satisfies SessionUser);
    expect(result.expiresAt.getTime() - NOW.getTime()).toBe(SESSION_TTL_MS);
    expect(stored.size).toBe(1);
    expect(stored.has(hashSessionToken(result.token))).toBe(true);
    expect([...stored.values()][0].userId).toBe(user.id);
  });

  it('normaliza mayúsculas y espacios del correo', async () => {
    const { users, sessions } = makeRepositories(user);

    const result = await signIn(
      { email: `  ${user.email.toUpperCase()}  `, password: PASSWORD },
      { users, sessions, now: NOW },
    );

    expect(result.status).toBe('ok');
  });

  it('da el mismo error genérico para contraseña incorrecta y correo inexistente', async () => {
    const wrongPassword = makeRepositories(user);
    const unknownEmail = makeRepositories(user);

    const first = await signIn(
      { email: user.email, password: 'otra-clave' },
      { users: wrongPassword.users, sessions: wrongPassword.sessions, now: NOW },
    );
    const second = await signIn(
      { email: 'no-existe@gracia.org', password: PASSWORD },
      { users: unknownEmail.users, sessions: unknownEmail.sessions, now: NOW },
    );

    expect(first).toEqual({ status: 'invalid' });
    expect(second).toEqual({ status: 'invalid' });
    expect(wrongPassword.stored.size).toBe(0);
    expect(unknownEmail.stored.size).toBe(0);
    expect(INVALID_CREDENTIALS).toBe('Correo o contraseña incorrectos');
  });

  it('purga sesiones expiradas al iniciar sesión', async () => {
    const { users, sessions, stored } = makeRepositories(user);
    sessions.create({
      tokenHash: hashSessionToken('vieja'),
      userId: user.id,
      expiresAt: new Date(NOW.getTime() - 1000),
    });

    await signIn({ email: user.email, password: PASSWORD }, { users, sessions, now: NOW });

    expect(stored.has(hashSessionToken('vieja'))).toBe(false);
    expect(stored.size).toBe(1);
  });
});
