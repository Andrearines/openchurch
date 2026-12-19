'use server';

import { PrismaUserRepository } from '@/features/auth/data/user-repository';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { acceptInvitation } from '../application/accept-invitation';
import { inviteUser } from '../application/invite-user';
import { PrismaInvitationRepository } from '../data/invitation-repository';
import { mailerFromEnv } from '../data/mailer';
import { ForbiddenError } from '../domain/authorize-invite';

export interface InviteActionState {
  error: string | null;
  link: string | null;
  emailSent: boolean;
  emailStatus: string | null;
}

export interface AcceptActionState {
  error: string | null;
}

export const INITIAL_INVITE_STATE: InviteActionState = {
  error: null,
  link: null,
  emailSent: false,
  emailStatus: null,
};

export const INITIAL_ACCEPT_STATE: AcceptActionState = { error: null };

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

async function requestOrigin(): Promise<string> {
  const requestHeaders = await headers();
  const host = requestHeaders.get('host') ?? 'localhost:8000';
  const protocol = requestHeaders.get('x-forwarded-proto') ?? 'http';
  return `${protocol}://${host}`;
}

export async function inviteUserAction(
  _previous: InviteActionState,
  formData: FormData,
): Promise<InviteActionState> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  const church = await getChurchBrand();

  try {
    const result = await inviteUser(
      user,
      {
        name: text(formData, 'name'),
        email: text(formData, 'email'),
        sedeId: text(formData, 'sedeId'),
        role: text(formData, 'role'),
        churchName: church?.name ?? 'OpenChurch',
      },
      {
        invitations: new PrismaInvitationRepository(),
        users: new PrismaUserRepository(),
        mailer: mailerFromEnv(),
        origin: await requestOrigin(),
      },
    );

    if (result.status !== 'ok') {
      return { ...INITIAL_INVITE_STATE, error: result.error };
    }
    return {
      error: result.emailError,
      link: result.link,
      emailSent: result.emailSent,
      emailStatus: result.emailSent
        ? 'Invitación enviada por correo.'
        : 'Correo no configurado: comparte este enlace manualmente.',
    };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { ...INITIAL_INVITE_STATE, error: 'No tienes permiso para invitar usuarios.' };
    }
    return { ...INITIAL_INVITE_STATE, error: 'No se pudo crear la invitación. Inténtalo de nuevo.' };
  }
}

export async function acceptInvitationAction(
  _previous: AcceptActionState,
  formData: FormData,
): Promise<AcceptActionState> {
  const result = await acceptInvitation(
    text(formData, 'token'),
    text(formData, 'password'),
    text(formData, 'passwordConfirm'),
    { invitations: new PrismaInvitationRepository() },
  );

  if (result.status !== 'ok') return { error: result.error };
  redirect('/login');
}
