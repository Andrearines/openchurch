import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { makeSede } from '@/features/sedes/__tests__/fixtures';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/sedes/application/create-sede', () => ({ createSede: state.create }));
vi.mock('@/features/sedes/application/update-sede', () => ({ updateSede: state.update }));
vi.mock('../sede-repository', () => ({ PrismaSedeRepository: class {} }));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {},
}));

import { createSedeAction, INITIAL_SEDE_STATE } from '../sede-actions';

function form(): FormData {
  const data = new FormData();
  data.set('name', 'Sede Norte');
  data.set('slug', 'sede-norte');
  data.set('pastorName', 'David Ruiz');
  data.set('pastorEmail', 'david@gracia.org');
  return data;
}

describe('createSedeAction', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.create.mockResolvedValue({ status: 'ok', sede: makeSede() });
  });

  it('rechaza a un rol de sede sin escritura ni revalidación', async () => {
    state.user = sedeAdmin;

    await expect(createSedeAction(INITIAL_SEDE_STATE, form())).resolves.toMatchObject({
      error: /No tienes permiso/,
    });
    expect(state.create).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('el superadmin crea y revalida panel, sede y sitio público', async () => {
    state.user = superadmin;

    await expect(createSedeAction(INITIAL_SEDE_STATE, form())).resolves.toMatchObject({
      error: null,
      success: /creada/,
    });
    expect(state.create).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith('/admin/sedes');
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin/sedes/[slug]', 'page');
    expect(revalidatePath).toHaveBeenCalledWith('/(public)/web/[sede]', 'page');
  });
});
