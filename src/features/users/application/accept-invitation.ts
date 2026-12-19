import { hashPassword } from '@/features/auth/data/password-hasher';
import type { AcceptedUser, InvitationRepository } from '../data/invitation-repository';
import { hashInvitationToken, isInvitationActive, type Invitation } from '../domain/invitation';

export const INVITATION_UNAVAILABLE = 'Esta invitación ya no está disponible';

export type AcceptInvitationResult =
  | { status: 'ok'; user: AcceptedUser }
  | { status: 'invalid' | 'unavailable'; error: string };

export interface InvitationDependencies {
  invitations: InvitationRepository;
  now?: Date;
}

export async function checkInvitation(
  token: string,
  dependencies: InvitationDependencies,
): Promise<{ status: 'available'; invitation: Invitation } | { status: 'unavailable' }> {
  const invitation = await dependencies.invitations.findByTokenHash(hashInvitationToken(token));
  if (!invitation || !isInvitationActive(invitation, dependencies.now)) {
    return { status: 'unavailable' };
  }
  return { status: 'available', invitation };
}

export async function acceptInvitation(
  token: string,
  password: string,
  confirmation: string,
  dependencies: InvitationDependencies,
): Promise<AcceptInvitationResult> {
  if (password.length < 8) {
    return { status: 'invalid', error: 'La contraseña debe tener al menos 8 caracteres.' };
  }
  if (password !== confirmation) {
    return { status: 'invalid', error: 'Las contraseñas no coinciden.' };
  }

  const invitation = await dependencies.invitations.findByTokenHash(hashInvitationToken(token));
  if (!invitation || !isInvitationActive(invitation, dependencies.now)) {
    return { status: 'unavailable', error: INVITATION_UNAVAILABLE };
  }

  const passwordHash = await hashPassword(password);
  const accepted = await dependencies.invitations.acceptWithUser({
    invitationId: invitation.id,
    acceptedAt: dependencies.now ?? new Date(),
    user: {
      email: invitation.email,
      name: invitation.name,
      passwordHash,
      role: invitation.role,
      sedeId: invitation.sedeId,
    },
  });

  if (!accepted) return { status: 'unavailable', error: INVITATION_UNAVAILABLE };
  return { status: 'ok', user: accepted };
}
