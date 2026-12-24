import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_STORAGE_KEY } from '@/components/ui/theme';
import { UserMenu } from '../user-menu';

const action = vi.hoisted(() => ({ signOutAction: vi.fn() }));
vi.mock('@/features/auth/actions/auth-actions', () => ({ signOutAction: action.signOutAction }));

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

function openMenu() {
  const trigger = screen.getByRole('button', { name: 'Menú de usuario de Luis Gómez' });
  trigger.focus();
  fireEvent.click(trigger);
  return { trigger, panel: screen.getByRole('dialog', { name: 'Menú de usuario' }) };
}

describe('UserMenu', () => {
  it('muestra el avatar UserRound y el nombre real antes de abrirse', () => {
    const { container } = render(<UserMenu userName="Luis Gómez" />);
    const trigger = screen.getByRole('button', { name: 'Menú de usuario de Luis Gómez' });

    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger.className).toContain('min-h-11');
    expect(screen.getByText('Luis Gómez')).toBeVisible();
    expect(container.querySelector('svg.lucide-user-round')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('abre con teclado, coloca el foco dentro y lo devuelve al disparador con Escape', () => {
    render(<UserMenu userName="Luis Gómez" />);
    const { trigger, panel } = openMenu();

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(panel.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('recorre sus acciones con Tab sin salirse del menú', () => {
    render(<UserMenu userName="Luis Gómez" />);
    openMenu();
    const panel = screen.getByRole('dialog', { name: 'Menú de usuario' });
    const theme = within(panel).getByRole('button', {
      name: 'Tema claro activo. Cambiar a tema oscuro',
    });
    const logout = within(panel).getByRole('button', { name: 'Cerrar sesión' });

    theme.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(logout).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(theme).toHaveFocus();
  });

  it('cambia y persiste el tema desde el menú', () => {
    render(<UserMenu userName="Luis Gómez" />);
    const { panel } = openMenu();

    fireEvent.click(
      within(panel).getByRole('button', { name: 'Tema claro activo. Cambiar a tema oscuro' }),
    );
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('cierra sesión con la acción existente, cierra el menú, sin estado activo y target 44 px', async () => {
    render(<UserMenu userName="Luis Gómez" />);
    const { panel } = openMenu();

    expect(panel.className).toContain('transition-[opacity,transform]');
    expect(panel.className).toContain('motion-reduce:transition-none');
    expect(panel.className).not.toContain('transition-all');

    const logout = within(panel).getByRole('button', { name: 'Cerrar sesión' });
    expect(logout.className).toContain('min-h-11');
    expect(logout).not.toHaveAttribute('aria-current');
    expect(logout.querySelector('svg.lucide-log-out')).toHaveAttribute('aria-hidden', 'true');
    expect(logout).toHaveTextContent('Cerrar sesión');
    expect(within(panel).getByRole('button', { name: /Tema/ }).className).toContain('h-11 w-11');
    fireEvent.click(logout);
    await waitFor(() => expect(action.signOutAction).toHaveBeenCalled());
    expect(screen.queryByRole('dialog', { name: 'Menú de usuario' })).toBeNull();
  });
});
