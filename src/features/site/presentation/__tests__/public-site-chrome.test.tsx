import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSite, sedeFixture } from '../../__tests__/fixtures';
import type { PublicSede } from '../../domain/public-site';
import { PublicSiteChrome } from '../public-site-chrome';

const navigation = vi.hoisted(() => ({ pathname: '/web' as string | null }));

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
}));

const sedeConTextos: PublicSede = {
  ...sedeFixture,
  logoKey: 'sedes/logo-heredado.png',
  siteTitle: 'Comunidad del Norte',
  contactEmail: 'norte@gracia.org',
  phone: '+57 300 999 9999',
};

describe('PublicSiteChrome', () => {
  beforeEach(() => {
    navigation.pathname = '/web';
  });

  it('en /web usa los textos globales y el logo global', () => {
    render(
      <PublicSiteChrome site={makeSite()}>
        <p>Contenido</p>
      </PublicSiteChrome>,
    );

    expect(screen.getAllByText('Iglesia Gracia').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'hola@gracia.org' })).toHaveAttribute(
      'href',
      'mailto:hola@gracia.org',
    );
    expect(screen.getByRole('link', { name: '+57 300 123 4567' })).toBeVisible();
    expect(document.querySelector('img')).toHaveAttribute('src', '/api/assets/logos/gracia.png');
    expect(screen.getByText('Contenido')).toBeVisible();
  });

  it('en /web/<slug> usa los textos propios de la sede y mantiene el logo global', () => {
    navigation.pathname = '/web/templo-principal/eventos';
    render(
      <PublicSiteChrome site={makeSite({ sedes: [{ ...sedeConTextos, slug: 'templo-principal' }] })}>
        <p>Contenido</p>
      </PublicSiteChrome>,
    );

    expect(screen.getAllByText('Comunidad del Norte').length).toBeGreaterThan(0);
    expect(screen.queryByText('Iglesia Gracia')).toBeNull();
    expect(screen.getByRole('link', { name: 'norte@gracia.org' })).toHaveAttribute(
      'href',
      'mailto:norte@gracia.org',
    );
    expect(screen.getByRole('link', { name: '+57 300 999 9999' })).toBeVisible();
    expect(document.querySelector('img')).toHaveAttribute('src', '/api/assets/logos/gracia.png');
  });

  it('usa el respaldo global y Sede.name cuando la sede no tiene textos propios', () => {
    navigation.pathname = '/web/templo-principal';
    render(
      <PublicSiteChrome site={makeSite()}>
        <p>Contenido</p>
      </PublicSiteChrome>,
    );

    expect(screen.getAllByText('Templo Principal').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'hola@gracia.org' })).toBeVisible();
    expect(screen.getByRole('link', { name: '+57 300 123 4567' })).toBeVisible();
  });

  it.each(['blog', 'predicas', 'eventos', 'proyectos', 'ofrendar'])(
    'trata /web/%s como ruta global aunque exista una sede con ese slug',
    (segment) => {
      navigation.pathname = `/web/${segment}`;
      const sedeColision = { ...sedeConTextos, id: 'sede-colision', slug: segment };
      render(
        <PublicSiteChrome site={makeSite({ sedes: [sedeColision] })}>
          <p>Contenido</p>
        </PublicSiteChrome>,
      );

      expect(screen.getAllByText('Iglesia Gracia').length).toBeGreaterThan(0);
      expect(screen.queryByText('Comunidad del Norte')).toBeNull();
    },
  );

  it('un slug desconocido no inventa sede y usa lo global', () => {
    navigation.pathname = '/web/no-existe';
    render(
      <PublicSiteChrome site={makeSite()}>
        <p>Contenido</p>
      </PublicSiteChrome>,
    );

    expect(screen.getAllByText('Iglesia Gracia').length).toBeGreaterThan(0);
  });
});
