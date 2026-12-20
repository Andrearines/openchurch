import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePost } from '../../__tests__/fixtures';
import { PostsPanel } from '../posts-panel';

const pushMock = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/admin/blog',
}));

describe('PostsPanel', () => {
  beforeEach(() => {
    pushMock.mockClear();
  });

  it('usa PageHeader, filtros de estado y tabla con acciones de edición', () => {
    render(
      <PostsPanel
        posts={[
          makePost({ title: 'Borrador de A', status: 'draft' }),
          makePost({ id: 'post-2', title: 'Publicado de A', status: 'published' }),
        ]}
        scopeLabel="Sede A"
        canEdit
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Blog' })).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Editar' })).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Nuevo artículo' })).toHaveAttribute(
      'href',
      '/admin/blog/nuevo',
    );
    expect(screen.getByText(/Ámbito: Sede A/)).toBeVisible();
  });

  it('filtra por estado sin perder filas', () => {
    render(
      <PostsPanel
        posts={[
          makePost({ title: 'Borrador de A', status: 'draft' }),
          makePost({ id: 'post-2', title: 'Publicado de A', status: 'published' }),
        ]}
        scopeLabel="Global"
        canEdit
      />,
    );

    expect(screen.getAllByRole('row')).toHaveLength(3);
    fireEvent.click(screen.getByText('Publicados').closest('a')!);
    expect(screen.getAllByRole('row')).toHaveLength(2);
    expect(screen.getByText('Publicado de A')).toBeVisible();
    expect(screen.queryByText('Borrador de A')).toBeNull();
  });

  it('oculta acciones y crea para quien no puede editar, y muestra vacío honesto', () => {
    render(
      <PostsPanel posts={[]} scopeLabel="Global" canEdit={false} />,
    );

    expect(screen.getByRole('heading', { name: 'Sin artículos en este ámbito' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Nuevo artículo' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
  });

  it('navega al editar un artículo', () => {
    render(
      <PostsPanel
        posts={[makePost({ id: 'post-1', title: 'Título' })]}
        scopeLabel="Global"
        canEdit
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(pushMock).toHaveBeenCalledWith('/admin/blog/post-1/editar');
  });
});
