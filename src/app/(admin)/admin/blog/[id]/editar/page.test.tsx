import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePost } from '@/features/blog/__tests__/fixtures';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: null as string | null,
  post: null as ReturnType<typeof makePost> | null,
}));
const navigation = vi.hoisted(() => ({
  notFound: vi.fn(),
  redirect: vi.fn(),
}));
const findById = vi.hoisted(() => ({ fn: vi.fn() }));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({ get: () => ({ name: 'openchurch_session', value: 'tok' }) })),
}));
vi.mock('next/navigation', () => ({
  notFound: navigation.notFound,
  redirect: navigation.redirect,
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
vi.mock('@/features/blog/data/post-repository', () => ({
  PrismaPostRepository: class {
    findById = findById.fn;
  },
}));
vi.mock('@/features/blog/presentation/post-form', () => ({
  PostForm: ({ post }: { post: { title: string } }) => <div>{`Formulario ${post.title}`}</div>,
}));

import AdminBlogEditarPage from './page';

function params(id: string): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) };
}

describe('AdminBlogEditarPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = superadmin;
    state.scope = null;
    state.post = makePost({ sedeId: null });
    findById.fn.mockImplementation(async () => state.post);
    navigation.notFound.mockImplementation(() => {
      throw new Error('NOT_FOUND');
    });
    navigation.redirect.mockImplementation(() => {
      throw new Error('REDIRECT_LOGIN');
    });
  });

  it('carga el artículo del ámbito con params async y ofrece publicar si es borrador', async () => {
    render(await AdminBlogEditarPage(params('post-1')));

    expect(findById.fn).toHaveBeenCalledWith('post-1', null);
    expect(screen.getByText('Formulario Artículo uno')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeVisible();
  });

  it('llama a notFound() si el artículo no está en el ámbito', async () => {
    state.post = null;

    await expect(AdminBlogEditarPage(params('otro'))).rejects.toThrow('NOT_FOUND');
    expect(navigation.notFound).toHaveBeenCalledTimes(1);
  });

  it('no ofrece publicar un artículo ya publicado', async () => {
    state.post = makePost({ sedeId: null, status: 'published' });

    render(await AdminBlogEditarPage(params('post-1')));

    expect(screen.queryByRole('button', { name: 'Publicar' })).toBeNull();
  });

  it('rechaza a un usuario de sede con ámbito global manipulado', async () => {
    state.user = sedeAdmin;

    render(await AdminBlogEditarPage(params('post-1')));

    expect(screen.getByText(/No tienes permiso/)).toBeVisible();
    expect(findById.fn).not.toHaveBeenCalled();
  });
});
