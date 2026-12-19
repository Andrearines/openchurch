import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makePost } from '../../__tests__/fixtures';
import { PostsPanel } from '../posts-panel';

describe('PostsPanel', () => {
  it('lista artículos del ámbito con badges y enlaces de edición', () => {
    render(
      <PostsPanel
        posts={[
          makePost({ title: 'Borrador de A' }),
          makePost({ id: 'post-2', title: 'Publicado de A', status: 'published' }),
        ]}
        scopeLabel="Sede A"
        canEdit
      />,
    );

    expect(screen.getByText('Borrador de A')).toBeVisible();
    expect(screen.getByText('Publicado de A')).toBeVisible();
    expect(screen.getByText('Pendiente')).toBeVisible();
    expect(screen.getByText('Publicado')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Nuevo artículo' })).toHaveAttribute(
      'href',
      '/admin/blog/nuevo',
    );
    expect(screen.getAllByRole('link', { name: 'Editar' })[0]).toHaveAttribute(
      'href',
      '/admin/blog/post-1/editar',
    );
    expect(screen.getByText(/Ámbito: Sede A/)).toBeVisible();
  });

  it('muestra estado vacío y oculta acciones de escritura a quien no puede editar', () => {
    render(<PostsPanel posts={[]} scopeLabel="Global" canEdit={false} />);

    expect(screen.getByText(/Todavía no hay artículos/)).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Nuevo artículo' })).toBeNull();
  });
});
