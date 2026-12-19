import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeEvent } from '@/features/events/__tests__/fixtures';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as null | {
    id: string;
    name: string;
    email: string;
    role: string;
    isSuperadmin: boolean;
    sedeId: string | null;
  },
  event: null as null | { id: string; title: string; sedeIds: string[]; status: string },
}));
const navigation = vi.hoisted(() => ({ notFound: vi.fn(), redirect: vi.fn() }));
const findById = vi.hoisted(() => ({ fn: vi.fn() }));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/navigation', () => ({ notFound: navigation.notFound, redirect: navigation.redirect }));
vi.mock('@/features/auth/application/get-current-user', () => ({
  getCurrentUser: vi.fn(async () => state.user),
}));
vi.mock('@/features/events/data/event-repository', () => ({
  PrismaEventRepository: class {
    findById = findById.fn;
  },
}));
vi.mock('@/features/sedes/data/sede-repository', () => ({
  PrismaSedeRepository: class {
    list = async () => [{ id: 'sede-1', name: 'Sede A' }];
  },
}));
vi.mock('@/features/events/presentation/event-form', () => ({
  EventForm: ({ event }: { event: { title: string } }) => <div>{`Formulario ${event.title}`}</div>,
}));

import AdminEventoEditarPage from './page';

function params(id: string): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) };
}

describe('AdminEventoEditarPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = superadmin;
    state.event = makeEvent({ sedeIds: ['sede-1', 'sede-2'] });
    findById.fn.mockImplementation(async () => state.event);
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
    navigation.redirect.mockImplementation(() => {
      throw new Error('REDIRECT_LOGIN');
    });
  });

  it('carga el evento con params async y ofrece cancelar', async () => {
    render(await AdminEventoEditarPage(params('event-1')));

    expect(findById.fn).toHaveBeenCalledWith('event-1');
    expect(screen.getByText('Formulario Evento uno')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Cancelar evento' })).toBeVisible();
    expect(screen.getByText(/Compartido por 2 sede/)).toBeVisible();
  });

  it('da notFound() si el evento no existe', async () => {
    state.event = null;

    await expect(AdminEventoEditarPage(params('otro'))).rejects.toThrow('NOT_FOUND');
  });
});
