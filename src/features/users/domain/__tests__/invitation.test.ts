import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  hashInvitationToken,
  invitationExpiry,
  INVITATION_TTL_MS,
  isInvitationActive,
  isInvitationRole,
} from '../invitation';
import { invitationEmail } from '../invitation-email';

describe('invitación', () => {
  it('guarda solo el hash SHA-256 del token', () => {
    const token = 'token-opaco';
    expect(hashInvitationToken(token)).toBe(createHash('sha256').update(token).digest('hex'));
    expect(hashInvitationToken(token)).not.toBe(token);
  });

  it('caduca a los 7 días y solo está activa si está pendiente', () => {
    const now = new Date('2026-12-18T12:00:00.000Z');
    const expiresAt = invitationExpiry(now);
    expect(expiresAt.getTime() - now.getTime()).toBe(INVITATION_TTL_MS);

    expect(
      isInvitationActive({ status: 'pending', expiresAt }, now),
    ).toBe(true);
    expect(
      isInvitationActive({ status: 'accepted', expiresAt }, now),
    ).toBe(false);
    expect(
      isInvitationActive({ status: 'pending', expiresAt: new Date(now.getTime() - 1) }, now),
    ).toBe(false);
  });

  it('no permite invitar como superadmin', () => {
    expect(isInvitationRole('ADMIN')).toBe(true);
    expect(isInvitationRole('PASTOR')).toBe(true);
    expect(isInvitationRole('VIEWER')).toBe(true);
    expect(isInvitationRole('SUPERADMIN')).toBe(false);
  });

  it('el correo incluye la marca, el enlace y la caducidad en español', () => {
    const message = invitationEmail('http://localhost:8000/invitacion/abc', {
      name: 'María',
      churchName: 'Iglesia Gracia',
    });

    expect(message.subject).toContain('OpenChurch');
    expect(message.text).toContain('Iglesia Gracia');
    expect(message.text).toContain('http://localhost:8000/invitacion/abc');
    expect(message.text).toContain('7 días');
    expect(message.text).toContain('OpenChurch');
  });
});
