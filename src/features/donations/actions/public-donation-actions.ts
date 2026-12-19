'use server';

import { getPublicSiteForSede } from '@/features/site/application/get-public-site';
import { revalidatePath } from 'next/cache';
import { checkRecentDonation } from '../application/check-recent-donation';
import { createDonation } from '../application/create-donation';
import { getActiveAccounts } from '../application/get-active-accounts';
import { validateDonationInput, type DonationInput } from '../domain/donation';

export interface PublicDonationActionState {
  status: 'idle' | 'success' | 'error';
  message: string;
}

function text(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value : '';
}

export async function submitDonationAction(
  _previous: PublicDonationActionState,
  formData: FormData,
): Promise<PublicDonationActionState> {
  const slug = text(formData.get('sedeSlug'));
  const site = await getPublicSiteForSede(slug);
  if (!site) {
    return { status: 'error', message: 'No se encontró esta sede.' };
  }

  const sedeId = site.sede.id;
  const bankAccountId = text(formData.get('bankAccountId')) || null;
  const accounts = await getActiveAccounts(sedeId);
  if (!bankAccountId || !accounts.some((account) => account.id === bankAccountId)) {
    return {
      status: 'error',
      message: 'Elige una cuenta bancaria activa de esta sede.',
    };
  }

  const input: DonationInput = {
    donorName: text(formData.get('donorName')),
    amount: text(formData.get('amount')),
    note: text(formData.get('note')),
    sedeId,
    bankAccountId,
  };
  const parsed = validateDonationInput(input);
  if ('error' in parsed) return { status: 'error', message: parsed.error };

  if (await checkRecentDonation(parsed.fields)) {
    return {
      status: 'error',
      message:
        'Ya registraste una ofrenda idéntica hace menos de 5 minutos. Espera un momento antes de volver a enviarla.',
    };
  }

  const result = await createDonation(input);
  if (result.status !== 'ok') return { status: 'error', message: result.error };

  revalidatePath('/admin/donaciones');
  return {
    status: 'success',
    message:
      'Gracias, tu ofrenda quedó registrada y será confirmada por un administrador de la sede.',
  };
}
