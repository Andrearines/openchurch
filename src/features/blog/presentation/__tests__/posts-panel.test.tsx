import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makePost } from '../../__tests__/fixtures';
import { PostsPanel } from '../posts-panel';

const deletePost = vi.hoisted(() => vi.fn());
const pushMock = vi.fn();

vi.mock('../../actions/post-actions', () => ({
  deletePostAction: deletePost,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => '/admin/blog',
}));

describe('PostsPanel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    pushMock.mockClear();
    deletePost.mockResolvedValue({ error: null, success: 'Artículo eliminado.' });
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
    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull();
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

  it('ofrece Eliminar por fila y muestra el nombre en la confirmación sin mutar al cancelar', () => {
    render(
      <PostsPanel
        posts={[
          makePost({ id: 'post-1', title: 'Artículo de portada' }),
          makePost({ id: 'post-2', title: 'Artículo secundario' }),
        ]}
        scopeLabel="Sede A"
        canEdit
      />,
    );

    expect(screen.getAllByRole('button', { name: 'Eliminar' })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Eliminar artículo');
    expect(dialog).toHaveTextContent('«Artículo de portada»');

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(deletePost).not.toHaveBeenCalled();
    expect(screen.getByText('Artículo de portada')).toBeVisible();
    expect(screen.getByText('Artículo secundario')).toBeVisible();
  });

  it('muestra pending, no borra de forma optimista y retira la fila al confirmar el éxito', async () => {
    let resolveAction!: (value: { error: string | null; success: string | null }) => void;
    deletePost.mockReturnValue(
      new Promise((resolve) => {
        resolveAction = resolve;
      }),
    );

    render(
      <PostsPanel
        posts={[
          makePost({ id: 'post-1', title: 'Artículo a eliminar' }),
          makePost({ id: 'post-2', title: 'Artículo que perdura' }),
        ]}
        scopeLabel="Sede A"
        canEdit
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar artículo' }));

    expect(await screen.findByRole('button', { name: 'Procesando…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Artículo a eliminar')).toBeVisible();

    await act(async () => {
      resolveAction({ error: null, success: 'Artículo eliminado.' });
    });

    expect(await screen.findByRole('status')).toHaveTextContent('Artículo eliminado.');
    expect(screen.queryByText('Artículo a eliminar')).toBeNull();
    expect(screen.getByText('Artículo que perdura')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(deletePost).toHaveBeenCalledTimes(1);
    const [, formData] = deletePost.mock.calls[0] as [unknown, FormData];
    expect(formData.get('postId')).toBe('post-1');
  });

  it('muestra el error en línea con foco, cierra el diálogo y conserva las filas', async () => {
    deletePost.mockResolvedValue({
      error: 'No se pudo eliminar el artículo. Inténtalo de nuevo.',
      success: null,
    });

    render(
      <PostsPanel
        posts={[makePost({ id: 'post-1', title: 'Artículo persistente' })]}
        scopeLabel="Sede A"
        canEdit
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar artículo' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo eliminar el artículo. Inténtalo de nuevo.');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Artículo persistente')).toBeVisible();
  });

  it('un rechazo de la acción muestra error genérico sin retirar la fila', async () => {
    deletePost.mockRejectedValue(new Error('fallo de red'));

    render(
      <PostsPanel
        posts={[makePost({ id: 'post-1', title: 'Artículo persistente' })]}
        scopeLabel="Sede A"
        canEdit
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar artículo' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo eliminar el artículo. Inténtalo de nuevo.');
    expect(alert).not.toHaveTextContent('fallo de red');
    expect(screen.getByText('Artículo persistente')).toBeVisible();
  });
});
