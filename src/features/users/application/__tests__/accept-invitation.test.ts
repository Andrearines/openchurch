import { describe, expect, it, vi } from 'vitest';
import { verifyPassword } from '@/features/auth/data/password-hasher';
import { activeInvitation, makeInvitationRepository, NOW, PASSWORD, TOKEN } from '../../__tests__/fixtures';
import { INVITATION_UNAVAILABLE, acceptInvitation, checkInvitation } from '../accept-invitation';

describe('acceptInvitation', () => {
  it('acepta un token vigente y crea el usuario con contraseña scrypt en la sede y rol de la invitación', async () => {
    const { repository } = makeInvitationRepository([activeInvitation()]);
    const original = repository.acceptWithUser;
    const capture = vi.fn(async (input: Parameters<typeof original>[0]) => original(input));
    repository.acceptWithUser = capture;

    const result = await acceptInvitation(TOKEN, PASSWORD, PASSWORD, {
      invitations: repository,
      now: NOW,
    });

    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.user).toMatchObject({
      email: 'maria@gracia.org',
      name: 'María Ruiz',
      sedeId: 'sede-1',
      role: 'ADMIN',
      isSuperadmin: false,
    });
    const passwordHash = capture.mock.calls[0][0].user.passwordHash;
    expect(passwordHash).toMatch(/^scrypt:/);
    await expect(verifyPassword(PASSWORD, passwordHash)).resolves.toBe(true);
  });

  it('rechaza contraseña corta o distinta antes de tocar la invitación', async () => {
    const { store, repository } = makeInvitationRepository([activeInvitation()]);
    const deps = { invitations: repository, now: NOW };

    const short = await acceptInvitation(TOKEN, 'corta', 'corta', deps);
    expect(short).toMatchObject({ status: 'invalid', error: /8 caracteres/ });

    const mismatch = await acceptInvitation(TOKEN, PASSWORD, 'otra-clave-123', deps);
    expect(mismatch).toMatchObject({ status: 'invalid', error: /no coinciden/ });
    expect(store[0].status).toBe('pending');
  });

  it('rechaza token inexistente, expirado o ya aceptado', async () => {
    const depsExpired = {
      invitations: makeInvitationRepository([
        activeInvitation({ expiresAt: new Date(NOW.getTime() - 1) }),
      ]).repository,
      now: NOW,
    };
    const depsAccepted = {
      invitations: makeInvitationRepository([activeInvitation({ status: 'accepted' })]).repository,
      now: NOW,
    };
    const depsMissing = { invitations: makeInvitationRepository().repository, now: NOW };

    for (const deps of [depsExpired, depsAccepted, depsMissing]) {
      await expect(
        acceptInvitation(TOKEN, PASSWORD, PASSWORD, deps),
      ).resolves.toMatchObject({ status: 'unavailable', error: INVITATION_UNAVAILABLE });
    }
  });

  it('el doble envío solo crea el primer usuario', async () => {
    const { repository } = makeInvitationRepository([activeInvitation()]);
    const deps = { invitations: repository, now: NOW };

    const first = await acceptInvitation(TOKEN, PASSWORD, PASSWORD, deps);
    const second = await acceptInvitation(TOKEN, PASSWORD, PASSWORD, deps);

    expect(first.status).toBe('ok');
    expect(second).toMatchObject({ status: 'unavailable', error: INVITATION_UNAVAILABLE });
  });
});

describe('checkInvitation', () => {
  it('expone solo invitaciones vigentes para el formulario', async () => {
    await expect(
      checkInvitation(TOKEN, {
        invitations: makeInvitationRepository([activeInvitation()]).repository,
        now: NOW,
      }),
    ).resolves.toMatchObject({ status: 'available', invitation: { email: 'maria@gracia.org' } });

    await expect(
      checkInvitation('manipulado', { invitations: makeInvitationRepository().repository }),
    ).resolves.toEqual({ status: 'unavailable' });
  });
});
