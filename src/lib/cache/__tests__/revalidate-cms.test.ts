import { beforeEach, describe, expect, it, vi } from 'vitest';
import { revalidatePath } from 'next/cache';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import {
  ADMIN_LAYOUT_PATH,
  PUBLIC_LAYOUT_PATH,
  revalidateAdminLayout,
  revalidateCmsLayouts,
  revalidatePublicLayout,
} from '../revalidate-cms';

describe('revalidateAdminLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('invalida el layout admin y todas sus páginas hijas, incluido el route group', () => {
    revalidateAdminLayout();

    expect(ADMIN_LAYOUT_PATH).toBe('/(admin)/admin');
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith('/(admin)/admin', 'layout');
  });

  it('no reemplaza la invalidación del layout por rutas literales sueltas', () => {
    revalidateAdminLayout();

    expect(revalidatePath).not.toHaveBeenCalledWith('/admin/panel');
    expect(revalidatePath).not.toHaveBeenCalledWith('/admin/usuarios');
    expect(revalidatePath).not.toHaveBeenCalledWith('/admin/sedes');
  });
});

describe('revalidatePublicLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('invalida el layout público y sus rutas hijas incluido el route group', () => {
    revalidatePublicLayout();

    expect(PUBLIC_LAYOUT_PATH).toBe('/(public)/web');
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(revalidatePath).toHaveBeenCalledWith('/(public)/web', 'layout');
  });

  it('no sustituye el layout por rutas literales sueltas', () => {
    revalidatePublicLayout();

    expect(revalidatePath).not.toHaveBeenCalledWith('/web');
    expect(revalidatePath).not.toHaveBeenCalledWith('/web/proyectos');
  });
});

describe('revalidateCmsLayouts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('invalida en orden los layouts admin y público', () => {
    revalidateCmsLayouts();

    expect(revalidatePath).toHaveBeenCalledTimes(2);
    expect(revalidatePath).toHaveBeenNthCalledWith(1, '/(admin)/admin', 'layout');
    expect(revalidatePath).toHaveBeenNthCalledWith(2, '/(public)/web', 'layout');
  });
});
