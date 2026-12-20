import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { activeInvitation } from '@/features/users/__tests__/fixtures';

const check = vi.hoisted(() => ({ checkInvitation: vi.fn() }));

vi.mock('@/features/users/application/accept-invitation', () => ({
  checkInvitation: check.checkInvitation,
}));
vi.mock('@/features/users/data/invitation-repository', () => ({
  PrismaInvitationRepository: class {},
}));
vi.mock('@/features/users/presentation/accept-invitation-form', () => ({
  AcceptInvitationForm: ({ token, name }: { token: string; name: string }) => (
    <div>{`Formulario ${name} ${token}`}</div>
  ),
}));

import InvitationPage from './page';

function params(token: string): { params: Promise<{ token: string }> } {
  return { params: Promise.resolve({ token }) };
}

describe('InvitationPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('muestra el formulario para un token vigente', async () => {
    check.checkInvitation.mockResolvedValue({
      status: 'available',
      invitation: activeInvitation(),
    });

    const { container } = render(await InvitationPage(params('tok-valido')));

    expect(screen.getByRole('heading', { level: 1, name: 'Te damos la bienvenida' })).toBeVisible();
    expect(screen.getByText(/Formulario María Ruiz tok-valido/)).toBeVisible();
    expect(container.querySelector('span[aria-hidden="true"] svg')).not.toBeNull();
  });

  it('muestra el mensaje de no disponible para token expirado o usado', async () => {
    check.checkInvitation.mockResolvedValue({ status: 'unavailable' });

    render(await InvitationPage(params('tok-viejo')));

    expect(screen.getByRole('heading', { level: 1, name: 'Invitación no disponible' })).toBeVisible();
    expect(screen.getAllByText(/ya no está disponible/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Formulario/)).toBeNull();
  });
});
