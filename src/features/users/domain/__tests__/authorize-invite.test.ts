import { describe, expect, it } from 'vitest';
import { pastor, sedeAdmin, superadmin, viewer } from '../../__tests__/fixtures';
import { authorizeInvite, ForbiddenError } from '../authorize-invite';

describe('authorizeInvite (gancho conservado)', () => {
  it('acepta al superadmin y a un ADMIN de sede', () => {
    expect(() => authorizeInvite(superadmin)).not.toThrow();
    expect(() => authorizeInvite(sedeAdmin)).not.toThrow();
  });

  it('rechaza con ForbiddenError a roles sin permiso y a ausencia de usuario', () => {
    for (const user of [pastor, viewer, null]) {
      expect(() => authorizeInvite(user)).toThrow(ForbiddenError);
    }
  });

  it('mantiene la firma (SessionUser | null) y el tipo de error', () => {
    const hook: (user: Parameters<typeof authorizeInvite>[0]) => void = authorizeInvite;
    expect(() => hook(null)).toThrow(ForbiddenError);
    expect(new ForbiddenError().name).toBe('ForbiddenError');
  });
});
