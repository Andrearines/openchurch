import { createHash, randomBytes } from 'node:crypto';

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type InvitationRole = 'ADMIN' | 'PASTOR' | 'VIEWER';
export type InvitationStatus = 'pending' | 'accepted' | 'revoked';

export interface Invitation {
  id: string;
  tokenHash: string;
  email: string;
  name: string;
  sedeId: string;
  role: InvitationRole;
  status: InvitationStatus;
  expiresAt: Date;
  createdAt: Date;
  acceptedAt: Date | null;
  sedeName?: string;
}

export interface InvitationCreate {
  tokenHash: string;
  email: string;
  name: string;
  sedeId: string;
  role: InvitationRole;
  expiresAt: Date;
}

export const INVITATION_ROLES: readonly InvitationRole[] = ['ADMIN', 'PASTOR', 'VIEWER'];

export function isInvitationRole(value: string): value is InvitationRole {
  return INVITATION_ROLES.some((role) => role === value);
}

export function generateInvitationToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashInvitationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function invitationExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + INVITATION_TTL_MS);
}

export function isInvitationActive(
  invitation: Pick<Invitation, 'status' | 'expiresAt'>,
  now: Date = new Date(),
): boolean {
  return invitation.status === 'pending' && invitation.expiresAt.getTime() > now.getTime();
}
