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
vi.mock('../../application/create-sermon', () => ({ createSermon: state.create }));
vi.mock('../../application/update-sermon', () => ({ updateSermon: state.update }));
vi.mock('../../application/publish-sermon', () => ({ publishSermon: state.publish }));
vi.mock('../../data/sermon-repository', () => ({ PrismaSermonRepository: class {} }));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {},
}));

import { createSermonAction, publishSermonAction } from '../sermon-actions';

const INITIAL = { error: null, success: null };

function form(): FormData {
  const data = new FormData();
  data.set('title', 'Nueva prédica');
  data.set('slug', 'nueva-predica');
  data.set('summary', 'Resumen');
  data.set('body', 'Cuerpo');
  data.set('passage', 'Juan 3:16');
  data.set('speaker', 'Ana Pérez');
  data.set('preachedAt', '2026-12-18');
  data.set('audioKey', 'sermons/a.mp3');
  data.set('audioMime', 'audio/mpeg');
  data.set('audioSize', '1024');
  data.set('sermonId', 'sermon-1');
  return data;
}

describe('sermon-actions', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = null;
    state.create.mockResolvedValue({ status: 'ok', sermon: {} });
    state.publish.mockResolvedValue({ status: 'ok', sermon: {} });
  });

  it('rechaza a un editor de sede con ámbito global manipulado', async () => {
    state.user = sedeAdmin;

    await expect(createSermonAction(INITIAL, form())).resolves.toMatchObject({
      error: /No tienes permiso/,
    });
    expect(state.create).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('el superadmin guarda en Global y revalida el listado', async () => {
    state.user = superadmin;

    await expect(createSermonAction(INITIAL, form())).resolves.toMatchObject({ error: null });
    expect(state.create).toHaveBeenCalledWith(
      superadmin,
      null,
      expect.objectContaining({ title: 'Nueva prédica' }),
      expect.objectContaining({ key: 'sermons/a.mp3' }),
      null,
      expect.any(Object),
    );
    expect(revalidatePath).toHaveBeenCalledWith('/admin/predicas');
  });

  it('un editor de sede publica en su ámbito', async () => {
    state.user = sedeAdmin;
    state.scope = 'sede-1';

    await expect(publishSermonAction(INITIAL, form())).resolves.toMatchObject({ error: null });
    expect(state.publish).toHaveBeenCalledWith(
      sedeAdmin,
      'sede-1',
      'sermon-1',
      expect.any(Object),
    );
  });
});
