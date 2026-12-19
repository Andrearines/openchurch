import { beforeAll, describe, expect, it } from 'vitest';
import type { UserRecord } from '../../data/user-repository';
import { hashSessionToken } from '../../domain/session';
import { authRedirectFor, getCurrentUser } from '../get-current-user';
import { signIn } from '../sign-in';
import { makeRepositories, makeSuperadmin, NOW, PASSWORD } from '../../__tests__/fixtures';

describe('getCurrentUser', () => {
  let user: UserRecord;

  beforeAll(async () => {
    user = await makeSuperadmin();
  });

  it('resuelve el usuario a partir de un token vigente', async () => {
    const { users, sessions } = makeRepositories(user);
    const result = await signIn(
      { email: user.email, password: PASSWORD },
      { users, sessions, now: NOW },
    );
    if (result.status !== 'ok') throw new Error('El login de prueba debía funcionar');

    const current = await getCurrentUser(result.token, { users, sessions, now: NOW });

    expect(current).toMatchObject({ id: user.id, email: user.email, isSuperadmin: true });
  });

  it('devuelve null si falta el token, está manipulado o su sesión expiró', async () => {
    const { users, sessions, stored } = makeRepositories(user);
    const result = await signIn(
      { email: user.email, password: PASSWORD },
      { users, sessions, now: NOW },
    );
    if (result.status !== 'ok') throw new Error('El login de prueba debía funcionar');

    await expect(getCurrentUser(null, { users, sessions })).resolves.toBeNull();
    await expect(getCurrentUser('token-manipulado', { users, sessions })).resolves.toBeNull();

    stored.set(hashSessionToken(result.token), {
      tokenHash: hashSessionToken(result.token),
      userId: user.id,
      expiresAt: new Date(NOW.getTime() - 1),
    });
    await expect(
      getCurrentUser(result.token, { users, sessions, now: NOW }),
    ).resolves.toBeNull();
  });

  it('no devuelve datos si el usuario de la sesión ya no existe', async () => {
    const { sessions, stored } = makeRepositories(user);
    const tokenHash = hashSessionToken('huérfana');
    stored.set(tokenHash, {
      tokenHash,
      userId: 'usuario-borrado',
      expiresAt: new Date(NOW.getTime() + 1000),
    });

    await expect(
      getCurrentUser('huérfana', { sessions, users: { findById: async () => null, findByEmail: async () => null }, now: NOW }),
    ).resolves.toBeNull();
  });
});

describe('authRedirectFor', () => {
  it('protege /admin, devuelve a /login y evita bucles en /login', () => {
    expect(authRedirectFor('/admin/panel', false, true)).toBe('/login');
    expect(authRedirectFor('/admin/sedes/templo', false, true)).toBe('/login');
    expect(authRedirectFor('/admin/panel', true, true)).toBeNull();
    expect(authRedirectFor('/login', true, true)).toBe('/admin/panel');
    expect(authRedirectFor('/login', false, true)).toBeNull();
  });

  it('no mete a /setup ni a /web en el guard de autenticación', () => {
    expect(authRedirectFor('/setup', false, true)).toBeNull();
    expect(authRedirectFor('/web/templo', false, true)).toBeNull();
    expect(authRedirectFor('/web', true, true)).toBeNull();
  });

  it('respeta el estado de instalación', () => {
    expect(authRedirectFor('/admin/panel', true, false)).toBeNull();
    expect(authRedirectFor('/login', false, false)).toBe('/setup');
  });
});
