import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import {
  pastor,
  sedeAdmin,
  superadmin,
  viewer,
} from '@/features/users/__tests__/fixtures';
import type { ManagedUser } from '../../data/user-management-repository';

interface FakeSession {
  token: string;
  userId: string;
}

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  userError: null as unknown,
  users: [] as ManagedUser[],
  sessions: [] as FakeSession[],
  counts: { post: 0, sermon: 0, event: 0, project: 0, checklist: 0, donation: 0 },
  calls: [] as string[],
  findError: null as Error | null,
  deleteError: null as Error | null,
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => {
    if (state.userError) throw state.userError;
    return state.user;
  }),
}));

vi.mock('@/lib/db/prisma-client', () => {
  const selectUser = (row: ManagedUser) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    isSuperadmin: row.isSuperadmin,
    sedeId: row.sedeId,
    sede: row.sedeName ? { name: row.sedeName } : null,
  });

  const tx = {
    user: {
      findUnique: async ({ where }: { where: { id?: string; email?: string } }) => {
        if (state.findError) throw state.findError;
        const row = state.users.find(
          (user) => (where.id !== undefined ? user.id === where.id : false),
        );
        return row ? selectUser(row) : null;
      },
      deleteMany: async ({ where }: { where: { id: string; isSuperadmin: boolean } }) => {
        state.calls.push('delete:user');
        if (state.deleteError) throw state.deleteError;
        const before = state.users.length;
        state.users = state.users.filter(
          (user) => !(user.id === where.id && user.isSuperadmin === where.isSuperadmin),
        );
        return { count: before - state.users.length };
      },
    },
    session: {
      deleteMany: async ({ where }: { where: { userId: string } }) => {
        state.calls.push('delete:sessions');
        const before = state.sessions.length;
        state.sessions = state.sessions.filter((session) => session.userId !== where.userId);
        return { count: before - state.sessions.length };
      },
    },
    post: { count: async () => state.counts.post },
    sermon: { count: async () => state.counts.sermon },
    event: { count: async () => state.counts.event },
    project: { count: async () => state.counts.project },
    projectChecklistItem: { count: async () => state.counts.checklist },
    donation: { count: async () => state.counts.donation },
  };

  return {
    prisma: {
      ...tx,
      user: { ...tx.user, findMany: async () => state.users.map(selectUser) },
      $transaction: async (callback: (client: typeof tx) => Promise<unknown>) => {
        const users = state.users.map((user) => ({ ...user }));
        const sessions = state.sessions.map((session) => ({ ...session }));
        try {
          return await callback(tx);
        } catch (error) {
          state.users = users;
          state.sessions = sessions;
          throw error;
        }
      },
    },
  };
});

import { deleteUserAction } from '../role-actions';

const INITIAL = { error: null, success: null };

