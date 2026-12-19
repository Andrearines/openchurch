import { AuthorizationService } from '@/features/auth/application/authorization-service';
import type { SessionUser } from '@/features/auth/domain/session';

export class ForbiddenError extends Error {
  constructor() {
    super('No tienes permiso para realizar esta acción.');
    this.name = 'ForbiddenError';
  }
}

/** Gancho de autorización para invitar; la matriz se evalúa en servidor. */
export function authorizeInvite(user: SessionUser | null): void {
  if (!AuthorizationService.can(user, 'inviteUser', user?.sedeId ?? null)) {
    throw new ForbiddenError();
  }
}
