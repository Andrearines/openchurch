import type { UserRepository } from '@/features/auth/data/user-repository';
import { normalizeEmail, type SessionUser } from '@/features/auth/domain/session';
import type { InvitationRepository } from '../data/invitation-repository';
import type { Mailer } from '../data/mailer';
import { authorizeInvite, ForbiddenError } from '../domain/authorize-invite';
import {
  generateInvitationToken,
  hashInvitationToken,
  invitationExpiry,
  isInvitationRole,
} from '../domain/invitation';
import { invitationEmail } from '../domain/invitation-email';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SEND_ERROR = 'No se pudo enviar el correo. Comparte el enlace manualmente.';

export interface InviteUserInput {
  name: string;
  email: string;
  sedeId: string;
  role: string;
  churchName: string;
}

export type InviteUserResult =
  | { status: 'ok'; link: string; emailSent: boolean; emailError: string | null }
  | { status: 'invalid' | 'duplicate'; error: string };

export interface InviteUserDependencies {
  invitations: InvitationRepository;
  users: UserRepository;
  mailer: Mailer | null;
  origin: string;
  now?: Date;
}

export async function inviteUser(
  user: SessionUser | null,
  input: InviteUserInput,
  dependencies: InviteUserDependencies,
): Promise<InviteUserResult> {
  authorizeInvite(user);
  if (!user?.isSuperadmin && input.sedeId !== user?.sedeId) {
    throw new ForbiddenError();
  }

  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  if (
    !name ||
    !EMAIL_PATTERN.test(email) ||
    !input.sedeId ||
    !isInvitationRole(input.role)
  ) {
    return { status: 'invalid', error: 'Revisa el nombre, el correo, la sede y el rol.' };
  }
  if (await dependencies.users.findByEmail(email)) {
    return { status: 'duplicate', error: 'Ya existe un usuario con ese correo.' };
  }

  const now = dependencies.now ?? new Date();
  if (await dependencies.invitations.findPendingByEmail(email, now)) {
    return { status: 'duplicate', error: 'Ya hay una invitación pendiente para ese correo.' };
  }

  const token = generateInvitationToken();
  await dependencies.invitations.create({
    tokenHash: hashInvitationToken(token),
    email,
    name,
    sedeId: input.sedeId,
    role: input.role,
    expiresAt: invitationExpiry(now),
  });

  const link = `${dependencies.origin.replace(/\/$/, '')}/invitacion/${token}`;
  if (!dependencies.mailer) {
    return { status: 'ok', link, emailSent: false, emailError: null };
  }

  try {
    const message = invitationEmail(link, { name, churchName: input.churchName });
    await dependencies.mailer.send({ to: email, subject: message.subject, text: message.text });
    return { status: 'ok', link, emailSent: true, emailError: null };
  } catch {
    return { status: 'ok', link, emailSent: false, emailError: SEND_ERROR };
  }
}
