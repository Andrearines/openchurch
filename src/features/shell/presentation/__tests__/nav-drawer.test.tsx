import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActiveScope } from '../../domain/active-scope';
import { NAV_ITEMS } from '../nav-items';
import { NavDrawer } from '../nav-drawer';

const pathname = vi.hoisted(() => ({ value: '/admin/eventos/nuevo' as string | null }));
const action = vi.hoisted(() => ({ setActiveScopeAction: vi.fn() }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.value }));
vi.mock('../../actions/set-active-scope-action', () => ({
  setActiveScopeAction: action.setActiveScopeAction,
}));

const globalScope: ActiveScope = { kind: 'global' };
const sede: ActiveScope = { kind: 'sede', slug: 'sede-a', sedeId: 'sede-1', name: 'Sede A' };

beforeEach(() => {
  pathname.value = '/admin/eventos/nuevo';
  vi.clearAllMocks();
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
    expect(action.setActiveScopeAction).toHaveBeenCalledWith('sede-a');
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
});
