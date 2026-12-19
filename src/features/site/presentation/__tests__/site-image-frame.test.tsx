import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PublicSiteImage } from '../../domain/site-image';
import { SiteImageFrame } from '../site-image-frame';

const image: PublicSiteImage = {
  id: 'img-1',
  slot: 'hero',
  objectKey: 'site/abc.png',
  mime: 'image/png',
  alt: 'Comunidad reunida en el templo',
  position: 0,
  url: '/api/assets/site/abc.png',
};

describe('SiteImageFrame', () => {
  it('muestra la imagen real con su alt y la clave pública de assets', () => {
    const { container } = render(<SiteImageFrame image={image} label="Imagen del inicio" />);

    expect(screen.getByAltText('Comunidad reunida en el templo')).toHaveAttribute(
      'src',
      '/api/assets/site/abc.png',
    );
    expect(container.querySelector('figure')?.className).toContain('bg-[#2A3037]');
    expect(container.querySelector('figure')?.className).toContain('border-[#3A424B]');
    expect(screen.queryByText('Sin imagen todavía')).toBeNull();
  });

  it('muestra un placeholder grafito honesto sin URL rota ni desenfoque', () => {
    const { container } = render(<SiteImageFrame image={null} label="Imagen de ofrendas" />);

    expect(screen.getByText('Imagen de ofrendas')).toBeVisible();
    expect(screen.getByText('Sin imagen todavía')).toBeVisible();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Imagen de ofrendas').className).toContain('text-[#F2F5F8]');
    expect(screen.getByText('Sin imagen todavía').className).toContain('text-[#AAB4BF]');
    expect(container.innerHTML).not.toContain('backdrop-blur');
    expect(container.innerHTML).not.toContain('/api/assets/undefined');
  });
});
