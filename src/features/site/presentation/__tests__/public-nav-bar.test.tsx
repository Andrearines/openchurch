import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pathname = vi.hoisted(() => ({ value: '/web' as string | null }));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.value,
}));

import { PublicNavBar } from '../public-nav-bar';

function renderNavBar() {
  return render(<PublicNavBar name="Iglesia Gracia" logoUrl="/api/assets/logos/gracia.png" />);
}

beforeEach(() => {
  pathname.value = '/web';
});

describe('PublicNavBar', () => {
  it('renderiza la marca, los enlaces reales y el toggle sin backdrop-blur', () => {
    const { container } = renderNavBar();

    expect(screen.getByText('Iglesia Gracia')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/web');
    expect(screen.getByRole('link', { name: 'Prédicas' })).toHaveAttribute(
      'href',
      '/web/predicas',
    );
    expect(screen.getByRole('link', { name: 'Eventos' })).toHaveAttribute(
      'href',
      '/web/eventos',
    );
    expect(screen.getByRole('link', { name: 'Blog' })).toHaveAttribute('href', '/web/blog');
    expect(screen.getByRole('link', { name: 'Proyectos' })).toHaveAttribute(
      'href',
      '/web/proyectos',
    );
    expect(screen.getByRole('link', { name: 'Sedes' })).toHaveAttribute('href', '/web#sedes');
    expect(screen.getByRole('link', { name: 'Ofrendar' })).toHaveAttribute('href', '/web/ofrendar');
    expect(screen.getAllByRole('button', { name: /Tema .*(activo|activa)/ })).toHaveLength(1);
    expect(container.innerHTML).not.toContain('backdrop-blur');
  });

  it('marca el enlace activo según la ruta real', () => {
    renderNavBar();

    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page');
    expect(
      screen.getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page'),
    ).toHaveLength(1);
  });

  it('marca Prédicas en las rutas de prédicas y Sedes en una sede', () => {
    const { rerender } = renderNavBar();

    pathname.value = '/web/predicas';
    rerender(
      <PublicNavBar name="Iglesia Gracia" logoUrl="/api/assets/logos/gracia.png" />,
    );
    expect(screen.getByRole('link', { name: 'Prédicas' })).toHaveAttribute('aria-current', 'page');

    pathname.value = '/web/templo-principal';
    rerender(
      <PublicNavBar name="Iglesia Gracia" logoUrl="/api/assets/logos/gracia.png" />,
    );
    expect(screen.getByRole('link', { name: 'Sedes' })).toHaveAttribute('aria-current', 'page');

    pathname.value = '/web/ofrendar';
    rerender(
      <PublicNavBar name="Iglesia Gracia" logoUrl="/api/assets/logos/gracia.png" />,
    );
    expect(screen.getByRole('link', { name: 'Ofrendar' })).toHaveAttribute('aria-current', 'page');
  });

  it('todos los enlaces y controles visibles tienen target de al menos 44 px', () => {
    const { container } = renderNavBar();
    const nav = screen.getByRole('navigation', { name: 'Navegación del sitio' });

    for (const link of within(nav).getAllByRole('link')) {
      expect(link.className).toContain('min-h-11');
    }
    for (const button of container.querySelectorAll('button[aria-label], button[aria-expanded]')) {
      expect(button.className).toMatch(/(min-h-11|h-11)/);
    }
  });

  it('abre el menú móvil con el disparador y lo cierra con la X, al navegar y con Escape', () => {
    renderNavBar();

    expect(screen.queryByRole('dialog')).toBeNull();

    const trigger = screen.getByRole('button', { name: 'Abrir menú de navegación' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('button', { name: /Tema .*(activo|activa)/ })).toHaveLength(2);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeVisible();
    expect(within(dialog).getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/web');
    expect(within(dialog).getByRole('link', { name: 'Ofrendar' })).toHaveAttribute(
      'href',
      '/web/ofrendar',
    );

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar panel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('cierra el menú al pulsar Escape', () => {
    renderNavBar();

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de navegación' }));
    expect(screen.getByRole('dialog')).toBeVisible();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('navega al destino al pulsar un enlace del menú móvil y se cierra', () => {
    renderNavBar();

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de navegación' }));
    const dialog = screen.getByRole('dialog');

    fireEvent.click(within(dialog).getByRole('link', { name: 'Eventos' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('link', { name: 'Eventos' })).toHaveAttribute(
      'href',
      '/web/eventos',
    );
  });
});
