'use server';

import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { isNextRedirectError } from '@/features/shell/domain/navigation-error';
import { revalidateAdminLayout } from '@/lib/cache/revalidate-cms';
import { cookies } from 'next/headers';
import { confirmDonation } from '../application/confirm-donation';

export interface DonationActionState {
  error: string | null;
  success: string | null;
}

type DonationOutcome =
  | { ok: true; alreadyConfirmed: boolean }
  | { ok: false; state: DonationActionState };

async function confirmFromRequest(
  formData: FormData,
): Promise<Awaited<ReturnType<typeof confirmDonation>>> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);
  const value = formData.get('donationId');
  const donationId = typeof value === 'string' ? value : '';
  return confirmDonation(user, donationId, scope);
}

export async function confirmDonationAction(
  _previous: DonationActionState,
  formData: FormData,
): Promise<DonationActionState> {
  let outcome: DonationOutcome;
  try {
    const result = await confirmFromRequest(formData);
    outcome =
      result.status === 'ok'
        ? { ok: true, alreadyConfirmed: result.alreadyConfirmed }
        : { ok: false, state: { error: result.error, success: null } };
  } catch (error) {
    if (isNextRedirectError(error)) throw error;
    outcome = {
      ok: false,
      state: { error: 'No se pudo confirmar la donación. Inténtalo de nuevo.', success: null },
    };
  }

  if (!outcome.ok) return outcome.state;

  revalidateAdminLayout();
  return {
    error: null,
    success: outcome.alreadyConfirmed
      ? 'Esta donación ya estaba confirmada.'
      : 'Donación confirmada.',
  };
}
