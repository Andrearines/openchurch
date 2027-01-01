import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

  it('muestra el error genérico en línea cuando fallan las credenciales y conserva lo escrito', async () => {
    action.signInAction.mockResolvedValue({ error: 'Correo o contraseña incorrectos' });
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'admin@gracia.org' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave-incorrecta' } });

    fireEvent.submit(screen.getByRole('button', { name: 'Iniciar sesión' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos');
    expect(screen.getByLabelText('Correo electrónico')).toHaveValue('admin@gracia.org');
    expect(screen.getByLabelText('Contraseña')).toHaveValue('clave-incorrecta');
  });

  it('revela y oculta la contraseña con un control accesible', () => {
    action.signInAction.mockResolvedValue({ error: null });
    render(<LoginForm />);

    const password = screen.getByLabelText('Contraseña');
    expect(password).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Ocultar contraseña' })).toBeVisible();
  });

  it('envía solo correo y contraseña, sin alterar el contrato de la acción', async () => {
    const capture: { formData: FormData | null } = { formData: null };
    action.signInAction.mockImplementation(async (_previous: unknown, formData: FormData) => {
      capture.formData = formData;
      return { error: null };
    });
    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'admin@gracia.org' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'secreto123' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Iniciar sesión' }).closest('form')!);
    await waitFor(() => expect(capture.formData).not.toBeNull());

    expect(capture.formData?.get('email')).toBe('admin@gracia.org');
    expect(capture.formData?.get('password')).toBe('secreto123');
  });

  it('anuncia el estado pendiente sin fingir un éxito que no ocurrió', async () => {
    let resolve!: (value: { error: string | null }) => void;
    action.signInAction.mockImplementation(
      () => new Promise<{ error: string | null }>((done) => { resolve = done; }),
    );
    render(<LoginForm />);

    fireEvent.submit(screen.getByRole('button', { name: 'Iniciar sesión' }).closest('form')!);

    expect(await screen.findByRole('button', { name: 'Entrando…' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(screen.queryByText(/sesión iniciada|acceso correcto|éxito/i)).toBeNull();

    resolve({ error: null });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible(),
    );
  });
});
