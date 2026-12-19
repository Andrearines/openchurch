import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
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

  it('usa el nombre real de la iglesia como marca', () => {
    render(createElement(Sidebar, { churchName: 'Comunidad del Valle', logoUrl: null }));
    expect(screen.getByText('Comunidad del Valle')).toBeVisible();
  });
});
