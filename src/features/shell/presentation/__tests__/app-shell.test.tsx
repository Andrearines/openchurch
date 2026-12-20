import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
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

  it('compone barra horizontal, sidebar, nav móvil, drawer y migas sin destinos divergentes', () => {
    renderShell();
    const top = screen.getByRole('navigation', { name: 'Navegación superior' });
    const mobile = screen.getAllByRole('navigation', { name: 'Navegación principal' });
    const [side] = mobile;
    const crumbs = screen.getByRole('navigation', { name: 'Migas de pan' });

    expect(mobile.length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('button', { name: 'Abrir menú de navegación' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Menú de usuario de Luis Gómez' })).toBeVisible();
    within(crumbs).getByText('Panel');

    const expected = NAV_ITEMS.map((item) => item.href);
    for (const nav of [top, side]) {
      expect(within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
        expected,
      );
    }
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
