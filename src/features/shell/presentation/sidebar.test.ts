import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NAV_ITEMS } from './nav-items';
import { Sidebar } from './sidebar';

vi.mock('next/navigation', () => ({ usePathname: () => '/admin/panel' }));

describe('Sidebar', () => {
  it('muestra las secciones globales, incluida Sedes, y marca la activa', () => {
    render(createElement(Sidebar, { churchName: 'Iglesia Gracia', logoUrl: null }));

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(10);
    expect(screen.getByRole('link', { name: 'Panel' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Donaciones' })).toHaveAttribute(
      'href',
      '/admin/donaciones',
    );
    expect(screen.getByRole('link', { name: 'Cuentas' })).toHaveAttribute(
      'href',
      '/admin/cuentas',
    );
    expect(screen.getByRole('link', { name: 'Personalizar' })).toHaveAttribute(
      'href',
      '/admin/personalizar',
    );
    expect(screen.getByText('Iglesia Gracia')).toBeVisible();
  });

  it('conserva etiquetas, rutas, orden y aria-current de NAV_ITEMS con iconos Lucide', () => {
    const { container } = render(createElement(Sidebar, { churchName: 'Iglesia Gracia', logoUrl: null }));

    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(NAV_ITEMS.map((item) => item.label));
    expect(links.map((link) => link.getAttribute('href'))).toEqual(NAV_ITEMS.map((item) => item.href));
    expect(links.filter((link) => link.getAttribute('aria-current') === 'page')).toHaveLength(1);
    expect(container.querySelectorAll('nav svg[class*="lucide-"]')).toHaveLength(NAV_ITEMS.length);
    expect(container.querySelector('nav svg')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('nav svg')?.getAttribute('class')).toMatch(/^lucide lucide-/);
  });

  it('usa el nombre real de la iglesia como marca', () => {
    render(createElement(Sidebar, { churchName: 'Comunidad del Valle', logoUrl: null }));
    expect(screen.getByText('Comunidad del Valle')).toBeVisible();
  });
});
