import { describe, expect, it, vi } from 'vitest';
import {
  activeInvitation,
  makeInvitationRepository,
  pastor,
  sedeAdmin,
  superadmin,
  viewer,
} from '../../__tests__/fixtures';
import type { InvitationRepository } from '../../data/invitation-repository';
import type { Invitation } from '../../domain/invitation';
import { DELETE_INVITATION_ERROR, deleteInvitation } from '../delete-invitation';

describe('deleteInvitation', () => {
  it('el ADMIN de la sede elimina una invitación de su ámbito sin tocar al usuario ya creado', async () => {
    const accepted = activeInvitation({
      id: 'inv-aceptada',
      status: 'accepted',
      acceptedAt: new Date('2026-12-18T13:00:00.000Z'),
    });
    const { store, repository } = makeInvitationRepository([accepted]);
    const remove = vi.spyOn(repository, 'delete');

    const result = await deleteInvitation(sedeAdmin, accepted.id, { invitations: repository });

    expect(result).toMatchObject({ status: 'ok', invitation: { id: 'inv-aceptada' } });
    expect(remove).toHaveBeenCalledWith('inv-aceptada', 'sede-1');
    expect(store).toHaveLength(0);
  });

  it('el superadmin puede eliminar invitaciones en cualquier sede', async () => {
    const { store, repository } = makeInvitationRepository([
      activeInvitation({ id: 'inv-sede-2', sedeId: 'sede-2' }),
    ]);

    await expect(
      deleteInvitation(superadmin, 'inv-sede-2', { invitations: repository }),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(store).toHaveLength(0);
  });

  it('rechaza sin permiso a anónimos, viewers y pastores antes de leer la invitación', async () => {
    for (const user of [null, viewer, pastor]) {
      const { repository } = makeInvitationRepository([activeInvitation()]);
      const findById = vi.spyOn(repository, 'findById');
      const remove = vi.spyOn(repository, 'delete');

      const result = await deleteInvitation(user, 'inv-1', { invitations: repository });

      expect(result).toMatchObject({ status: 'forbidden' });
      expect(findById).not.toHaveBeenCalled();
      expect(remove).not.toHaveBeenCalled();
    }
  });

  it('un ADMIN no puede eliminar la invitación de otra sede aunque conozca su id', async () => {
    const { store, repository } = makeInvitationRepository([
      activeInvitation({ id: 'inv-ajena', sedeId: 'sede-2' }),
    ]);
    const remove = vi.spyOn(repository, 'delete');

    const result = await deleteInvitation(sedeAdmin, 'inv-ajena', { invitations: repository });

    expect(result).toMatchObject({ status: 'forbidden', error: /esa sede/ });
    expect(remove).not.toHaveBeenCalled();
    expect(store).toHaveLength(1);
  });

  it('devuelve notfound si la invitación no existe o desaparece antes de borrar', async () => {
    const { repository } = makeInvitationRepository([]);
    await expect(
      deleteInvitation(superadmin, 'no-existe', { invitations: repository }),
    ).resolves.toMatchObject({ status: 'notfound' });

    const { repository: missing } = makeInvitationRepository([activeInvitation()]);
    missing.delete = async () => false;
    await expect(
      deleteInvitation(superadmin, 'inv-1', { invitations: missing }),
    ).resolves.toMatchObject({ status: 'notfound' });
  });

  it('un fallo de lectura devuelve error genérico sin filtrar secretos', async () => {
    const failing: InvitationRepository = {
      ...makeInvitationRepository().repository,
      findById: async () => {
        throw new Error('SMTP_PASS=secreto-super-seguro');
      },
    };

    const result = await deleteInvitation(superadmin, 'inv-1', { invitations: failing });

    expect(result).toEqual({ status: 'invalid', error: DELETE_INVITATION_ERROR });
    expect(result.status === 'invalid' && result.error).not.toMatch(/SMTP_PASS|secreto/i);
  });

  it('un fallo del borrado devuelve error genérico y conserva la invitación', async () => {
    const { store, repository } = makeInvitationRepository([activeInvitation()]);
    repository.delete = async () => {
      throw new Error('DATABASE_URL=postgres://user:clave@host/db');
    };

    const result = await deleteInvitation(superadmin, 'inv-1', { invitations: repository });

    expect(result).toEqual({ status: 'invalid', error: DELETE_INVITATION_ERROR });
    expect(result.status === 'invalid' && result.error).not.toMatch(/DATABASE_URL|clave/i);
    expect(store).toHaveLength(1);
  });

  it('usa el id y la sede de la invitación persistida al borrar', async () => {
    const invitation: Invitation = activeInvitation({ id: 'inv-persistida', sedeId: 'sede-1' });
    const { repository } = makeInvitationRepository([invitation]);
    const remove = vi.spyOn(repository, 'delete');

    await deleteInvitation(sedeAdmin, 'inv-persistida', { invitations: repository });

    expect(remove).toHaveBeenCalledWith('inv-persistida', 'sede-1');
  });
});
