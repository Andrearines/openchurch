'use server';

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { confirmDonation } from '../application/confirm-donation';

export interface DonationActionState {
  error: string | null;
  success: string | null;
}

export async function confirmDonationAction(
  _previous: DonationActionState,
  formData: FormData,
): Promise<DonationActionState> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);
  const value = formData.get('donationId');
  const donationId = typeof value === 'string' ? value : '';

  const result = await confirmDonation(user, donationId, scope);
  if (result.status !== 'ok') {
    return { error: result.error, success: null };
  }

  revalidatePath('/admin/donaciones');
  return {
    error: null,
    success: result.alreadyConfirmed
      ? 'Esta donación ya estaba confirmada.'
      : 'Donación confirmada.',
  };
}
