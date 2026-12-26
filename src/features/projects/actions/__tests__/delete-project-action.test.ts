import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { FakeFileStorageRepository } from '@/features/storage/data/fake-file-storage-repository';
import { sedeAdmin, superadmin, viewer } from '@/features/users/__tests__/fixtures';
import { makeItem, makeProject } from '../../__tests__/fixtures';
import type { Project, ProjectChecklistItem } from '../../domain/project';

const state = vi.hoisted(() => ({
  rows: [] as Project[],
  items: [] as ProjectChecklistItem[],
  calls: [] as string[],
  user: null as SessionUser | null,
  userError: null as unknown,
  scope: null as string | null,
  dbDeleteError: null as Error | null,
  storageError: null as Error | null,
  storage: null as FakeFileStorageRepository | null,
}));

function matches(row: Record<string, unknown>, where?: Record<string, unknown>): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function withItems(row: Project) {
  return {
    ...row,
    checklistItems: state.items.filter((item) => item.projectId === row.id),
  };
}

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
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => ({
    scope:
      state.scope === null
        ? { kind: 'global' }
        : { kind: 'sede', slug: 'sede-a', sedeId: state.scope, name: 'Sede A' },
    allowed: [],
    error: null,
  })),
}));
vi.mock('@/lib/db/prisma-client', () => ({
  prisma: {
    project: {
      findMany: vi.fn(async ({ where }: { where?: Record<string, unknown> }) =>
        state.rows
          .filter((row) => matches(row as unknown as Record<string, unknown>, where))
          .map(withItems),
      ),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        const found = state.rows.find((row) => row.id === where.id);
        return found ? withItems(found) : null;
      }),
      findFirst: vi.fn(async ({ where }: { where?: Record<string, unknown> }) => {
        const found = state.rows.find((row) =>
          matches(row as unknown as Record<string, unknown>, where),
        );
        return found ? withItems(found) : null;
      }),
      deleteMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
        if (state.dbDeleteError) throw state.dbDeleteError;
        const removed = state.rows.filter((row) =>
          matches(row as unknown as Record<string, unknown>, where),
        );
        if (removed.length === 0) return { count: 0 };
        const removedIds = new Set(removed.map((row) => row.id));
        state.rows.splice(
          0,
          state.rows.length,
          ...state.rows.filter((row) => !removedIds.has(row.id)),
        );
        state.items.splice(
          0,
          state.items.length,
          ...state.items.filter((item) => !removedIds.has(item.projectId)),
        );
        state.calls.push('db:delete');
        return { count: removed.length };
      }),
    },
    projectChecklistItem: {
      findMany: vi.fn(async ({ where }: { where: { projectId: string } }) =>
        state.items.filter((item) => item.projectId === where.projectId),
      ),
    },
  },
}));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {
    put = (key: string, body: Uint8Array, contentType: string) =>
      state.storage!.put(key, body, contentType);
    get = (key: string) => state.storage!.get(key);
    delete = async (key: string) => {
      state.calls.push(`storage:${key}`);
      if (state.storageError) throw state.storageError;
      await state.storage!.delete(key);
    };
  },
}));

import { PrismaChecklistItemRepository } from '../../data/checklist-item-repository';
import { PrismaProjectRepository } from '../../data/project-repository';
import { PrismaPublicProjectRepository } from '../../data/public-project-repository';
import { deleteProjectAction } from '../project-actions';

const INITIAL = { error: null, success: null };

function form(projectId = 'project-1'): FormData {
  const data = new FormData();
  data.set('projectId', projectId);
  return data;
}

function redirectErrorFor(url: string): Error & { digest: string } {
  return Object.assign(new Error(`NEXT_REDIRECT ${url}`), {
    digest: `NEXT_REDIRECT;replace;${url};303;`,
  });
}

