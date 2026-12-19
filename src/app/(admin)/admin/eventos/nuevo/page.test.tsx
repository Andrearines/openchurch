import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@/features/auth/domain/session';
import { superadmin, viewer } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({ user: null as SessionUser | null }));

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
vi.mock('@/features/sedes/data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = async () => [{ id: 'sede-1', name: 'Sede A' }];
  },
}));
vi.mock('@/features/events/presentation/event-form', () => ({
  EventForm: () => <div>Formulario de evento</div>,
}));

import AdminEventoNuevoPage from './page';

describe('AdminEventoNuevoPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
  });

  it('muestra el formulario al superadmin', async () => {
    state.user = superadmin;

    render(await AdminEventoNuevoPage());

    expect(screen.getByRole('heading', { level: 1, name: 'Nuevo evento' })).toBeVisible();
    expect(screen.getByText('Formulario de evento')).toBeVisible();
  });

  it('rechaza a quien no puede gestionar eventos', async () => {
    state.user = viewer;

    render(await AdminEventoNuevoPage());

    expect(screen.getByText(/No tienes permiso/)).toBeVisible();
    expect(screen.queryByText('Formulario de evento')).toBeNull();
  });
});
