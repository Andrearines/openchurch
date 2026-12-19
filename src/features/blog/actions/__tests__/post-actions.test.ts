import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: null as string | null,
  create: vi.fn(),
  update: vi.fn(),
  publish: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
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
vi.mock('../../application/create-post', () => ({ createPost: state.create }));
vi.mock('../../application/update-post', () => ({ updatePost: state.update }));
vi.mock('../../application/publish-post', () => ({ publishPost: state.publish }));
vi.mock('../../data/post-repository', () => ({ PrismaPostRepository: class {} }));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {},
}));

import { createPostAction, publishPostAction } from '../post-actions';

const INITIAL_POST_STATE = { error: null, success: null };

function form(): FormData {
  const data = new FormData();
  data.set('title', 'Nuevo artículo');
  data.set('slug', 'nuevo-articulo');
  data.set('excerpt', 'Resumen');
  data.set('body', 'Cuerpo');
  data.set('postId', 'post-1');
  return data;
}

describe('post-actions', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = null;
    state.create.mockResolvedValue({ status: 'ok', post: {} });
    state.publish.mockResolvedValue({ status: 'ok', post: {} });
  });

  it('rechaza a un usuario de sede con ámbito global manipulado', async () => {
    state.user = sedeAdmin;

    await expect(createPostAction(INITIAL_POST_STATE, form())).resolves.toMatchObject({
      error: /No tienes permiso/,
    });
    expect(state.create).not.toHaveBeenCalled();
    expect(state.publish).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('el superadmin crea en el ámbito global y revalida el listado', async () => {
    state.user = superadmin;

    await expect(createPostAction(INITIAL_POST_STATE, form())).resolves.toMatchObject({
      error: null,
      success: /guardado/,
    });
    expect(state.create).toHaveBeenCalledWith(
      superadmin,
      null,
      expect.objectContaining({ title: 'Nuevo artículo' }),
      null,
      expect.any(Object),
    );
    expect(revalidatePath).toHaveBeenCalledWith('/admin/blog');
  });

  it('un editor de sede publica en su sede', async () => {
    state.user = sedeAdmin;
    state.scope = 'sede-1';

    await expect(publishPostAction(INITIAL_POST_STATE, form())).resolves.toMatchObject({
      error: null,
    });
    expect(state.publish).toHaveBeenCalledWith(
      sedeAdmin,
      'sede-1',
      'post-1',
      expect.any(Object),
    );
  });
});
