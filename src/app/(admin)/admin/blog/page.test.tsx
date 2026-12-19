import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePost } from '@/features/blog/__tests__/fixtures';
import type { SessionUser } from '@/features/auth/domain/session';
import { sedeAdmin, superadmin } from '@/features/users/__tests__/fixtures';

const state = vi.hoisted(() => ({
  user: null as SessionUser | null,
  scope: null as string | null,
  posts: [] as ReturnType<typeof makePost>[],
}));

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
vi.mock('@/features/blog/data/post-repository', () => ({
  PrismaPostRepository: class {
    list = async (scope: string | null) =>
      state.posts.filter((post) => post.sedeId === scope);
  },
}));
vi.mock('@/features/blog/presentation/posts-panel', () => ({
  PostsPanel: ({
    posts,
    scopeLabel,
    canEdit,
  }: {
    posts: unknown[];
    scopeLabel: string;
    canEdit: boolean;
  }) => (
    <div>{`Panel ${posts.length} artículos · ${scopeLabel} · editar=${canEdit}`}</div>
  ),
}));

import AdminBlogPage from './page';

describe('AdminBlogPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    state.user = null;
    state.scope = null;
    state.posts = [];
  });

  it('redirige a /login sin sesión', async () => {
    await expect(AdminBlogPage()).rejects.toThrow('REDIRECT_LOGIN');
  });

  it('el superadmin ve los artículos globales', async () => {
    state.user = superadmin;
    state.posts = [makePost({ sedeId: null }), makePost({ id: 'p2', sedeId: null })];

    render(await AdminBlogPage());

    expect(screen.getByText('Panel 2 artículos · Global · editar=true')).toBeVisible();
  });

  it('un editor de sede ve solo los artículos de su ámbito', async () => {
    state.user = sedeAdmin;
    state.scope = 'sede-1';
    state.posts = [
      makePost({ sedeId: 'sede-1' }),
      makePost({ id: 'p2', sedeId: 'sede-2' }),
      makePost({ id: 'p3', sedeId: null }),
    ];

    render(await AdminBlogPage());

    expect(screen.getByText('Panel 1 artículos · Sede A · editar=true')).toBeVisible();
  });
});
