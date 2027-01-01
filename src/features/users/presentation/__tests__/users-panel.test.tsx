import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { activeInvitation } from '../../__tests__/fixtures';
import { UsersPanel } from '../users-panel';

const action = vi.hoisted(() => ({
  inviteUserAction: vi.fn(),
  deleteInvitationAction: vi.fn(),
}));

vi.mock('../../actions/user-actions', () => ({
  inviteUserAction: action.inviteUserAction,
  deleteInvitationAction: action.deleteInvitationAction,
}));

const sedes = [{ id: 'sede-1', name: 'Templo Principal' }];

describe('UsersPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    action.inviteUserAction.mockResolvedValue({
      error: null,
      link: null,
      emailSent: false,
      emailStatus: null,
    });
    action.deleteInvitationAction.mockResolvedValue({
      error: null,
      success: 'Invitación eliminada.',
    });
  });

  it('muestra el formulario sin registro público y el estado de las invitaciones', () => {
    render(
      <UsersPanel
        sedes={sedes}
        invitations={[activeInvitation(), activeInvitation({ id: 'inv-2', status: 'accepted' })]}
        canInvite
      />,
    );

    expect(screen.getByLabelText('Nombre de la persona')).toBeVisible();
    expect(screen.getByLabelText('Correo electrónico')).toBeVisible();
    expect(screen.queryByText(/crear cuenta|registro público.*gratis/i)).toBeNull();
    expect(screen.getByText('Pendiente')).toBeVisible();
    expect(screen.getByText('Aceptada')).toBeVisible();
    expect(screen.getAllByRole('button', { name: /^Eliminar invitación de/ })).toHaveLength(2);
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

    fireEvent.submit(document.querySelector('form#invitar-usuario')!);

    expect(await screen.findByLabelText('Enlace de invitación')).toHaveValue(
      'http://localhost:8000/invitacion/token-unico',
    );
    expect(screen.getByRole('status')).toHaveTextContent('comparte este enlace manualmente');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar enlace' }));
    expect(await screen.findByRole('button', { name: 'Copiado' })).toBeVisible();
  });

  it('muestra pending honesto en el envío de la invitación', async () => {
    let resolveAction: ((value: unknown) => void) | undefined;
    action.inviteUserAction.mockImplementation(
      () => new Promise((resolve) => { resolveAction = resolve; }),
    );
    render(<UsersPanel sedes={sedes} invitations={[]} canInvite />);

    fireEvent.submit(document.querySelector('form#invitar-usuario')!);

    const submit = await screen.findByRole('button', { name: 'Enviando invitación…' });
    expect(submit).toBeDisabled();
    expect(submit).toHaveAttribute('aria-busy', 'true');
    expect(submit.closest('form')).toHaveAttribute('id', 'invitar-usuario');

    resolveAction?.({ error: null, link: null, emailSent: false, emailStatus: null });
    expect(await screen.findByRole('button', { name: 'Invitar usuario' })).toBeEnabled();
  });

  it('oculta el formulario de invitación y la eliminación a quien no tiene permiso', () => {
    render(
      <UsersPanel
        sedes={sedes}
        invitations={[activeInvitation()]}
        canInvite={false}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Invitar usuario' })).toBeNull();
    expect(screen.getByText(/Tu rol no permite invitar usuarios/)).toBeVisible();
    expect(screen.getByText('Invitaciones')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Eliminar invitación de María Ruiz' })).toBeNull();
  });

  it('muestra el error en línea sin ocultar el enlace cuando falla el correo', async () => {
    action.inviteUserAction.mockResolvedValue({
      error: 'No se pudo enviar el correo. Comparte el enlace manualmente.',
      link: 'http://localhost:8000/invitacion/token-unico',
      emailSent: false,
      emailStatus: null,
    });
    render(<UsersPanel sedes={sedes} invitations={[]} canInvite />);

    fireEvent.submit(document.querySelector('form#invitar-usuario')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Comparte el enlace manualmente');
    expect(screen.getByLabelText('Enlace de invitación')).toBeInTheDocument();
  });

  it('muestra el nombre en la confirmación y cancelar no elimina ni llama a la acción', () => {
    render(
      <UsersPanel
        sedes={sedes}
        invitations={[activeInvitation()]}
        canInvite
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar invitación de María Ruiz' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Eliminar invitación');
    expect(dialog).toHaveTextContent('«María Ruiz»');
    expect(dialog).toHaveTextContent('maria@gracia.org');
    expect(dialog).toHaveTextContent(/la cuenta creada se conserva/);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(action.deleteInvitationAction).not.toHaveBeenCalled();
    expect(screen.getByText('María Ruiz')).toBeVisible();
  });

  it('muestra pending, no retira la invitación de forma optimista y la retira al confirmar éxito', async () => {
    let resolveAction!: (value: { error: string | null; success: string | null }) => void;
    action.deleteInvitationAction.mockReturnValue(
      new Promise((resolve) => {
        resolveAction = resolve;
      }),
    );

    render(
      <UsersPanel
        sedes={sedes}
        invitations={[activeInvitation({ status: 'accepted' })]}
        canInvite
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar invitación de María Ruiz' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar invitación' }));

    const processing = await screen.findByRole('button', { name: 'Procesando…' });
    expect(processing).toBeDisabled();
    expect(processing).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByText('María Ruiz')).toBeVisible();

    await act(async () => {
      resolveAction({ error: null, success: 'Invitación eliminada.' });
    });

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('Invitación eliminada.');
    await waitFor(() => expect(status).toHaveFocus());
    expect(screen.queryByText('María Ruiz')).toBeNull();
    expect(screen.getByText('Todavía no hay invitaciones.')).toBeVisible();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(action.deleteInvitationAction).toHaveBeenCalledTimes(1);
    const [, formData] = action.deleteInvitationAction.mock.calls[0] as [unknown, FormData];
    expect(formData.get('invitationId')).toBe('inv-1');
  });

  it('muestra el error en línea con foco, cierra el diálogo y conserva la invitación', async () => {
    action.deleteInvitationAction.mockResolvedValue({
      error: 'No tienes permiso sobre esa sede.',
      success: null,
    });

    render(
      <UsersPanel
        sedes={sedes}
        invitations={[activeInvitation()]}
        canInvite
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar invitación de María Ruiz' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar invitación' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No tienes permiso sobre esa sede.');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('María Ruiz')).toBeVisible();
  });

  it('un rechazo de la acción muestra error genérico sin retirar la invitación', async () => {
    action.deleteInvitationAction.mockRejectedValue(new Error('fallo de red con secreto'));

    render(
      <UsersPanel
        sedes={sedes}
        invitations={[activeInvitation()]}
        canInvite
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar invitación de María Ruiz' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar invitación' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudo eliminar la invitación. Inténtalo de nuevo.');
    expect(alert).not.toHaveTextContent('secreto');
    expect(screen.getByText('María Ruiz')).toBeVisible();
  });
});

