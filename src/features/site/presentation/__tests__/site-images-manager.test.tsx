import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SiteImage, SiteImageSlot } from '../../domain/site-image';
import { SiteImagesManager } from '../site-images-manager';

vi.mock('../../actions/site-image-actions', () => ({
  INITIAL_SITE_IMAGE_STATE: { error: null, success: null },
  uploadSiteImageAction: vi.fn(async () => ({ error: null, success: null })),
  updateSiteImageAction: vi.fn(async () => ({ error: null, success: null })),
  reorderSiteImagesAction: vi.fn(async () => ({ error: null, success: null })),
  deleteSiteImageAction: vi.fn(async () => ({ error: null, success: null })),
}));

const NOW = new Date('2026-12-19T10:00:00.000Z');

function image(id: string, slot: SiteImageSlot, position: number, alt: string): SiteImage {
  return {
    id,
    settingsId: 'church-1',
    slot,
    objectKey: `site/${id}.png`,
    mime: 'image/png',
    size: 8,
    alt,
    position,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

describe('SiteImagesManager', () => {
  it('ofrece las seis galerías globales con sus etiquetas reales', () => {
    render(<SiteImagesManager images={[]} />);

    for (const name of ['Inicio', 'Prédicas', 'Eventos', 'Blog', 'Proyectos', 'Ofrendar']) {
      expect(screen.getByRole('region', { name })).toBeVisible();
    }
    expect(screen.getByRole('heading', { name: 'Imágenes del sitio' })).toBeVisible();
  });

  it('coloca cada imagen en su galería y respeta el orden guardado', () => {
    render(
      <SiteImagesManager
        images={[
          image('b1', 'blog', 1, 'Segunda del blog'),
          image('b0', 'blog', 0, 'Primera del blog'),
          image('h0', 'hero', 0, 'Portada principal'),
        ]}
      />,
    );

    const blog = screen.getByRole('region', { name: 'Blog' });
    const items = within(blog).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByAltText('Primera del blog')).toBeVisible();
    expect(within(items[1]).getByAltText('Segunda del blog')).toBeVisible();
    expect(
      within(screen.getByRole('region', { name: 'Inicio' })).getByAltText('Portada principal'),
    ).toBeVisible();
    expect(within(screen.getByRole('region', { name: 'Ofrendar' })).queryByRole('list')).toBeNull();
  });
});
