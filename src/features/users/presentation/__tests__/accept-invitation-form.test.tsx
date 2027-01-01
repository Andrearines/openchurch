import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AcceptInvitationForm } from '../accept-invitation-form';

const action = vi.hoisted(() => ({ acceptInvitationAction: vi.fn() }));

vi.mock('../../actions/user-actions', () => ({
  acceptInvitationAction: action.acceptInvitationAction,
}));

describe('AcceptInvitationForm', () => {
  it('pide contraseña y confirmación sin ofrecer registro', () => {
    action.acceptInvitationAction.mockResolvedValue({ error: null });
    render(<AcceptInvitationForm token="tok" name="María" email="maria@gracia.org" />);

    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Confirmar contraseña')).toBeVisible();
    expect(screen.getByText(/Activando la cuenta de María/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Activar mi cuenta' })).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('muestra en línea el error de invitación no disponible', async () => {
    action.acceptInvitationAction.mockResolvedValue({
      error: 'Esta invitación ya no está disponible',
    });
    render(<AcceptInvitationForm token="tok" name="María" email="maria@gracia.org" />);

    fireEvent.submit(screen.getByRole('button', { name: 'Activar mi cuenta' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esta invitación ya no está disponible',
    );
  });

  it('revela ambas contraseñas con nombres accesibles distintos', () => {
    action.acceptInvitationAction.mockResolvedValue({ error: null });
    render(<AcceptInvitationForm token="tok" name="María" email="maria@gracia.org" />);

    const password = screen.getByLabelText('Contraseña');
    const confirmation = screen.getByLabelText('Confirmar contraseña');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar confirmación de contraseña' }));

    expect(password).toHaveAttribute('type', 'text');
    expect(confirmation).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Ocultar confirmación de contraseña' })).toBeVisible();
  });

  it('conserva token y contraseñas en el contrato de la acción', async () => {
    const capture: { formData: FormData | null } = { formData: null };
    action.acceptInvitationAction.mockImplementation(async (_previous: unknown, formData: FormData) => {
      capture.formData = formData;
      return { error: null };
    });
    render(<AcceptInvitationForm token="tok-secreto" name="María" email="maria@gracia.org" />);

    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
      target: { value: 'clave1234' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Activar mi cuenta' }).closest('form')!);
    await waitFor(() => expect(capture.formData).not.toBeNull());

    expect(capture.formData?.get('token')).toBe('tok-secreto');
    expect(capture.formData?.get('password')).toBe('clave1234');
    expect(capture.formData?.get('passwordConfirm')).toBe('clave1234');
  });

  it('muestra pending honesto mientras activa la cuenta', async () => {
    let resolve!: (value: { error: string | null }) => void;
    action.acceptInvitationAction.mockImplementation(
      () => new Promise<{ error: string | null }>((done) => { resolve = done; }),
    );
    render(<AcceptInvitationForm token="tok" name="María" email="maria@gracia.org" />);

    fireEvent.submit(screen.getByRole('button', { name: 'Activar mi cuenta' }).closest('form')!);

    expect(await screen.findByRole('button', { name: 'Activando…' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(screen.queryByText(/cuenta activada|éxito/i)).toBeNull();

    resolve({ error: null });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Activar mi cuenta' })).toBeVisible(),
    );
  });
});

describe('AcceptInvitationForm · conservación de contraseñas', () => {
  it('mantiene las contraseñas escritas cuando la activación devuelve error', async () => {
    action.acceptInvitationAction.mockResolvedValue({
      error: 'Las contraseñas no coinciden.',
    });
    render(<AcceptInvitationForm token="tok" name="María" email="maria@gracia.org" />);
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
      target: { value: 'otra-clave' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Activar mi cuenta' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('contraseñas no coinciden');
    expect(screen.getByLabelText('Contraseña')).toHaveValue('clave1234');
    expect(screen.getByLabelText('Confirmar contraseña')).toHaveValue('otra-clave');
  });
});
