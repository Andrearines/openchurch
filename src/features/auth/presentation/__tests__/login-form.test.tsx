import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LoginForm } from '../login-form';

const action = vi.hoisted(() => ({ signInAction: vi.fn() }));

vi.mock('../../actions/auth-actions', () => ({ signInAction: action.signInAction }));

describe('LoginForm', () => {
  it('ofrece solo correo y contraseña, sin registro público', () => {
    action.signInAction.mockResolvedValue({ error: null });
    render(<LoginForm />);

    expect(screen.getByLabelText('Correo electrónico')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
    expect(screen.queryByText(/crear cuenta|registro|regístrate/i)).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('usa la paleta Hearth en superficie, inputs y botón', () => {
    action.signInAction.mockResolvedValue({ error: null });
    render(<LoginForm />);

    expect(screen.getByLabelText('Correo electrónico').className).toContain('bg-surface-2');
    expect(screen.getByLabelText('Correo electrónico').className).toContain('focus:border-primary');
    expect(screen.getByRole('button', { name: 'Iniciar sesión' }).className).toContain('bg-primary');
  });

  it('muestra el error genérico en línea cuando fallan las credenciales', async () => {
    action.signInAction.mockResolvedValue({ error: 'Correo o contraseña incorrectos' });
    render(<LoginForm />);

    fireEvent.submit(screen.getByRole('button', { name: 'Iniciar sesión' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos');
  });
});