describe('UsersPanel · conservación del formulario de invitación', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    action.inviteUserAction.mockResolvedValue({
      error: null,
      link: null,
      emailSent: false,
      emailStatus: null,
    });
  });

  it('conserva nombre, correo, sede y rol cuando la invitación devuelve error', async () => {
    action.inviteUserAction.mockResolvedValue({
      error: 'Ya existe una invitación pendiente para ese correo.',
      link: null,
      emailSent: false,
      emailStatus: null,
    });
    render(<UsersPanel sedes={sedes} invitations={[]} canInvite />);
    const form = document.querySelector('form#invitar-usuario')!;
    fireEvent.change(screen.getByLabelText('Nombre de la persona'), {
      target: { value: 'María Ruiz' },
    });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'maria@gracia.org' },
    });
    fireEvent.change(form.querySelector('select[name="role"]')!, { target: { value: 'PASTOR' } });

    fireEvent.submit(form);

    expect(await screen.findByRole('alert')).toHaveTextContent('invitación pendiente');
    expect(screen.getByLabelText('Nombre de la persona')).toHaveValue('María Ruiz');
    expect(screen.getByLabelText('Correo electrónico')).toHaveValue('maria@gracia.org');
    expect(form.querySelector('select[name="role"]')).toHaveValue('PASTOR');
  });

  it('limpia el formulario solo cuando la invitación se crea con éxito', async () => {
    action.inviteUserAction.mockResolvedValue({
      error: null,
      link: 'http://localhost:8000/invitacion/token-unico',
      emailSent: false,
      emailStatus: null,
    });
    render(<UsersPanel sedes={sedes} invitations={[]} canInvite />);
    const form = document.querySelector('form#invitar-usuario')!;
    fireEvent.change(screen.getByLabelText('Nombre de la persona'), {
      target: { value: 'María Ruiz' },
    });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'maria@gracia.org' },
    });

    fireEvent.submit(form);

    expect(await screen.findByLabelText('Enlace de invitación')).toHaveValue(
      'http://localhost:8000/invitacion/token-unico',
    );
    await waitFor(() => {
      expect(screen.getByLabelText('Nombre de la persona')).toHaveValue('');
      expect(screen.getByLabelText('Correo electrónico')).toHaveValue('');
    });
  });
});
