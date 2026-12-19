import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';
import type { AssignableRole, UserManagementRepository } from '../data/user-management-repository';

export const ASSIGNABLE_ROLES: readonly AssignableRole[] = ['ADMIN', 'PASTOR', 'VIEWER'];

export function isAssignableRole(value: string): value is AssignableRole {
  return ASSIGNABLE_ROLES.some((role) => role === value);
}

export type UpdateRoleResult =
  | { status: 'ok' }
  | { status: 'forbidden' | 'invalid'; error: string };

export async function updateUserRole(
  user: SessionUser | null,
  targetId: string,
  role: string,
  dependencies: { users: UserManagementRepository },
): Promise<UpdateRoleResult> {
  if (!AuthorizationService.can(user, 'manageUsers', user?.sedeId ?? null)) {
    return { status: 'forbidden', error: 'No tienes permiso para gestionar usuarios.' };
  }
  if (!isAssignableRole(role)) {
    return { status: 'invalid', error: 'Rol no válido.' };
  }

  const target = await dependencies.users.findById(targetId);
  if (!target) return { status: 'invalid', error: 'Usuario no encontrado.' };
  if (target.isSuperadmin || target.role === 'SUPERADMIN') {
    return { status: 'invalid', error: 'No se puede modificar el superadministrador.' };
  }
  if (!AuthorizationService.can(user, 'manageUsers', target.sedeId)) {
    return { status: 'forbidden', error: 'No tienes permiso sobre esa sede.' };
  }

  await dependencies.users.updateRole(targetId, role);
  return { status: 'ok' };
}
