'use server';

import { resolveCookieSecure } from '@/lib/http/cookie-secure';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { INVALID_CREDENTIALS, signIn } from '../application/sign-in';
import { signOut } from '../application/sign-out';
import { PrismaSessionRepository } from '../data/session-repository';
import { PrismaUserRepository } from '../data/user-repository';
import { SESSION_COOKIE_NAME } from '../domain/session';

export interface LoginActionState {
  error: string | null;
}

const dependencies = {
  users: new PrismaUserRepository(),
  sessions: new PrismaSessionRepository(),
};

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

export async function signInAction(
  _previous: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const result = await signIn(
    { email: text(formData, 'email'), password: text(formData, 'password') },
    dependencies,
  );

  if (result.status === 'invalid') return { error: INVALID_CREDENTIALS };

  const cookieStore = await cookies();
  const requestHeaders = await headers();
  cookieStore.set(SESSION_COOKIE_NAME, result.token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: resolveCookieSecure(requestHeaders),
    path: '/',
    expires: result.expiresAt,
  });

  redirect('/admin/panel');
}

export async function signOutAction(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  await signOut(token, dependencies.sessions);
  cookieStore.delete(SESSION_COOKIE_NAME);

  redirect('/login');
}
