import { ROLE_ACTIONS, type Action, type ActionScope } from '../domain/permission-matrix';
import type { SessionUser } from '../domain/session';

export class AuthorizationService {
  static can(user: SessionUser | null, action: Action, scope: ActionScope): boolean {
    if (!user) return false;
    if (user.isSuperadmin || user.role === 'SUPERADMIN') return true;
    if (scope === null || user.sedeId === null || user.sedeId !== scope) return false;

    return ROLE_ACTIONS[user.role].includes(action);
  }
}

export function can(user: SessionUser | null, action: Action, scope: ActionScope): boolean {
  return AuthorizationService.can(user, action, scope);
}