function user(overrides: Partial<ManagedUser> = {}): ManagedUser {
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

function form(userId = 'u-1'): FormData {
  const data = new FormData();
  data.set('userId', userId);
  return data;
}

function redirectError(url: string): Error & { digest: string } {
  return Object.assign(new Error(`NEXT_REDIRECT ${url}`), {
    digest: `NEXT_REDIRECT;replace;${url};303;`,
  });
}

describe('deleteUserAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.user = superadmin;
    state.userError = null;
    state.users = [
      user(),
      user({ id: 'u-2', name: 'Carlos', email: 'carlos@gracia.org', sedeId: 'sede-2', sedeName: 'Capilla Norte' }),
      user({ id: 'u-super', name: 'Raíz', email: 'root@gracia.org', role: 'SUPERADMIN', isSuperadmin: true, sedeId: null, sedeName: null }),
    ];
    state.sessions = [
      { token: 's-1', userId: 'u-1' },
      { token: 's-2', userId: 'u-1' },
      { token: 's-3', userId: 'u-2' },
    ];
    state.counts = { post: 0, sermon: 0, event: 0, project: 0, checklist: 0, donation: 0 };
    state.calls = [];
    state.findError = null;
    state.deleteError = null;
  });

  it('el superadmin elimina un usuario elegible, revoca sus sesiones y revalida el layout admin', async () => {
    await expect(deleteUserAction(INITIAL, form('u-1'))).resolves.toEqual({
      error: null,
      success: 'Usuario eliminado.',
    });

    expect(state.users.map((row) => row.id)).toEqual(['u-2', 'u-super']);
    expect(state.sessions.map((session) => session.token)).toEqual(['s-3']);
    expect(state.calls).toEqual(['delete:user', 'delete:sessions']);
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
  });

  it('el superadmin puede eliminar usuarios de otra sede por el ámbito del objetivo', async () => {
    await expect(deleteUserAction(INITIAL, form('u-2'))).resolves.toMatchObject({
      error: null,
      success: 'Usuario eliminado.',
    });
    expect(state.users.map((row) => row.id)).toEqual(['u-1', 'u-super']);
    expect(state.sessions.map((session) => session.userId)).toEqual(['u-1', 'u-1']);
  });

  it('no permite eliminarse a sí mismo ni eliminar al superadmin y no revalida', async () => {
    const self = await deleteUserAction(INITIAL, form(superadmin.id));
    expect(self).toMatchObject({ error: /propia cuenta/, success: null });

    const root = await deleteUserAction(INITIAL, form('u-super'));
    expect(root).toMatchObject({ error: /superadministrador/i, success: null });

    await expect(deleteUserAction(INITIAL, form('u-super'))).resolves.toMatchObject({
      error: /superadministrador/i,
    });
    expect(state.users).toHaveLength(3);
    expect(state.sessions).toHaveLength(3);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each<[string, SessionUser | null]>([
    ['sin sesión', null],
    ['viewer', viewer],
    ['pastor', pastor],
    ['admin de sede', sedeAdmin],
  ])('rechaza a %s sin borrar, sin revocar sesiones ni revalidar', async (_name, actor) => {
    state.user = actor;

    const result = await deleteUserAction(INITIAL, form('u-1'));

    expect(result).toMatchObject({ error: /No tienes permiso/, success: null });
    expect(state.users).toHaveLength(3);
    expect(state.sessions).toHaveLength(3);
    expect(state.calls).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un usuario con historial devuelve conflicto, deja fila y sesiones y explica la alternativa VIEWER', async () => {
    state.counts.post = 1;

    const result = await deleteUserAction(INITIAL, form('u-1'));

    expect(result).toMatchObject({ error: expect.stringMatching(/VIEWER|Observador/), success: null });
    expect(result.error).toMatch(/no se puede eliminar/i);
    expect(state.users.map((row) => row.id)).toContain('u-1');
    expect(state.sessions.filter((session) => session.userId === 'u-1')).toHaveLength(2);
    expect(state.calls).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un usuario inexistente devuelve notfound sin revalidar', async () => {
    await expect(deleteUserAction(INITIAL, form('no-existe'))).resolves.toEqual({
      error: 'No se encontró el usuario.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo transaccional devuelve error genérico, no filtra secretos y restaura usuario y sesiones', async () => {
    state.deleteError = new Error('SQL RUSTFS_SECRET_ACCESS_KEY=secreto');

    const result = await deleteUserAction(INITIAL, form('u-1'));

    expect(result).toEqual({
      error: 'No se pudo eliminar el usuario. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/SQL|RUSTFS|secreto/i);
    expect(state.users.map((row) => row.id)).toContain('u-1');
    expect(state.sessions).toHaveLength(3);
    expect(state.calls).toEqual(['delete:user']);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo de sesión o de lectura devuelve error genérico sin revalidar', async () => {
    state.userError = new Error('DATABASE_URL=postgres://user:clave@host/db');
    await expect(deleteUserAction(INITIAL, form('u-1'))).resolves.toEqual({
      error: 'No se pudo eliminar el usuario. Inténtalo de nuevo.',
      success: null,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(state.users).toHaveLength(3);

    state.userError = null;
    state.findError = new Error('BD caída');
    const readError = await deleteUserAction(INITIAL, form('u-1'));
    expect(readError).toEqual({
      error: 'No se pudo eliminar el usuario. Inténtalo de nuevo.',
      success: null,
    });
    expect(readError.error).not.toMatch(/BD caída/);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('propaga NEXT_REDIRECT sin convertirlo en error ni revalidar', async () => {
    const redirectSignal = redirectError('/admin/panel');
    state.userError = redirectSignal;

    await expect(deleteUserAction(INITIAL, form('u-1'))).rejects.toBe(redirectSignal);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(state.users).toHaveLength(3);
  });
});
