'use server';

import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { isNextRedirectError } from '@/features/shell/domain/navigation-error';
import { revalidateAdminLayout } from '@/lib/cache/revalidate-cms';
import { cookies } from 'next/headers';
import { deleteUser } from '../application/delete-user';
import { updateUserRole } from '../application/update-user-role';
import { PrismaUserManagementRepository } from '../data/user-management-repository';

export interface RoleActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_ROLE_STATE: RoleActionState = { error: null, success: null };

type RoleOutcome =
  | { ok: true }
  | { ok: false; state: RoleActionState };

const DELETE_USER_ERROR = 'No se pudo eliminar el usuario. Inténtalo de nuevo.';

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

async function mutateDelete(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<RoleOutcome> {
  try {
    const result = await operation();
    if (result.status !== 'ok') {
      return {
        ok: false,
        state: { error: result.error ?? DELETE_USER_ERROR, success: null },
      };
    }
    return { ok: true };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: DELETE_USER_ERROR, success: null } };
  }
}

export async function updateUserRoleAction(
  _previous: RoleActionState,
  formData: FormData,
): Promise<RoleActionState> {
  let outcome: RoleOutcome;
  try {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    const user = await getCurrentUser(token);

    if (!AuthorizationService.can(user, 'manageUsers', user?.sedeId ?? null)) {
      return { error: 'No tienes permiso para gestionar usuarios.', success: null };
    }

    const result = await updateUserRole(
      user,
      text(formData, 'userId'),
      text(formData, 'role'),
      { users: new PrismaUserManagementRepository() },
    );

    outcome =
      result.status === 'ok'
        ? { ok: true }
        : { ok: false, state: { error: result.error, success: null } };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    outcome = {
      ok: false,
      state: { error: 'No se pudo actualizar el rol. Inténtalo de nuevo.', success: null },
    };
  }

  if (!outcome.ok) return outcome.state;

  revalidateAdminLayout();
  return { error: null, success: 'Rol actualizado.' };
}

export async function deleteUserAction(
  _previous: RoleActionState,
  formData: FormData,
): Promise<RoleActionState> {
  const outcome = await mutateDelete(async () => {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    const user = await getCurrentUser(token);
    return deleteUser(user, text(formData, 'userId'), {
      users: new PrismaUserManagementRepository(),
    });
  });
  if (!outcome.ok) return outcome.state;

  revalidateAdminLayout();
  return { error: null, success: 'Usuario eliminado.' };
}
