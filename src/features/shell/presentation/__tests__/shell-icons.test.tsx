import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveScope } from '../../domain/active-scope';
import { AppBar } from '../app-bar';
import { BrandMark } from '../brand-mark';
import { MobileNav } from '../mobile-nav';
import { NAV_ITEMS } from '../nav-items';
import { Sidebar } from '../sidebar';

const action = vi.hoisted(() => ({ setActiveScopeAction: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => '/admin/sedes' }));
vi.mock('../../actions/set-active-scope-action', () => ({
  setActiveScopeAction: action.setActiveScopeAction,
}));
vi.mock('@/features/auth/actions/auth-actions', () => ({ signOutAction: vi.fn() }));

const globalScope: ActiveScope = { kind: 'global' };
const sede: ActiveScope = { kind: 'sede', slug: 'sede-a', sedeId: 'sede-1', name: 'Sede A' };

beforeEach(() => {
  vi.resetAllMocks();
  action.setActiveScopeAction.mockResolvedValue({ ok: true });
});

describe('marca sin logo', () => {
  it('muestra Church de Lucide y conserva el nombre accesible de la iglesia', () => {
    const { container } = render(<BrandMark name="Iglesia Gracia" logoUrl={null} />);

    expect(container.querySelector('svg.lucide-church')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Iglesia Gracia')).toBeVisible();
    expect(screen.getByText('Iglesia Gracia')).toHaveAttribute('title', 'Iglesia Gracia');
    expect(container.querySelector('span[aria-hidden="true"]')?.textContent).toBe('');
  });

  it('conserva el logo real cuando existe, sin sustituirlo por el icono', () => {
    const { container } = render(
      <BrandMark name="Iglesia Gracia" logoUrl="/api/assets/logos/gracia.png" />,
    );

    expect(container.querySelector('img')).toHaveAttribute('src', '/api/assets/logos/gracia.png');
    expect(container.querySelector('svg.lucide-church')).toBeNull();
    expect(screen.getByText('Iglesia Gracia')).toBeVisible();
  });
});

describe('MobileNav con iconos', () => {
  it('mantiene etiquetas, rutas, orden, aria-current y targets de 44 px', () => {
    const { container } = render(
      <MobileNav scope={globalScope} allowedScopes={[globalScope, sede]} />,
    );

    const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
    expect(nav.className).toContain('overflow-x-auto');
    expect(nav.className).not.toContain('overflow-hidden');
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(NAV_ITEMS.length);
    expect(links.map((link) => link.textContent)).toEqual(NAV_ITEMS.map((item) => item.label));
    expect(links.map((link) => link.getAttribute('href'))).toEqual(NAV_ITEMS.map((item) => item.href));
    expect(screen.getByRole('link', { name: 'Sedes' })).toHaveAttribute('aria-current', 'page');
    expect(links.filter((link) => link.getAttribute('aria-current') === 'page')).toHaveLength(1);
    for (const link of links) expect(link.className).toContain('min-h-11');
    expect(container.querySelectorAll('nav svg[class*="lucide-"]')).toHaveLength(NAV_ITEMS.length);
    expect(container.querySelector('nav svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('el selector de ámbito móvil mide 44 px y sigue invocando la acción real', () => {
    render(<MobileNav scope={globalScope} allowedScopes={[globalScope, sede]} />);

    const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
    const selectors = screen.getAllByLabelText('Ámbito activo');
    expect(selectors).toHaveLength(1);
    const select = selectors[0];
    expect(nav.querySelector('select')).toBe(select);
    expect(select).toHaveValue('');
    expect(select.className).toContain('min-h-11');
    expect(screen.getByRole('option', { name: 'Sede A' })).toBeVisible();

    fireEvent.change(select, { target: { value: 'sede-a' } });
    expect(action.setActiveScopeAction).toHaveBeenCalledWith('sede-a', '/admin/sedes');
  });
});

describe('contratos responsive del shell heredado', () => {
  it('mantiene la composición para 320/768/1440 sin ocultar ni recortar controles', () => {
    const { container: mobile } = render(
      <MobileNav scope={globalScope} allowedScopes={[globalScope, sede]} />,
    );
    expect(mobile.querySelector('nav')?.className).toContain('md:hidden');
    expect(mobile.querySelector('nav')?.className).toContain('overflow-x-auto');

    const { container: sidebar } = render(
      <Sidebar churchName="Iglesia Gracia" logoUrl={null} />,
    );
    expect(sidebar.querySelector('aside')?.className).toContain('md:flex');
    expect(sidebar.querySelector('aside')?.className).toContain('hidden');

    const { container: bar } = render(
      <AppBar
        churchName="Iglesia Gracia"
        logoUrl={null}
        userName="Luis Gómez"
        scope={globalScope}
        allowedScopes={[globalScope, sede]}
      />,
    );
    expect(bar.querySelector('header')?.className).toContain('flex-wrap');
    expect(bar.querySelector('header')?.className).not.toContain('overflow-hidden');
    expect(bar.querySelector('header')?.className).toContain('min-w-0');
    expect(bar.querySelector('select')?.className).toContain('min-h-11');
    expect(bar.querySelector('header button')?.className).toContain('h-11 w-11');
  });
});
