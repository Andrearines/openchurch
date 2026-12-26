import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { InvitationRepository } from '../data/invitation-repository';
import type { Invitation } from '../domain/invitation';

export type DeleteInvitationResult =
  | { status: 'ok'; invitation: Invitation }
  | { status: 'invalid' | 'forbidden' | 'notfound'; error: string };

export interface DeleteInvitationDependencies {
  invitations: InvitationRepository;
}

export const DELETE_INVITATION_ERROR =
  'No se pudo eliminar la invitación. Inténtalo de nuevo.';

export async function deleteInvitation(
  user: SessionUser | null,
  invitationId: string,
  dependencies: DeleteInvitationDependencies,
): Promise<DeleteInvitationResult> {
  if (!AuthorizationService.can(user, 'inviteUser', user?.sedeId ?? null)) {
    return { status: 'forbidden', error: 'No tienes permiso para eliminar invitaciones.' };
  }

  let invitation: Invitation | null;
  try {
    invitation = await dependencies.invitations.findById(invitationId);
  } catch {
    return { status: 'invalid', error: DELETE_INVITATION_ERROR };
  }
  if (!invitation) {
    return { status: 'notfound', error: 'No se encontró la invitación en este ámbito.' };
  }
  if (!AuthorizationService.can(user, 'inviteUser', invitation.sedeId)) {
    return { status: 'forbidden', error: 'No tienes permiso sobre esa sede.' };
  }

  let deleted: boolean;
  try {
    deleted = await dependencies.invitations.delete(invitation.id, invitation.sedeId);
  } catch {
    return { status: 'invalid', error: DELETE_INVITATION_ERROR };
  }
  if (!deleted) {
    return { status: 'notfound', error: 'No se encontró la invitación en este ámbito.' };
  }
  return { status: 'ok', invitation };
}
