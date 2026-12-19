import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeSite, sedeFixture } from '../../__tests__/fixtures';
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

  it('el hero muestra el nombre real y enlaza a las sedes', () => {
    render(<Hero name="Iglesia Gracia" sedeCount={1} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Iglesia Gracia');
    expect(screen.getByRole('link', { name: 'Ver nuestras sedes' })).toHaveAttribute(
      'href',
      '/web#sedes',
    );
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
