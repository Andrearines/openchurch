import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  create: vi.fn(),
  update: vi.fn(),
  cancel: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('../../application/create-event', () => ({ createEvent: state.create }));
vi.mock('../../application/update-event', () => ({ updateEvent: state.update }));
vi.mock('../../application/cancel-event', () => ({ cancelEvent: state.cancel }));
vi.mock('../../data/event-repository', () => ({ PrismaEventRepository: class {} }));
vi.mock('@/features/storage/data/rustfs-file-storage-repository', () => ({
  rustfsConfigFromEnv: () => ({}),
  RustfsFileStorageRepository: class {},
}));

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { createEventAction } from '../event-actions';

const INITIAL = { error: null, success: null };

function form(): FormData {
  const data = new FormData();
  data.set('title', 'Nuevo evento');
  data.set('slug', 'nuevo-evento');
  data.set('description', 'Descripción');
  data.set('location', 'Templo');
  data.set('startsAt', '2026-12-20T10:00');
  data.set('endsAt', '2026-12-20T12:00');
  data.append('sedeIds', 'sede-1');
  data.append('sedeIds', 'sede-2');
  return data;
}

function expectLayoutsRevalidated() {
  expect(revalidatePath).toHaveBeenCalledTimes(2);
  expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
  expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');
}

describe('createEventAction', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.create.mockResolvedValue({ status: 'ok', event: {} });
    vi.mocked(getCurrentUser).mockImplementation(async () => state.user);
  });

  it('no inventa sesión: pasa null al caso de uso y propaga su rechazo', async () => {
    vi.mocked(state.create).mockResolvedValue({ status: 'forbidden', error: 'Sin permiso' });

    const result = await createEventAction(INITIAL, form());

    expect(result.error).toBe('Sin permiso');
    expect(state.create).toHaveBeenCalledWith(null, expect.any(Object), null, expect.any(Object));
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('el superadmin crea compartido y revalida admin y público layouts', async () => {
    state.user = superadmin;
    vi.mocked(state.create).mockResolvedValue({ status: 'ok', event: {} });

    await expect(createEventAction(INITIAL, form())).resolves.toMatchObject({ error: null });
    expect(state.create).toHaveBeenCalledWith(
      superadmin,
      expect.objectContaining({ sedeIds: ['sede-1', 'sede-2'] }),
      null,
      expect.any(Object),
    );
    expectLayoutsRevalidated();
    expect(revalidatePath).not.toHaveBeenCalledWith('/admin/eventos');
  });

  it('propaga el Forbidden del caso de uso sin revalidar', async () => {
    state.user = sedeAdmin;
    vi.mocked(state.create).mockResolvedValue({ status: 'forbidden', error: 'Sin permiso' });

    await expect(createEventAction(INITIAL, form())).resolves.toMatchObject({
      error: 'Sin permiso',
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('propaga el invalid del caso de uso sin revalidar ni mostrar éxito', async () => {
    state.user = superadmin;
    vi.mocked(state.create).mockResolvedValue({
      status: 'invalid',
      error: 'Ya existe un evento con ese identificador.',
    });

    const result = await createEventAction(INITIAL, form());

    expect(result).toEqual({ error: 'Ya existe un evento con ese identificador.', success: null });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('una excepción inesperada devuelve error genérico sin revalidar ni mostrar éxito', async () => {
    state.user = superadmin;
    vi.mocked(state.create).mockRejectedValue(new Error('BD no disponible'));

    const result = await createEventAction(INITIAL, form());

    expect(result).toEqual({
      error: 'No se pudo guardar el evento. Inténtalo de nuevo.',
      success: null,
    });
    expect(result.error).not.toMatch(/BD no disponible/);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
