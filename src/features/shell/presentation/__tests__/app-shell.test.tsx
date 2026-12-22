import { readFileSync } from 'node:fs';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ActiveScope } from '../../domain/active-scope';
import { AppShell } from '../app-shell';
import { NAV_ITEMS } from '../nav-items';

vi.mock('next/navigation', () => ({ usePathname: () => '/admin/sedes/central' }));
vi.mock('@/features/auth/actions/auth-actions', () => ({ signOutAction: vi.fn() }));
vi.mock('../../actions/set-active-scope-action', () => ({
  setActiveScopeAction: vi.fn(),
}));

const globalScope: ActiveScope = { kind: 'global' };
const sede: ActiveScope = { kind: 'sede', slug: 'sede-a', sedeId: 'sede-1', name: 'Sede A' };

function renderShell() {
  return render(
    <AppShell
      churchName="Iglesia Gracia"
      logoUrl={null}
      userName="Luis Gómez"
      scope={sede}
      allowedScopes={[globalScope, sede]}
    >
      <p>Contenido de la sección</p>
    </AppShell>,
  );
}

describe('AppShell', () => {
  it('el skip link es el primer foco y lleva al main real', () => {
    const { container } = renderShell();
    const focusable = 'a[href], button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const first = container.querySelector(focusable);

    expect(first).toHaveAttribute('href', '#contenido-principal');
    expect(first).toHaveTextContent('Saltar al contenido principal');
    expect(container.querySelector('main')).toHaveAttribute('id', 'contenido-principal');
    expect(container.querySelector('main')).toHaveAttribute('tabindex', '-1');
    expect(screen.getByText('Contenido de la sección')).toBeVisible();
  });

  it('no renderiza NavBar en admin; sidebar y drawer son la única navegación', () => {
    const { container } = renderShell();
    const header = container.querySelector('header');
    expect(header).not.toBeNull();
    // D-068: la barra superior admin no duplica navegación horizontal (sin enlaces de nav).
    expect(within(header as HTMLElement).queryByRole('navigation', { name: 'Navegación superior' })).toBeNull();
    expect(within(header as HTMLElement).queryAllByRole('link')).toHaveLength(0);

    const mobile = screen.getAllByRole('navigation', { name: 'Navegación principal' });
    expect(mobile.length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('button', { name: 'Abrir menú de navegación' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Menú de usuario de Luis Gómez' })).toBeVisible();
    within(screen.getByRole('navigation', { name: 'Migas de pan' })).getByText('Panel');

    const expected = NAV_ITEMS.map((item) => item.href);
    // Sidebar persistente (escritorio): misma fuente de destinos, sin divergencia.
    const side = mobile[0];
    expect(within(side).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
      expected,
    );
    // Drawer móvil: mismo inventario al abrirse, con cierre de sesión como acción aparte.
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de navegación' }));
    const drawer = screen.getByRole('dialog', { name: 'Menú de navegación' });
    const drawerNav = within(drawer).getByRole('navigation', { name: 'Navegación del menú' });
    const drawerLinks = within(drawerNav).getAllByRole('link');
    expect(drawerLinks.map((link) => link.getAttribute('href'))).toEqual(expected);
    expect(within(drawer).getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
  });

  it('conserva el selector de ámbito con los ámbitos permitidos', () => {
    renderShell();
    expect(screen.getAllByLabelText('Ámbito activo').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('option', { name: 'Sede A' }).length).toBeGreaterThanOrEqual(2);
  });
});

describe('continuidad visual', () => {
  it('no usa ViewTransition en el shell: prioriza foco y accesibilidad (D-066)', () => {
    const files = ['app-shell.tsx', 'app-bar.tsx', 'nav-bar.tsx', 'nav-drawer.tsx', 'user-menu.tsx'];
    for (const file of files) {
      const source = readFileSync(`${__dirname}/../${file}`, 'utf8');
      expect(source).not.toMatch(/startViewTransition|view-transition-name/);
    }
  });
});
