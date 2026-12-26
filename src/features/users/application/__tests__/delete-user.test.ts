import { describe, expect, it, vi } from 'vitest';
import { pastor, sedeAdmin, superadmin, viewer } from '../../__tests__/fixtures';
import type {
  DeleteUserOutcome,
  ManagedUser,
  UserManagementRepository,
} from '../../data/user-management-repository';
import { DELETE_USER_ERROR, deleteUser } from '../delete-user';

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

function makeRepository(
  rows: ManagedUser[] = [managed()],
  outcome: DeleteUserOutcome = 'deleted',
) {
  const store = [...rows];
  const findById = vi.fn(async (id: string) => store.find((row) => row.id === id) ?? null);
  const deleteEligible = vi.fn(async (id: string): Promise<DeleteUserOutcome> => {
    if (outcome !== 'deleted') return outcome;
    const index = store.findIndex((row) => row.id === id);
    if (index < 0) return 'notfound';
    store.splice(index, 1);
    return 'deleted';
  });
  const users: UserManagementRepository = {
    listForScope: async (scope) =>
      store.filter((row) => scope === null || row.sedeId === scope).map((row) => ({ ...row })),
    findById,
    updateRole: async () => undefined,
    deleteEligible,
  };
  return { store, users, findById, deleteEligible };
}

describe('deleteUser', () => {
  it('el superadmin elimina un usuario elegible y devuelve la fila retirada', async () => {
    const { store, users, deleteEligible } = makeRepository([
      managed({ id: 'u-1' }),
      managed({ id: 'u-2', name: 'Otra Persona' }),
    ]);

    await expect(deleteUser(superadmin, 'u-1', { users })).resolves.toMatchObject({
      status: 'ok',
      user: { id: 'u-1', email: 'ana@gracia.org' },
    });
    expect(deleteEligible).toHaveBeenCalledWith('u-1');
    expect(store.map((row) => row.id)).toEqual(['u-2']);
  });

  it('puede eliminar usuarios de cualquier sede y del ámbito global', async () => {
    const { users, store } = makeRepository([
      managed({ id: 'u-sede', sedeId: 'sede-2', sedeName: 'Capilla Norte' }),
      managed({ id: 'u-global', sedeId: null, sedeName: null }),
    ]);

    await expect(deleteUser(superadmin, 'u-sede', { users })).resolves.toMatchObject({
      status: 'ok',
    });
    await expect(deleteUser(superadmin, 'u-global', { users })).resolves.toMatchObject({
      status: 'ok',
    });
    expect(store).toHaveLength(0);
  });

  it('no permite eliminarse a sí mismo ni leer el objetivo', async () => {
    const { users, findById, deleteEligible } = makeRepository([
      managed({ id: superadmin.id, isSuperadmin: true, role: 'SUPERADMIN', sedeId: null, sedeName: null }),
    ]);

    const result = await deleteUser(superadmin, superadmin.id, { users });

    expect(result).toMatchObject({ status: 'conflict', error: /propia cuenta/ });
    expect(findById).not.toHaveBeenCalled();
    expect(deleteEligible).not.toHaveBeenCalled();
  });

  it('no elimina al superadministrador aunque otro superadmin lo intente', async () => {
    const { users, deleteEligible } = makeRepository([
      managed({ id: 'u-super', isSuperadmin: true, role: 'SUPERADMIN', sedeId: null, sedeName: null }),
    ]);

    const result = await deleteUser(superadmin, 'u-super', { users });

    expect(result).toMatchObject({ status: 'conflict', error: /superadministrador/i });
    expect(deleteEligible).not.toHaveBeenCalled();
  });

  it('rechaza sin permiso a anónimos, viewers, pastores y admin de sede antes de leer', async () => {
    for (const user of [null, viewer, pastor, sedeAdmin]) {
      const { users, findById, deleteEligible } = makeRepository();

      const result = await deleteUser(user, 'u-1', { users });

      expect(result).toMatchObject({ status: 'forbidden' });
      expect(findById).not.toHaveBeenCalled();
      expect(deleteEligible).not.toHaveBeenCalled();
    }
  });

  it('devuelve notfound si el usuario no existe y no borra nada', async () => {
    const { users, deleteEligible } = makeRepository([]);

    await expect(deleteUser(superadmin, 'no-existe', { users })).resolves.toMatchObject({
      status: 'notfound',
    });
    expect(deleteEligible).not.toHaveBeenCalled();
  });

  it('un usuario con historial devuelve conflicto, conserva la fila y explica la alternativa VIEWER', async () => {
    const { store, users, deleteEligible } = makeRepository([managed({ id: 'u-1' })], 'hasHistory');

    const result = await deleteUser(superadmin, 'u-1', { users });

    expect(result).toMatchObject({ status: 'conflict' });
    expect(result.status === 'conflict' && result.error).toMatch(/VIEWER|Observador/);
    expect(result.status === 'conflict' && result.error).toMatch(/no se puede eliminar/i);
    expect(store).toHaveLength(1);
    expect(deleteEligible).toHaveBeenCalledWith('u-1');
  });

  it('propaga el resultado protegido del repositorio como conflicto', async () => {
    const { users } = makeRepository([managed({ id: 'u-1' })], 'protected');

    await expect(deleteUser(superadmin, 'u-1', { users })).resolves.toMatchObject({
      status: 'conflict',
      error: /superadministrador/i,
    });
  });

  it('un fallo de lectura del repositorio devuelve error genérico sin filtrar secretos', async () => {
    const { users } = makeRepository();
    users.findById = async () => {
      throw new Error('DATABASE_URL=postgres://usuario:secreto@host/db');
    };

    const result = await deleteUser(superadmin, 'u-1', { users });

    expect(result).toEqual({ status: 'invalid', error: DELETE_USER_ERROR });
    expect(result.status === 'invalid' && result.error).not.toMatch(/DATABASE_URL|secreto/i);
  });

  it('un fallo del borrado transaccional devuelve error genérico y conserva la fila', async () => {
    const { store, users } = makeRepository();
    users.deleteEligible = async () => {
      throw new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');
    };

    const result = await deleteUser(superadmin, 'u-1', { users });

    expect(result).toEqual({ status: 'invalid', error: DELETE_USER_ERROR });
    expect(result.status === 'invalid' && result.error).not.toMatch(/RUSTFS|secreto/i);
    expect(store).toHaveLength(1);
  });
});