describe('deleteProjectAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.rows = [];
    state.items = [];
    state.calls = [];
    state.user = sedeAdmin;
    state.userError = null;
    state.scope = 'sede-1';
    state.dbDeleteError = null;
    state.storageError = null;
    state.storage = new FakeFileStorageRepository();
  });

  it('borra el proyecto y su checklist en cascada, luego la portada, revalida y actualiza listado y público', async () => {
    state.rows = [
      makeProject({
        id: 'project-1',
        slug: 'proyecto-uno',
        title: 'Proyecto uno',
        coverKey: 'projects/cover.png',
        sedeId: 'sede-1',
      }),
      makeProject({ id: 'project-2', slug: 'proyecto-dos', title: 'Otra sede', sedeId: 'sede-2' }),
    ];
    state.items = [
      makeItem({ id: 'item-1', projectId: 'project-1', label: 'Tarea del proyecto' }),
      makeItem({ id: 'item-2', projectId: 'project-2', label: 'Tarea ajena' }),
    ];
    await state.storage!.put('projects/cover.png', new Uint8Array([1, 2]), 'image/png');
    const publicRepository = new PrismaPublicProjectRepository();
    expect(await publicRepository.list('sede-1')).toHaveLength(1);

    const result = await deleteProjectAction(INITIAL, form());

    expect(result).toEqual({ error: null, success: 'Proyecto eliminado.' });
    expect(state.calls).toEqual(['db:delete', 'storage:projects/cover.png']);
    expect(state.storage!.objects.has('projects/cover.png')).toBe(false);
    expect(state.rows.map((row) => row.id)).toEqual(['project-2']);
    expect(state.items.map((item) => item.id)).toEqual(['item-2']);
    expect(await new PrismaChecklistItemRepository().list('project-1')).toEqual([]);
    expect(revalidatePath).toHaveBeenCalledTimes(2);
    expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
    expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');

    const adminRepository = new PrismaProjectRepository();
    expect(await adminRepository.list('sede-1')).toEqual([]);
    expect(await adminRepository.list('sede-2')).toHaveLength(1);
    expect(await publicRepository.list('sede-1')).toEqual([]);
    expect(await publicRepository.findBySlug('proyecto-uno', 'sede-1')).toBeNull();
  });

  it('el superadmin elimina en Global y revalida los layouts', async () => {
    state.user = superadmin;
    state.scope = null;
    state.rows = [makeProject({ id: 'project-global', sedeId: null, coverKey: null })];

    await expect(deleteProjectAction(INITIAL, form('project-global'))).resolves.toEqual({
      error: null,
      success: 'Proyecto eliminado.',
    });
    expect(state.rows).toHaveLength(0);
    expect(state.calls).toEqual(['db:delete']);
    expect(revalidatePath).toHaveBeenCalledTimes(2);
  });

  it.each<[string, SessionUser | null, string | null]>([
    ['viewer', viewer, 'sede-1'],
    ['sin sesión', null, 'sede-1'],
    ['editor de sede en Global', sedeAdmin, null],
    ['editor de sede en ámbito ajeno', sedeAdmin, 'sede-2'],
  ])('rechaza a %s sin borrar ni revalidar', async (_name, user, scope) => {
    state.user = user;
    state.scope = scope;
    state.rows = [
      makeProject({ id: 'project-1', sedeId: 'sede-1', coverKey: 'projects/cover.png' }),
    ];
    await state.storage!.put('projects/cover.png', new Uint8Array([1]), 'image/png');

    const result = await deleteProjectAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No tienes permiso para eliminar proyectos en este ámbito.',
      success: null,
    });
    expect(state.rows).toHaveLength(1);
    expect(state.calls).toEqual([]);
    expect(state.storage!.deletedKeys).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('no borra un proyecto de otra sede ni su portada', async () => {
    state.rows = [
      makeProject({ id: 'project-2', sedeId: 'sede-2', coverKey: 'projects/ajena.png' }),
    ];
    await state.storage!.put('projects/ajena.png', new Uint8Array([1]), 'image/png');

    const result = await deleteProjectAction(INITIAL, form('project-2'));

    expect(result).toEqual({
      error: 'No tienes permiso para eliminar proyectos en este ámbito.',
      success: null,
    });
    expect(state.rows).toHaveLength(1);
    expect(state.calls).toEqual([]);
    expect(state.storage!.objects.has('projects/ajena.png')).toBe(true);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('informa si el proyecto no existe sin tocar storage ni revalidar', async () => {
    const result = await deleteProjectAction(INITIAL, form('inexistente'));

    expect(result).toEqual({
      error: 'No se encontró el proyecto en este ámbito.',
      success: null,
    });
    expect(state.calls).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo de BD no borra la portada, no revalida ni filtra secretos', async () => {
    state.rows = [
      makeProject({ id: 'project-1', sedeId: 'sede-1', coverKey: 'projects/cover.png' }),
    ];
    state.items = [makeItem({ id: 'item-1', projectId: 'project-1' })];
    await state.storage!.put('projects/cover.png', new Uint8Array([1]), 'image/png');
    state.dbDeleteError = new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');

    const result = await deleteProjectAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No se pudo eliminar el proyecto. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/secreto|RUSTFS/i);
    expect(state.rows).toHaveLength(1);
    expect(state.items).toHaveLength(1);
    expect(state.calls).toEqual([]);
    expect(state.storage!.deletedKeys).toEqual([]);
    expect(state.storage!.objects.has('projects/cover.png')).toBe(true);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('un fallo de storage devuelve error genérico sin mostrar éxito ni revalidar', async () => {
    state.rows = [
      makeProject({ id: 'project-1', sedeId: 'sede-1', coverKey: 'projects/cover.png' }),
    ];
    await state.storage!.put('projects/cover.png', new Uint8Array([1]), 'image/png');
    state.storageError = new Error('RUSTFS_SECRET_ACCESS_KEY=secreto');

    const result = await deleteProjectAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No se pudo eliminar el proyecto. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/secreto|RUSTFS/i);
    expect(state.calls).toEqual(['db:delete', 'storage:projects/cover.png']);
    expect(state.rows).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('una excepción de sesión devuelve error genérico sin revalidar ni filtrar secretos', async () => {
    state.userError = new Error('DATABASE_URL=postgres://usuario:clave@host/db');
    state.rows = [makeProject({ id: 'project-1', sedeId: 'sede-1' })];

    const result = await deleteProjectAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No se pudo eliminar el proyecto. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/clave|postgres|DATABASE_URL/i);
    expect(state.rows).toHaveLength(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('propaga NEXT_REDIRECT sin convertirlo en error ni revalidar', async () => {
    const redirectSignal = redirectErrorFor('/admin/panel');
    state.userError = redirectSignal;

    await expect(deleteProjectAction(INITIAL, form())).rejects.toBe(redirectSignal);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(state.calls).toEqual([]);
  });
});
