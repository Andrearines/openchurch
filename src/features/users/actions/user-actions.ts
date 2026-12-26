'use server';

import { PrismaUserRepository } from '@/features/auth/data/user-repository';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { getChurchBrand } from '@/features/setup/data/site-read-repository';
import { isNextRedirectError } from '@/features/shell/domain/navigation-error';
import { revalidateAdminLayout } from '@/lib/cache/revalidate-cms';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { acceptInvitation } from '../application/accept-invitation';
import { deleteInvitation } from '../application/delete-invitation';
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

export interface InvitationDeleteActionState {
  error: string | null;
  success: string | null;
}

export const INITIAL_INVITE_STATE: InviteActionState = {
  error: null,
  link: null,
  emailSent: false,
  emailStatus: null,
};

export const INITIAL_ACCEPT_STATE: AcceptActionState = { error: null };
export const INITIAL_INVITATION_DELETE_STATE: InvitationDeleteActionState = {
  error: null,
  success: null,
};

const INVITE_ERROR = 'No se pudo crear la invitación. Inténtalo de nuevo.';
const ACCEPT_ERROR = 'No se pudo activar la invitación. Inténtalo de nuevo.';
const DELETE_INVITATION_ERROR = 'No se pudo eliminar la invitación. Inténtalo de nuevo.';

type InvitationDeleteOutcome =
  | { ok: true }
  | { ok: false; state: InvitationDeleteActionState };

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

async function mutateDelete(
  operation: () => Promise<{ status: string; error?: string }>,
): Promise<InvitationDeleteOutcome> {
  try {
    const result = await operation();
    if (result.status !== 'ok') {
      return {
        ok: false,
        state: { error: result.error ?? DELETE_INVITATION_ERROR, success: null },
      };
    }
    return { ok: true };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { ok: false, state: { error: DELETE_INVITATION_ERROR, success: null } };
  }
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
  let result: Awaited<ReturnType<typeof inviteUser>>;
  try {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    const user = await getCurrentUser(token);
    const church = await getChurchBrand();
    result = await inviteUser(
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
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    if (error instanceof ForbiddenError) {
      return { ...INITIAL_INVITE_STATE, error: 'No tienes permiso para invitar usuarios.' };
    }
    return { ...INITIAL_INVITE_STATE, error: INVITE_ERROR };
  }

  if (result.status !== 'ok') {
    return { ...INITIAL_INVITE_STATE, error: result.error };
  }

  revalidateAdminLayout();
  return {
    error: result.emailError,
    link: result.link,
    emailSent: result.emailSent,
    emailStatus: result.emailSent
      ? 'Invitación enviada por correo.'
      : 'Correo no configurado: comparte este enlace manualmente.',
  };
}

export async function acceptInvitationAction(
  _previous: AcceptActionState,
  formData: FormData,
): Promise<AcceptActionState> {
  let result: Awaited<ReturnType<typeof acceptInvitation>>;
  try {
    result = await acceptInvitation(
      text(formData, 'token'),
      text(formData, 'password'),
      text(formData, 'passwordConfirm'),
      { invitations: new PrismaInvitationRepository() },
    );
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    return { error: ACCEPT_ERROR };
  }

  if (result.status !== 'ok') return { error: result.error };

  revalidateAdminLayout();
  redirect('/login');
}

export async function deleteInvitationAction(
  _previous: InvitationDeleteActionState,
  formData: FormData,
): Promise<InvitationDeleteActionState> {
  const outcome = await mutateDelete(async () => {
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    const user = await getCurrentUser(token);
    return deleteInvitation(user, text(formData, 'invitationId'), {
      invitations: new PrismaInvitationRepository(),
    });
  });
  if (!outcome.ok) return outcome.state;

  revalidateAdminLayout();
  return { error: null, success: 'Invitación eliminada.' };
}
