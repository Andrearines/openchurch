import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  emptySiteImageGalleries,
  type PublicSiteImage,
  type SiteImageGalleries,
} from '../../domain/site-image';
import { SectionLinks } from '../section-links';

describe('SectionLinks', () => {
  it('sin blogHref mantiene los cuatro bloques como próximamente', () => {
    render(<SectionLinks />);

    expect(screen.getAllByText('Próximamente')).toHaveLength(4);
    expect(screen.queryByRole('link', { name: /Blog/ })).toBeNull();
  });

  it('con blogHref enlaza la tarjeta Blog y deja los demás bloques igual', () => {
    render(<SectionLinks blogHref="/web/blog" />);

    expect(screen.getAllByText('Próximamente')).toHaveLength(3);
    expect(screen.getByText('Ver artículos')).toBeVisible();
    expect(screen.getByRole('link', { name: /Blog/ })).toHaveAttribute('href', '/web/blog');
  });

  it('con sermonHref enlaza la tarjeta Prédicas', () => {
    render(<SectionLinks sermonHref="/web/predicas" />);

    expect(screen.getAllByText('Próximamente')).toHaveLength(3);
    expect(screen.getByText('Escuchar')).toBeVisible();
    expect(screen.getByRole('link', { name: /Prédicas/ })).toHaveAttribute(
      'href',
      '/web/predicas',
    );
  });

  it('con eventHref enlaza la tarjeta Eventos', () => {
    render(<SectionLinks eventHref="/web/eventos" />);

    expect(screen.getAllByText('Próximamente')).toHaveLength(3);
    expect(screen.getByText('Ver agenda')).toBeVisible();
    expect(screen.getByRole('link', { name: /Eventos/ })).toHaveAttribute('href', '/web/eventos');
  });

  it('con projectHref enlaza la tarjeta Proyectos', () => {
    render(<SectionLinks projectHref="/web/proyectos" />);

    expect(screen.getAllByText('Próximamente')).toHaveLength(3);
    expect(screen.getByText('Ver proyectos')).toBeVisible();
    expect(screen.getByRole('link', { name: /Proyectos/ })).toHaveAttribute(
      'href',
      '/web/proyectos',
    );
  });

  it('muestra la primera imagen ordenada de cada galería global con su alt', () => {
    const image: PublicSiteImage = {
      id: 'blog-1',
      slot: 'blog',
      objectKey: 'site/blog.png',
      mime: 'image/png',
      alt: 'Artículo destacado de la comunidad',
      position: 0,
      url: '/api/assets/site/blog.png',
    };
    const galleries: SiteImageGalleries = { ...emptySiteImageGalleries(), blog: [image] };

    render(<SectionLinks galleries={galleries} />);

    expect(screen.getByAltText('Artículo destacado de la comunidad')).toHaveAttribute(
      'src',
      '/api/assets/site/blog.png',
    );
    expect(screen.getAllByText('Sin imagen todavía')).toHaveLength(3);
  });
});
