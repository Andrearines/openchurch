import { beforeAll, describe, expect, it } from 'vitest';
import type { UserRecord } from '../../data/user-repository';
import { hashSessionToken } from '../../domain/session';
import { signIn } from '../sign-in';
import { signOut } from '../sign-out';
import { makeRepositories, makeSuperadmin, NOW, PASSWORD } from '../../__tests__/fixtures';

describe('signOut', () => {
  let user: UserRecord;

  beforeAll(async () => {
    user = await makeSuperadmin();
  });

  it('invalida la fila de la sesión por el hash del token', async () => {
    const { users, sessions, stored } = makeRepositories(user);
    const result = await signIn(
      { email: user.email, password: PASSWORD },
      { users, sessions, now: NOW },
    );
    if (result.status !== 'ok') throw new Error('El login de prueba debía funcionar');

    await signOut(result.token, sessions);

    expect(stored.size).toBe(0);
    expect(stored.has(hashSessionToken(result.token))).toBe(false);
  });

  it('no hace nada sin token', async () => {
    const { sessions, stored } = makeRepositories(user);
    sessions.create({
      tokenHash: hashSessionToken('otra'),
      userId: user.id,
      expiresAt: new Date(NOW.getTime() + 1000),
    });

    await signOut(undefined, sessions);

    expect(stored.size).toBe(1);
  });
});
