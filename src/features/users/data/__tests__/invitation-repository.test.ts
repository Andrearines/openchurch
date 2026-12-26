import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, activeInvitation } from '../../__tests__/fixtures';

const db = vi.hoisted(() => ({
  create: vi.fn(),
  findFirst: vi.fn(),
  findUnique: vi.fn(),
  findMany: vi.fn(),
  updateMany: vi.fn(),
  deleteMany: vi.fn(),
  userCreate: vi.fn(),
}));

vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    invitation: {
      create: db.create,
      findFirst: db.findFirst,
      findUnique: db.findUnique,
      findMany: db.findMany,
      updateMany: db.updateMany,
      deleteMany: db.deleteMany,
    },
    user: { create: db.userCreate },
    $transaction: async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({
        invitation: { updateMany: db.updateMany },
        user: { create: db.userCreate },
      }),
  },
}));

import { PrismaInvitationRepository } from '../invitation-repository';

describe('PrismaInvitationRepository', () => {
  const repository = new PrismaInvitationRepository();
  const invitation = activeInvitation();

  beforeEach(() => {
    vi.resetAllMocks();
    db.create.mockResolvedValue(invitation);
    db.findFirst.mockResolvedValue(invitation);
    db.findUnique.mockResolvedValue(invitation);
    db.findMany.mockResolvedValue([invitation]);
    db.updateMany.mockResolvedValue({ count: 1 });
    db.deleteMany.mockResolvedValue({ count: 1 });
    db.userCreate.mockResolvedValue({
      id: 'user-nuevo',
      name: invitation.name,
      email: invitation.email,
      role: invitation.role,
      isSuperadmin: false,
      sedeId: invitation.sedeId,
    });
  });

  it('crea la invitación con el hash del token y estado pendiente', async () => {
    await repository.create({
      tokenHash: invitation.tokenHash,
      email: invitation.email,
      name: invitation.name,
      sedeId: invitation.sedeId,
      role: 'ADMIN',
      expiresAt: invitation.expiresAt,
    });

    expect(db.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tokenHash: invitation.tokenHash, role: 'ADMIN' }),
      }),
    );
  });

  it('busca duplicados pendientes vigentes y por hash de token', async () => {
    await repository.findPendingByEmail(invitation.email, NOW);
    expect(db.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          email: invitation.email,
          status: 'pending',
          expiresAt: { gt: NOW },
        },
      }),
    );

    await repository.findByTokenHash(invitation.tokenHash);
    expect(db.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: invitation.tokenHash },
      include: { sede: { select: { name: true } } },
    });
  });

  it('lista invitaciones filtradas por sede; el superadmin ve todas', async () => {
    await repository.list('sede-2');
    expect(db.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { sedeId: 'sede-2' },
        orderBy: { createdAt: 'desc' },
      }),
    );

    await repository.list(null);
    expect(db.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: undefined, orderBy: { createdAt: 'desc' } }),
    );
  });

  it('busca por id y busca por hash de token', async () => {
    await repository.findById(invitation.id);
    expect(db.findUnique).toHaveBeenCalledWith({
      where: { id: invitation.id },
      include: { sede: { select: { name: true } } },
    });

    await repository.findByTokenHash(invitation.tokenHash);
    expect(db.findUnique).toHaveBeenLastCalledWith({
      where: { tokenHash: invitation.tokenHash },
      include: { sede: { select: { name: true } } },
    });
  });

  it('elimina solo la invitación del ámbito indicado sin tocar usuarios', async () => {
    await expect(repository.delete('inv-1', 'sede-1')).resolves.toBe(true);
    expect(db.deleteMany).toHaveBeenCalledWith({
      where: { id: 'inv-1', sedeId: 'sede-1' },
    });
    expect(db.userCreate).not.toHaveBeenCalled();
    expect(db.updateMany).not.toHaveBeenCalled();

    db.deleteMany.mockResolvedValue({ count: 0 });
    await expect(repository.delete('inv-1', 'sede-2')).resolves.toBe(false);
    expect(db.deleteMany).toHaveBeenLastCalledWith({
      where: { id: 'inv-1', sedeId: 'sede-2' },
    });
  });

  it('acepta en una transacción: marca la invitación y crea el usuario', async () => {
    const result = await repository.acceptWithUser({
      invitationId: invitation.id,
      acceptedAt: NOW,
      user: {
        email: invitation.email,
        name: invitation.name,
        passwordHash: 'scrypt:salt:hash',
        role: 'ADMIN',
        sedeId: invitation.sedeId,
      },
    });

    expect(result).toMatchObject({ email: invitation.email, sedeId: invitation.sedeId });
    expect(db.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: invitation.id,
          status: 'pending',
          expiresAt: { gt: NOW },
        },
        data: { status: 'accepted', acceptedAt: NOW },
      }),
    );
    expect(db.userCreate).toHaveBeenCalledTimes(1);
  });

  it('no crea usuario si la invitación ya fue aceptada', async () => {
    db.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      repository.acceptWithUser({
        invitationId: invitation.id,
        acceptedAt: NOW,
        user: {
          email: invitation.email,
          name: invitation.name,
          passwordHash: 'scrypt:salt:hash',
          role: 'ADMIN',
          sedeId: invitation.sedeId,
        },
      }),
    ).resolves.toBeNull();
    expect(db.userCreate).not.toHaveBeenCalled();
  });
});
