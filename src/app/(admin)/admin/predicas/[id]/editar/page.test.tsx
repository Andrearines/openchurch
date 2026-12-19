import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSermon } from '@/features/sermons/__tests__/fixtures';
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
  scope: null as string | null,
  sermon: null as ReturnType<typeof makeSermon> | null,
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
vi.mock('@/features/sermons/data/sermon-repository', () => ({
  PrismaSermonRepository: class {
    findById = findById.fn;
  },
}));
vi.mock('@/features/sermons/presentation/sermon-form', () => ({
  SermonForm: ({ sermon }: { sermon: { title: string } }) => (
    <div>{`Formulario ${sermon.title}`}</div>
  ),
}));

import AdminPredicaEditarPage from './page';

function params(id: string): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) };
}

describe('AdminPredicaEditarPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = superadmin;
    state.scope = null;
    state.sermon = makeSermon({ sedeId: null });
    findById.fn.mockImplementation(async () => state.sermon);
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
    navigation.redirect.mockImplementation(() => {
      throw new Error('REDIRECT_LOGIN');
    });
  });

  it('carga la prédica del ámbito con params async y ofrece publicar el borrador', async () => {
    render(await AdminPredicaEditarPage(params('sermon-1')));

    expect(findById.fn).toHaveBeenCalledWith('sermon-1', null);
    expect(screen.getByText('Formulario Prédica uno')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeVisible();
  });

  it('llama a notFound() si no está en el ámbito', async () => {
    state.sermon = null;

    await expect(AdminPredicaEditarPage(params('otra'))).rejects.toThrow('NOT_FOUND');
  });

  it('rechaza a un usuario de sede con ámbito global manipulado', async () => {
    state.user = sedeAdmin;

    render(await AdminPredicaEditarPage(params('sermon-1')));

    expect(screen.getByText(/No tienes permiso/)).toBeVisible();
    expect(findById.fn).not.toHaveBeenCalled();
  });
});
