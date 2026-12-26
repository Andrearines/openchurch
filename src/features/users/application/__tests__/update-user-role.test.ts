import { describe, expect, it } from 'vitest';
import { pastor, sedeAdmin, superadmin } from '../../__tests__/fixtures';
import type { ManagedUser, UserManagementRepository } from '../../data/user-management-repository';
import { updateUserRole } from '../update-user-role';

function managed(overrides: Partial<ManagedUser> = {}): ManagedUser {
  return {
    id: 'u-1',
    name: 'Ana Pérez',
    email: 'ana@gracia.org',
    role: 'PASTOR',
    isSuperadmin: false,
    sedeId: 'sede-1',
    sedeName: 'Templo Principal',
    ...overrides,
  };
}

function fakeRepository(rows: ManagedUser[]) {
  const repo: UserManagementRepository = {
    listForScope: async (scope) => rows.filter((row) => scope === null || row.sedeId === scope),
    findById: async (id) => rows.find((row) => row.id === id) ?? null,
    updateRole: async (id, role) => {
      const row = rows.find((item) => item.id === id);
      if (!row || row.isSuperadmin) throw new Error('No se puede modificar el superadministrador.');
      row.role = role;
    },
    deleteEligible: async (id) => {
      const index = rows.findIndex((item) => item.id === id);
      if (index < 0) return 'notfound';
      if (rows[index].isSuperadmin) return 'protected';
      rows.splice(index, 1);
      return 'deleted';
    },
  };
  return { rows, repo };
}

describe('updateUserRole', () => {
  it('el superadmin cambia roles de cualquier sede', async () => {
    const { rows, repo } = fakeRepository([managed()]);

    await expect(
      updateUserRole(superadmin, 'u-1', 'VIEWER', { users: repo }),
    ).resolves.toEqual({ status: 'ok' });
    expect(rows[0].role).toBe('VIEWER');
  });

  it('nadie puede crear otro superadmin ni modificar el existente', async () => {
    const { rows, repo } = fakeRepository([
      managed({ id: 'u-2', isSuperadmin: true, role: 'SUPERADMIN', sedeId: null, sedeName: null }),
    ]);

    await expect(
      updateUserRole(superadmin, 'u-1', 'SUPERADMIN', { users: repo }),
    ).resolves.toMatchObject({ status: 'invalid', error: /Rol no válido/ });
    await expect(
      updateUserRole(superadmin, 'u-2', 'ADMIN', { users: repo }),
    ).resolves.toMatchObject({ status: 'invalid', error: /superadministrador/i });
    expect(rows[0].role).toBe('SUPERADMIN');
  });

  it('un no-superadmin recibe forbidden aunque sea ADMIN de sede', async () => {
    const { rows, repo } = fakeRepository([managed()]);
    for (const user of [sedeAdmin, pastor, null]) {
      await expect(
        updateUserRole(user, 'u-1', 'VIEWER', { users: repo }),
      ).resolves.toMatchObject({ status: 'forbidden' });
    }
    expect(rows[0].role).toBe('PASTOR');
  });

  it('un usuario inexistente se rechaza sin escribir', async () => {
    const { repo } = fakeRepository([]);
    await expect(
      updateUserRole(superadmin, 'no-existe', 'ADMIN', { users: repo }),
    ).resolves.toMatchObject({ status: 'invalid', error: /no encontrado/i });
  });
});
