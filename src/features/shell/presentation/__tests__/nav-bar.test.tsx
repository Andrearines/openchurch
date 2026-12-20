import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NAV_ITEMS } from '../nav-items';
import { NavBar } from '../nav-bar';

const pathname = vi.hoisted(() => ({ value: '/admin/sedes/central' as string | null }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.value }));

beforeEach(() => {
  pathname.value = '/admin/sedes/central';
});

describe('NavBar horizontal', () => {
  it('consume NAV_ITEMS con el mismo orden, rutas, iconos y targets que el sidebar', () => {
    const { container } = render(<NavBar />);
    const nav = screen.getByRole('navigation', { name: 'Navegación superior' });
    expect(nav.className).toContain('md:flex');
    expect(nav.className).toContain('min-w-0');
    expect(nav.querySelector('ul')?.className).toContain('overflow-x-auto');
    expect(nav.className).not.toContain('overflow-hidden');

    const links = within(nav).getAllByRole('link');
    expect(links).toHaveLength(NAV_ITEMS.length);
    expect(links.map((link) => link.textContent)).toEqual(NAV_ITEMS.map((item) => item.label));
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      NAV_ITEMS.map((item) => item.href),
    );
    for (const link of links) expect(link.className).toContain('min-h-11');
    expect(container.querySelectorAll('nav svg[class*="lucide-"]')).toHaveLength(NAV_ITEMS.length);
    expect(container.querySelector('nav svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('marca un único activo desde la misma función compartida, también en deep-links', () => {
    render(<NavBar />);
    const nav = screen.getByRole('navigation', { name: 'Navegación superior' });
    expect(within(nav).getByRole('link', { name: 'Sedes' })).toHaveAttribute('aria-current', 'page');
    expect(
      within(nav).getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page'),
    ).toHaveLength(1);
  });

  it('no marca ningún destino cuando no hay ruta disponible', () => {
    pathname.value = null;
    render(<NavBar />);
    const nav = screen.getByRole('navigation', { name: 'Navegación superior' });
    expect(
      within(nav).getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page'),
    ).toHaveLength(0);
  });
});
