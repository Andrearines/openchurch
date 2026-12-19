import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({ user: null as SessionUser | null, scope: null as string | null }));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn(() => {
    throw new Error('REDIRECT_LOGIN');
  }),
}));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/shell/application/scope-resolver', () => ({
  resolveScopeFromRequest: vi.fn(async () => {
    const scope =
      state.scope === null
        ? { kind: 'global' }
        : { kind: 'sede', slug: 'sede-a', sedeId: state.scope, name: 'Sede A' };
    return { scope, allowed: [scope], error: null };
  }),
}));
vi.mock('@/features/blog/presentation/post-form', () => ({
  PostForm: () => <div>Formulario de artículo</div>,
}));

import AdminBlogNuevoPage from './page';

describe('AdminBlogNuevoPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = null;
  });

  it('muestra el editor al superadmin en Global', async () => {
    state.user = superadmin;

    render(await AdminBlogNuevoPage());

    expect(screen.getByRole('heading', { level: 1, name: 'Nuevo artículo' })).toBeVisible();
    expect(screen.getByText('Formulario de artículo')).toBeVisible();
  });

  it('rechaza a un editor de sede con ámbito global manipulado', async () => {
    state.user = sedeAdmin;

    render(await AdminBlogNuevoPage());

    expect(screen.getByText(/No tienes permiso/)).toBeVisible();
    expect(screen.queryByText('Formulario de artículo')).toBeNull();
  });
});
