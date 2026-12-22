import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeSite, sedeFixture } from '../../__tests__/fixtures';
import type { CarouselImage } from '@/components/ui/image-carousel';
import { ContactFooter } from '../contact-footer';
import { Hero } from '../hero';
import { PublicHeader } from '../public-header';
import { SectionLinks } from '../section-links';
import { SedeList } from '../sede-list';

describe('componentes del sitio público', () => {
  it('la cabecera usa la marca real y navegación accesible', () => {
    render(<PublicHeader name="Iglesia Gracia" logoUrl="/api/assets/logos/gracia.png" />);

    expect(screen.getByText('Iglesia Gracia')).toBeVisible();
    expect(document.querySelector('img')).toHaveAttribute('src', '/api/assets/logos/gracia.png');
    expect(screen.getByRole('navigation', { name: 'Sitio público' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ofrendas' })).toHaveAttribute('href', '/web/ofrendar');
  });

  it('sin logo muestra la marca con Church en vez de una inicial', () => {
    const { container } = render(<PublicHeader name="Iglesia Gracia" logoUrl={null} />);

    expect(screen.getByText('Iglesia Gracia')).toBeVisible();
    expect(container.querySelector('svg.lucide-church')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('span[aria-hidden="true"]')?.textContent).toBe('');
  });

  it('el hero muestra el nombre real y enlaza a las sedes', () => {
    render(<Hero name="Iglesia Gracia" sedeCount={1} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Iglesia Gracia');
    expect(screen.getByRole('link', { name: 'Ver nuestras sedes' })).toHaveAttribute(
      'href',
      '/web#sedes',
    );
  });

  it('el hero muestra la primera imagen global con su alt y un placeholder si no hay', () => {
    const slide: CarouselImage = {
      id: 'hero-1',
      url: '/api/assets/site/hero.png',
      alt: 'Templo principal por dentro',
    };
    const { rerender } = render(
      <Hero name="Iglesia Gracia" sedeCount={1} slides={[slide]} />,
    );

    expect(screen.getByAltText('Templo principal por dentro')).toHaveAttribute(
      'src',
      '/api/assets/site/hero.png',
    );

    rerender(<Hero name="Iglesia Gracia" sedeCount={1} slides={[]} />);
    expect(screen.queryByRole('img', { name: 'Templo principal por dentro' })).toBeNull();
    expect(screen.getByText('Imágenes destacadas de Iglesia Gracia')).toBeVisible();
    expect(screen.getByText('Sin imágenes todavía')).toBeVisible();
  });

  it('el hero con varias imágenes renderiza un carrusel navegable con posición', async () => {
    const slides: readonly CarouselImage[] = [
      { id: 'h1', url: '/api/assets/site/h1.png', alt: 'Primera imagen del inicio' },
      { id: 'h2', url: '/api/assets/site/h2.png', alt: 'Segunda imagen del inicio' },
    ];
    render(<Hero name="Iglesia Gracia" sedeCount={1} slides={slides} />);

    expect(screen.queryAllByRole('img')).toHaveLength(1);
    expect(screen.getByAltText('Primera imagen del inicio')).toHaveAttribute(
      'src',
      '/api/assets/site/h1.png',
    );
    expect(screen.getByText('1 de 2')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Siguiente diapositiva' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente diapositiva' }));
    expect(screen.queryAllByRole('img')).toHaveLength(1);
    expect(await screen.findByAltText('Segunda imagen del inicio')).toHaveAttribute(
      'src',
      '/api/assets/site/h2.png',
    );
    expect(screen.getByText('2 de 2')).toBeVisible();
  });

  it('los módulos sin datos dicen Próximamente sin títulos de ejemplo', () => {
    render(<SectionLinks />);

    expect(screen.getAllByText('Próximamente')).toHaveLength(4);
    expect(screen.queryByText(/Campaña de Construcción|1,250|12,450/)).toBeNull();
  });

  it('el listado de sedes enlaza a /web/[sede] y tiene estado vacío cálido', () => {
    const { rerender } = render(<SedeList sedes={[sedeFixture]} />);
    expect(screen.getByRole('link', { name: /Templo Principal/ })).toHaveAttribute(
      'href',
      '/web/templo-principal',
    );

    rerender(<SedeList sedes={[]} />);
    expect(screen.getByText(/Todavía no hay sedes publicadas/)).toBeVisible();
  });

  it('el footer muestra contacto real, marca OpenChurch y ningún número inventado', () => {
    const site = makeSite();
    render(
      <ContactFooter
        name={site.name}
        contactEmail={site.contactEmail}
        phone={site.phone}
      />,
    );

    expect(screen.getByText('OpenChurch')).toBeVisible();
    expect(screen.getByRole('link', { name: site.contactEmail })).toHaveAttribute(
      'href',
      `mailto:${site.contactEmail}`,
    );
    expect(screen.getByRole('link', { name: site.phone! })).toHaveAttribute('href', 'tel:+573001234567');
    expect(screen.queryByText(/\d{6,}/)).toBeNull();
  });
});
