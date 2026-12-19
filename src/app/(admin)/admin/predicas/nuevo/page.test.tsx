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
  resolveScopeFromRequest: vi.fn(async () => ({
    scope:
      state.scope === null
        ? { kind: 'global' }
        : { kind: 'sede', slug: 'sede-a', sedeId: state.scope, name: 'Sede A' },
    allowed: [],
    error: null,
  })),
}));
vi.mock('@/features/sermons/presentation/sermon-form', () => ({
  SermonForm: () => <div>Formulario de prédica</div>,
}));

import AdminPredicaNuevaPage from './page';

describe('AdminPredicaNuevaPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = null;
  });

  it('muestra el formulario al superadmin', async () => {
    state.user = superadmin;

    render(await AdminPredicaNuevaPage());

    expect(screen.getByRole('heading', { level: 1, name: 'Nueva prédica' })).toBeVisible();
    expect(screen.getByText('Formulario de prédica')).toBeVisible();
  });

  it('rechaza ámbito global manipulado por un editor de sede', async () => {
    state.user = sedeAdmin;

    render(await AdminPredicaNuevaPage());

    expect(screen.getByText(/No tienes permiso/)).toBeVisible();
    expect(screen.queryByText('Formulario de prédica')).toBeNull();
  });
});
