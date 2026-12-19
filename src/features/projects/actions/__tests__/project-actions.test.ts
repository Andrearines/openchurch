import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  createProject: vi.fn(),
  createItem: vi.fn(),
  updateItem: vi.fn(),
  toggleItem: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => ({ scope: { kind: 'global' }, allowed: [], error: null })),
}));
vi.mock('../../application/create-project', () => ({ createProject: state.createProject }));
vi.mock('../../application/create-item', () => ({ createItem: state.createItem }));
vi.mock('../../application/update-item', () => ({ updateItem: state.updateItem }));
vi.mock('../../application/toggle-item', () => ({ toggleItem: state.toggleItem }));
vi.mock('../../application/update-project', () => ({ updateProject: vi.fn() }));
vi.mock('../../data/project-repository', () => ({ PrismaProjectRepository: class {} }));
vi.mock('../../data/checklist-item-repository', () => ({ PrismaChecklistItemRepository: class {} }));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {},
}));

import {
  createItemAction,
  createProjectAction,
  toggleItemAction,
  updateItemAction,
} from '../project-actions';

const INITIAL = { error: null, success: null };

function form(): FormData {
  const data = new FormData();
  data.set('title', 'Nuevo proyecto');
  data.set('slug', 'nuevo-proyecto');
  data.set('description', 'Descripción');
  data.set('goalAmount', '5000');
  data.set('targetDate', '');
  data.set('sedeId', 'sede-1');
  data.set('projectId', 'project-1');
  data.set('itemId', 'item-1');
  data.set('label', 'Nueva tarea');
  data.set('order', '0');
  data.set('done', 'on');
  return data;
}

describe('project-actions', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = superadmin;
    for (const fn of [state.createProject, state.createItem, state.updateItem, state.toggleItem]) {
      fn.mockResolvedValue({ status: 'ok', project: {}, item: {} });
    }
  });

  it('propaga el Forbidden del caso de uso sin revalidar', async () => {
    state.user = sedeAdmin;
    state.createItem.mockResolvedValue({ status: 'forbidden', error: 'Sin permiso' });

    await expect(createItemAction(INITIAL, form())).resolves.toMatchObject({
      error: 'Sin permiso',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('crea proyecto y checklist revalidando el listado', async () => {
    await expect(createProjectAction(INITIAL, form())).resolves.toMatchObject({ error: null });
    expect(revalidatePath).toHaveBeenCalledWith('/admin/proyectos');

    await expect(updateItemAction(INITIAL, form())).resolves.toMatchObject({ error: null });
    await expect(toggleItemAction(INITIAL, form())).resolves.toMatchObject({ error: null });
    expect(state.toggleItem).toHaveBeenCalledWith(
      superadmin,
      'item-1',
      true,
      expect.any(Object),
    );
  });
});
