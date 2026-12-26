import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { ManagedUser, UserManagementRepository } from '../data/user-management-repository';

export type DeleteUserResult =
  | { status: 'ok'; user: ManagedUser }
  | { status: 'invalid' | 'forbidden' | 'notfound' | 'conflict'; error: string };

export interface DeleteUserDependencies {
  users: UserManagementRepository;
}

export const DELETE_USER_ERROR = 'No se pudo eliminar el usuario. Inténtalo de nuevo.';
export const USER_HAS_HISTORY_ERROR =
  'No se puede eliminar: el usuario tiene publicaciones, prédicas, eventos, proyectos, checklist o confirmaciones asociadas. Para retirar su acceso sin perder el historial, cambia su rol a Observador (VIEWER).';

export async function deleteUser(
  user: SessionUser | null,
  targetId: string,
  dependencies: DeleteUserDependencies,
): Promise<DeleteUserResult> {
  if (!AuthorizationService.can(user, 'manageUsers', user?.sedeId ?? null)) {
    return { status: 'forbidden', error: 'No tienes permiso para eliminar usuarios.' };
  }
  if (user && user.id === targetId) {
    return { status: 'conflict', error: 'No puedes eliminar tu propia cuenta.' };
  }

  let target: ManagedUser | null;
  try {
    target = await dependencies.users.findById(targetId);
  } catch {
    return { status: 'invalid', error: DELETE_USER_ERROR };
  }
  if (!target) return { status: 'notfound', error: 'No se encontró el usuario.' };

  if (!AuthorizationService.can(user, 'manageUsers', target.sedeId)) {
    return { status: 'forbidden', error: 'No tienes permiso sobre esa sede.' };
  }
  if (target.isSuperadmin || target.role === 'SUPERADMIN') {
    return { status: 'conflict', error: 'No se puede eliminar al superadministrador.' };
  }

  let outcome: Awaited<ReturnType<UserManagementRepository['deleteEligible']>>;
  try {
    outcome = await dependencies.users.deleteEligible(target.id);
  } catch {
    return { status: 'invalid', error: DELETE_USER_ERROR };
  }

  switch (outcome) {
    case 'deleted':
      return { status: 'ok', user: target };
    case 'protected':
      return { status: 'conflict', error: 'No se puede eliminar al superadministrador.' };
    case 'hasHistory':
      return { status: 'conflict', error: USER_HAS_HISTORY_ERROR };
    case 'notfound':
      return { status: 'notfound', error: 'No se encontró el usuario.' };
  }
}
