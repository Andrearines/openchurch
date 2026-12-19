import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makePublishedPost } from '../../__tests__/fixtures';
import { PostCard } from '../post-card';
import { PostDetail } from '../post-detail';
import { PostsEmptyState } from '../posts-empty-state';

describe('componentes públicos del blog', () => {
  it('la tarjeta enlaza al detalle con portada, fecha y resumen', () => {
    render(
      <PostCard
        post={makePublishedPost({ coverKey: 'posts/portada.png' })}
        href="/web/blog/articulo-publicado"
      />,
    );

    expect(screen.getByRole('link')).toHaveAttribute('href', '/web/blog/articulo-publicado');
    expect(screen.getByAltText('Portada de Artículo publicado')).toHaveAttribute(
      'src',
      '/api/assets/posts/portada.png',
    );
    expect(screen.getByText('18 de diciembre de 2026')).toBeVisible();
  });

  it('el detalle muestra párrafos como texto, sin interpretar HTML', () => {
    const { container } = render(
      <PostDetail
        post={makePublishedPost({
          body: 'Primer párrafo.\n\n<script>alert(1)</script>',
        })}
        backHref="/web/blog"
      />,
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Artículo publicado');
    expect(screen.getByText(/Por Ana Pérez/)).toBeVisible();
    expect(screen.getByText('<script>alert(1)</script>')).toBeVisible();
    expect(container.querySelector('script')).toBeNull();
    expect(screen.getByRole('link', { name: 'Volver al blog' })).toHaveAttribute(
      'href',
      '/web/blog',
    );
  });

  it('el estado vacío es cálido', () => {
    render(<PostsEmptyState />);
    expect(screen.getByText(/Todavía no hay artículos publicados/)).toBeVisible();
  });
});
