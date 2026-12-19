import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NAV_ITEMS } from '../nav-items';
import { Sidebar } from '../sidebar';

vi.mock('next/navigation', () => ({ usePathname: () => '/admin/sedes' }));

describe('navegación a Sedes', () => {
  it('incluye el enlace /admin/sedes en los items del shell', () => {
    expect(NAV_ITEMS.find((item) => item.label === 'Sedes')?.href).toBe('/admin/sedes');
  });

  it('marca Sedes como activo en la ruta del listado', () => {
    render(createElement(Sidebar, { churchName: 'Iglesia Gracia', logoUrl: null }));

    const link = screen.getByRole('link', { name: 'Sedes' });
    expect(link).toHaveAttribute('href', '/admin/sedes');
    expect(link).toHaveAttribute('aria-current', 'page');
  });
});
