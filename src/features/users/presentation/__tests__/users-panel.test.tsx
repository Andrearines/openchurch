import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { activeInvitation } from '../../__tests__/fixtures';
import { UsersPanel } from '../users-panel';

const action = vi.hoisted(() => ({ inviteUserAction: vi.fn() }));

vi.mock('../../actions/user-actions', () => ({
  inviteUserAction: action.inviteUserAction,
  INITIAL_INVITE_STATE: { error: null, link: null, emailSent: false, emailStatus: null },
}));

const sedes = [{ id: 'sede-1', name: 'Templo Principal' }];

describe('UsersPanel', () => {
  it('muestra el formulario sin registro público y el estado de las invitaciones', () => {
    action.inviteUserAction.mockResolvedValue({
      error: null,
      link: null,
      emailSent: false,
      emailStatus: null,
    });
    render(
      <UsersPanel
        sedes={sedes}
        invitations={[activeInvitation(), activeInvitation({ id: 'inv-2', status: 'accepted' })]}
        canInvite
      />,
    );

    expect(screen.getByLabelText('Nombre de la persona')).toBeVisible();
    expect(screen.getByLabelText('Correo electrónico')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Invitar usuario' })).toBeVisible();
    expect(screen.queryByText(/crear cuenta|registro público.*gratis/i)).toBeNull();
    expect(screen.getByText('Pendiente')).toBeVisible();
    expect(screen.getByText('Aceptada')).toBeVisible();
  });

  it('muestra el enlace copiable y la nota cuando no hay correo configurado', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn(async () => undefined) },
      configurable: true,
    });
    action.inviteUserAction.mockResolvedValue({
      error: null,
      link: 'http://localhost:8000/invitacion/token-unico',
      emailSent: false,
      emailStatus: 'Correo no configurado: comparte este enlace manualmente.',
    });
    render(<UsersPanel sedes={sedes} invitations={[]} canInvite />);

    fireEvent.submit(screen.getByRole('button', { name: 'Invitar usuario' }).closest('form')!);

    expect(await screen.findByLabelText('Enlace de invitación')).toHaveValue(
      'http://localhost:8000/invitacion/token-unico',
    );
    expect(screen.getByRole('status')).toHaveTextContent('comparte este enlace manualmente');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar enlace' }));
    expect(await screen.findByRole('button', { name: 'Copiado' })).toBeVisible();
  });

  it('oculta el formulario de invitación a quien no tiene permiso', () => {
    action.inviteUserAction.mockResolvedValue({
      error: null,
      link: null,
      emailSent: false,
      emailStatus: null,
    });
    render(<UsersPanel sedes={sedes} invitations={[]} canInvite={false} />);

    expect(screen.queryByRole('button', { name: 'Invitar usuario' })).toBeNull();
    expect(screen.getByText(/Tu rol no permite invitar usuarios/)).toBeVisible();
    expect(screen.getByText('Invitaciones')).toBeVisible();
  });

  it('muestra el error en línea sin ocultar el enlace cuando falla el correo', async () => {
    action.inviteUserAction.mockResolvedValue({
      error: 'No se pudo enviar el correo. Comparte el enlace manualmente.',
      link: 'http://localhost:8000/invitacion/token-unico',
      emailSent: false,
      emailStatus: null,
    });
    render(<UsersPanel sedes={sedes} invitations={[]} canInvite />);

    fireEvent.submit(screen.getByRole('button', { name: 'Invitar usuario' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Comparte el enlace manualmente');
    expect(screen.getByLabelText('Enlace de invitación')).toBeInTheDocument();
  });
});
