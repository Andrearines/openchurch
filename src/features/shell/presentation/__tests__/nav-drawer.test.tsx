import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveScope } from '../../domain/active-scope';
import { NAV_ITEMS } from '../nav-items';
import { NavDrawer } from '../nav-drawer';

const pathname = vi.hoisted(() => ({ value: '/admin/eventos/nuevo' as string | null }));
const scopeAction = vi.hoisted(() => ({ setActiveScopeAction: vi.fn() }));
const logoutAction = vi.hoisted(() => ({ signOutAction: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.value }));
vi.mock('../../actions/set-active-scope-action', () => ({
  setActiveScopeAction: scopeAction.setActiveScopeAction,
}));
vi.mock('@/features/auth/actions/auth-actions', () => ({
  signOutAction: logoutAction.signOutAction,
}));

const globalScope: ActiveScope = { kind: 'global' };
const sede: ActiveScope = { kind: 'sede', slug: 'sede-a', sedeId: 'sede-1', name: 'Sede A' };

beforeEach(() => {
  pathname.value = '/admin/eventos/nuevo';
  vi.clearAllMocks();
  scopeAction.setActiveScopeAction.mockResolvedValue({ ok: true });
});

function openDrawer() {
  const trigger = screen.getByRole('button', { name: 'Abrir menú de navegación' });
  trigger.focus();
  fireEvent.click(trigger);
  return { trigger, panel: screen.getByRole('dialog', { name: 'Menú de navegación' }) };
}

describe('NavDrawer móvil', () => {
  it('el disparador es de 44 px, solo móvil y anuncia su estado', () => {
    render(<NavDrawer scope={globalScope} allowedScopes={[globalScope, sede]} />);
    const trigger = screen.getByRole('button', { name: 'Abrir menú de navegación' });

    expect(trigger.className).toContain('h-11 w-11');
    expect(trigger.className).toContain('md:hidden');
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('muestra los mismos destinos, iconos y activo que la barra y el sidebar', () => {
    render(<NavDrawer scope={globalScope} allowedScopes={[globalScope, sede]} />);
    openDrawer();
    const panel = screen.getByRole('dialog', { name: 'Menú de navegación' });
    const nav = within(panel).getByRole('navigation', { name: 'Navegación del menú' });
    const links = within(nav).getAllByRole('link');

    expect(links.map((link) => link.textContent)).toEqual(NAV_ITEMS.map((item) => item.label));
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      NAV_ITEMS.map((item) => item.href),
    );
    expect(within(nav).getByRole('link', { name: 'Eventos' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    for (const link of links) expect(link.className).toContain('min-h-11');
    expect(panel.querySelectorAll('nav svg[class*="lucide-"]')).toHaveLength(NAV_ITEMS.length);
    expect(within(panel).getByLabelText('Ámbito activo').className).toContain('min-h-11');
    fireEvent.change(within(panel).getByLabelText('Ámbito activo'), { target: { value: 'sede-a' } });
    expect(scopeAction.setActiveScopeAction).toHaveBeenCalledWith('sede-a', '/admin/eventos/nuevo');
  });

  it('cierra con botón, con Escape y con el overlay, devolviendo el foco al disparador', () => {
    render(<NavDrawer scope={globalScope} allowedScopes={[globalScope, sede]} />);

    const first = openDrawer();
    expect(first.panel.contains(document.activeElement)).toBe(true);
    fireEvent.click(within(first.panel).getByRole('button', { name: 'Cerrar panel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(first.trigger).toHaveFocus();

    const second = openDrawer();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(second.trigger).toHaveFocus();

    const third = openDrawer();
    const overlay = third.panel.parentElement?.querySelector('[aria-hidden="true"]');
    expect(overlay).not.toBeNull();
    fireEvent.click(overlay as Element);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(third.trigger).toHaveFocus();
  });

  it('al pulsar un destino se cierra para no tapar la página destino', () => {
    render(<NavDrawer scope={globalScope} allowedScopes={[globalScope, sede]} />);
    const { panel } = openDrawer();

    fireEvent.click(within(panel).getByRole('link', { name: 'Panel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  describe('Cierre de sesión en el drawer (D-069)', () => {
    it('renderiza LogOut con etiqueta visible, target 44 px, sin estado activo y fuera del nav de destinos', () => {
      render(<NavDrawer scope={globalScope} allowedScopes={[globalScope, sede]} />);
      const panel = openDrawer().panel;

      const nav = within(panel).getByRole('navigation', { name: 'Navegación del menú' });
      const logout = within(panel).getByRole('button', { name: 'Cerrar sesión' });
      // Es una acción aparte, no un destino dentro del nav de navegación.
      expect(nav.contains(logout)).toBe(false);
      expect(logout.querySelector('svg.lucide-log-out')).toHaveAttribute('aria-hidden', 'true');
      expect(logout).toHaveTextContent('Cerrar sesión');
      expect(logout.className).toContain('min-h-11');
      expect(logout).not.toHaveAttribute('aria-current');
      // icono + etiqueta, sin hueco vacío ni solo-icono
      expect(logout.querySelectorAll('svg')).toHaveLength(1);
    });

    it('al pulsar cierra sesión, invoca la acción existente y cierra el drawer', () => {
      render(<NavDrawer scope={globalScope} allowedScopes={[globalScope, sede]} />);
      const { panel } = openDrawer();

      const logout = within(panel).getByRole('button', { name: 'Cerrar sesión' });
      fireEvent.click(logout);

      expect(logoutAction.signOutAction).toHaveBeenCalled();
      expect(screen.queryByRole('dialog', { name: 'Menú de navegación' })).toBeNull();
    });
  });
});
