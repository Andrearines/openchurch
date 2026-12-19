import { describe, expect, it } from 'vitest';
import {
  makeInvitationRepository,
  makeUserRepository,
  NOW,
  pastor,
  sedeAdmin,
  viewer,
} from '../../__tests__/fixtures';
import { ForbiddenError } from '../../domain/authorize-invite';
import { inviteUser } from '../invite-user';

const input = {
  name: 'María Ruiz',
  email: 'maria@gracia.org',
  sedeId: 'sede-1',
  role: 'ADMIN',
  churchName: 'Iglesia Gracia',
};

function deps(sedeId = 'sede-1') {
  const { store, repository } = makeInvitationRepository();
  return {
    store,
    dependencies: {
      invitations: repository,
      users: makeUserRepository(),
      mailer: null,
      origin: 'http://localhost:8000',
      now: NOW,
    },
    input: { ...input, sedeId },
  };
}

describe('inviteUser por ámbito', () => {
  it('un ADMIN invita en su propia sede', async () => {
    const scenario = deps('sede-1');

    await expect(
      inviteUser(sedeAdmin, scenario.input, scenario.dependencies),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(scenario.store).toHaveLength(1);
  });

  it('un ADMIN no puede invitar hacia otra sede', async () => {
    const scenario = deps('sede-2');

    await expect(
      inviteUser(sedeAdmin, scenario.input, scenario.dependencies),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(scenario.store).toHaveLength(0);
  });

  it('PASTOR y VIEWER no pueden invitar ni en su sede', async () => {
    for (const user of [pastor, viewer]) {
      const scenario = deps('sede-1');
      await expect(
        inviteUser(user, scenario.input, scenario.dependencies),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(scenario.store).toHaveLength(0);
    }
  });
});
