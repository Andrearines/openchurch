'use server';

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { PrismaSedeRepository } from '@/features/sedes/data/sede-repository';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { resolveActiveScope } from '../application/scope-resolver';
import { SCOPE_COOKIE_NAME } from '../domain/active-scope';

export async function setActiveScopeAction(slug: string): Promise<void> {
  const store = await cookies();
  const user = await getCurrentUser(store.get(SESSION_COOKIE_NAME)?.value);
  const requested = typeof slug === 'string' ? slug.trim() : '';

  const resolution = await resolveActiveScope(
    { user, cookieSlug: requested || null },
    { sedes: new PrismaSedeRepository() },
  );

  const accepted = resolution.scope.kind === 'sede' ? resolution.scope.slug : '';
  if (accepted !== requested) return;

  if (!requested) {
    store.delete(SCOPE_COOKIE_NAME);
  } else {
    store.set(SCOPE_COOKIE_NAME, requested, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
  }

  revalidatePath('/admin/panel');
  revalidatePath('/admin/usuarios');
  revalidatePath('/admin/sedes');
}
