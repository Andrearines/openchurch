import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AcceptInvitationForm } from '../accept-invitation-form';

const action = vi.hoisted(() => ({ acceptInvitationAction: vi.fn() }));

vi.mock('../../actions/user-actions', () => ({
  acceptInvitationAction: action.acceptInvitationAction,
  INITIAL_ACCEPT_STATE: { error: null },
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
});
