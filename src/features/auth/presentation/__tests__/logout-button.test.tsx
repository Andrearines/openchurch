import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LogoutButton } from '../logout-button';

const action = vi.hoisted(() => ({ signOutAction: vi.fn() }));
vi.mock('../../actions/auth-actions', () => ({ signOutAction: action.signOutAction }));

describe('LogoutButton', () => {
  it('conserva la acción, el icono y el nombre accesible por defecto', async () => {
    render(<LogoutButton />);
    const button = screen.getByRole('button', { name: 'Cerrar sesión' });

    expect(button.className).toContain('text-label-sm');
    expect(button.className).toContain('min-h-11');
    expect(button.querySelector('svg.lucide-log-out')).toHaveAttribute('aria-hidden', 'true');
    fireEvent.click(button);
    await waitFor(() => expect(action.signOutAction).toHaveBeenCalled());
  });

  it('acepta clases de integración para el menú de usuario sin cambiar la acción', () => {
    const { container } = render(<LogoutButton className="min-h-11 w-full justify-start text-label-sm" />);
    const button = screen.getByRole('button', { name: 'Cerrar sesión' });

    expect(button.className).toContain('w-full');
    expect(button.className).toContain('justify-start');
    expect(container.querySelector('form')?.className).toContain('w-full');
    expect(button.querySelector('svg.lucide-log-out')).not.toBeNull();
  });
});
