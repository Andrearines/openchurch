import { describe, expect, it, vi } from 'vitest';
import type { UserRecord } from '@/features/auth/data/user-repository';
import { signIn } from '@/features/auth/application/sign-in';
import type { SessionRepository } from '@/features/auth/data/session-repository';
import {
  makeInvitationRepository,
  makeUserRepository,
  NOW,
  PASSWORD,
  superadmin,
} from '../../__tests__/fixtures';
import { acceptInvitation, checkInvitation } from '../accept-invitation';
import { inviteUser } from '../invite-user';

describe('ciclo de invitación conectado', () => {
  it('invita, acepta con contraseña scrypt y el nuevo usuario entra por /login', async () => {
    const { repository } = makeInvitationRepository();
    const originalAccept = repository.acceptWithUser;
    const capture = vi.fn(async (input: Parameters<typeof originalAccept>[0]) =>
      originalAccept(input),
    );
    repository.acceptWithUser = capture;

    const invited = await inviteUser(
      superadmin,
      {
        name: 'María Ruiz',
        email: 'maria@gracia.org',
        sedeId: 'sede-1',
        role: 'ADMIN',
        churchName: 'Iglesia Gracia',
      },
      {
        invitations: repository,
        users: makeUserRepository(),
        mailer: null,
        origin: 'http://localhost:8000',
        now: NOW,
      },
    );
    expect(invited.status).toBe('ok');
    if (invited.status !== 'ok') return;

    const token = invited.link.split('/').pop() ?? '';
    await expect(
      checkInvitation(token, { invitations: repository, now: NOW }),
    ).resolves.toMatchObject({ status: 'available' });

    const accepted = await acceptInvitation(token, PASSWORD, PASSWORD, {
      invitations: repository,
      now: NOW,
    });
    expect(accepted.status).toBe('ok');
    if (accepted.status !== 'ok') return;
    expect(accepted.user.sedeId).toBe('sede-1');

    const user: UserRecord = {
      ...accepted.user,
      passwordHash: capture.mock.calls[0][0].user.passwordHash,
    };
    const sessions: SessionRepository = {
      create: async () => undefined,
      findActiveByHash: async () => null,
      deleteByHash: async () => undefined,
      purgeExpired: async () => 0,
    };
    const signedIn = await signIn(
      { email: user.email, password: PASSWORD },
      {
        users: { findByEmail: async () => user, findById: async () => user },
        sessions,
        now: NOW,
      },
    );
    expect(signedIn.status).toBe('ok');
    if (signedIn.status === 'ok') {
      expect(signedIn.user).toMatchObject({ sedeId: 'sede-1', isSuperadmin: false });
    }

    await expect(
      acceptInvitation(token, PASSWORD, PASSWORD, { invitations: repository, now: NOW }),
    ).resolves.toMatchObject({ status: 'unavailable' });
  });
});
