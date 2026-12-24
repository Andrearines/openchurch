import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_STORAGE_KEY, THEME_SWITCHING_ATTRIBUTE } from '@/components/ui/theme';
import type { ActiveScope } from '../../domain/active-scope';
import { AppBar } from '../app-bar';

const action = vi.hoisted(() => ({ signOutAction: vi.fn(), setActiveScopeAction: vi.fn() }));
vi.mock('@/features/auth/actions/auth-actions', () => ({ signOutAction: action.signOutAction }));
vi.mock('../../actions/set-active-scope-action', () => ({
  setActiveScopeAction: action.setActiveScopeAction,
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/admin/panel' }));

const globalScope: ActiveScope = { kind: 'global' };
const sede: ActiveScope = { kind: 'sede', slug: 'sede-a', sedeId: 'sede-1', name: 'Sede A' };

function renderAppBar() {
  return render(
    <AppBar
      churchName="Iglesia Gracia"
      logoUrl={null}
      userName="Luis Gómez"
      scope={globalScope}
      allowedScopes={[globalScope, sede]}
    />,
  );
}

function openUserMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'Menú de usuario de Luis Gómez' }));
}

beforeEach(() => {
  action.setActiveScopeAction.mockReset();
  action.setActiveScopeAction.mockResolvedValue({ ok: true });
  localStorage.clear();
  const root = document.documentElement;
  root.removeAttribute('data-theme');
  root.removeAttribute(THEME_SWITCHING_ATTRIBUTE);
  root.style.colorScheme = '';
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AppBar con ThemeToggle', () => {
  it('conserva marca, usuario, ámbito y logout (vía menú de usuario)', () => {
    renderAppBar();

    expect(screen.getByText('Iglesia Gracia')).toBeVisible();
    expect(screen.getByText('Luis Gómez')).toBeVisible();
    const scopeSelect = screen.getByLabelText('Ámbito activo');
    expect(scopeSelect).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Sede A' })).toBeVisible();
    fireEvent.change(scopeSelect, { target: { value: 'sede-a' } });
    expect(action.setActiveScopeAction).toHaveBeenCalledWith('sede-a', '/admin/panel');

    openUserMenu();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
  });

  it('usa UserAvatar y el icono de salida sin ocultar nombre, ámbito ni marca', () => {
    const { container } = renderAppBar();

    expect(screen.getByText('Iglesia Gracia')).toBeVisible();
    expect(screen.getByText('Luis Gómez')).toBeVisible();
    expect(screen.getByLabelText('Ámbito activo')).toBeVisible();
    expect(container.querySelector('svg.lucide-church')).not.toBeNull();
    expect(container.querySelector('svg.lucide-user-round')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('svg.lucide-moon')).not.toBeNull();
    openUserMenu();
    const logout = screen.getByRole('button', { name: 'Cerrar sesión' });
    expect(logout.querySelector('svg.lucide-log-out')).toHaveAttribute('aria-hidden', 'true');
    expect(logout).toHaveTextContent('Cerrar sesión');
    expect(container.querySelector('svg.lucide-user-round')?.parentElement?.textContent).toBe('');
  });

  it('ofrece un toggle accesible de 44 px que cambia y persiste el tema', async () => {
    document.documentElement.setAttribute('data-theme', 'light');
    renderAppBar();

    const toggle = screen.getByRole('button', { name: 'Tema claro activo. Cambiar a tema oscuro' });
    expect(toggle.className).toContain('h-11 w-11');
    fireEvent.click(toggle);

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement).toHaveAttribute(THEME_SWITCHING_ATTRIBUTE);
    await waitFor(() =>
      expect(document.documentElement).not.toHaveAttribute(THEME_SWITCHING_ATTRIBUTE),
    );
  });

  it('permite envolver los controles en pantallas estrechas sin recortarlos', () => {
    const { container } = renderAppBar();

    const header = container.querySelector('header');
    expect(header?.className).toContain('flex-wrap');
    expect(header?.className).not.toContain('overflow-hidden');
    expect(screen.getByLabelText('Ámbito activo').className).toContain('min-h-11');
    expect(screen.getByRole('button', { name: 'Tema claro activo. Cambiar a tema oscuro' }).className).toContain('h-11 w-11');
    openUserMenu();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' }).className).toContain('min-h-11');
  });

  it('no renderiza la NavBar horizontal: solo marca, ámbito, tema y menú de usuario', () => {
    renderAppBar();

    // D-068: cero enlaces de navegación en la barra superior de admin.
    expect(screen.queryByRole('navigation', { name: 'Navegación superior' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Panel' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Sedes' })).toBeNull();

    // Controles que sí permanecen en el AppBar.
    expect(screen.getByRole('button', { name: 'Abrir menú de navegación' })).toBeVisible();
    expect(screen.getByLabelText('Ámbito activo')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Tema claro activo. Cambiar a tema oscuro' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Menú de usuario de Luis Gómez' })).toBeVisible();
  });
});
