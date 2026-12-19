'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { RustfsFileStorageRepository, rustfsConfigFromEnv } from '@/features/storage/data/rustfs-file-storage-repository';
import { submitSetup } from '../application/submit-setup';
import { PrismaInstallRepository } from '../data/prisma-install-repository';
import type { FieldErrors } from '../domain/install-input';

export interface SetupActionState {
  errors: FieldErrors;
  message: string | null;
}

export async function setupAction(
  _previousState: SetupActionState,
  formData: FormData,
): Promise<SetupActionState> {
  const result = await submitSetup(formData, {
    installRepository: new PrismaInstallRepository(),
    fileStorage: new RustfsFileStorageRepository(rustfsConfigFromEnv()),
  });

  if (result.status === 'invalid') {
    return { errors: result.errors, message: 'Revisa los campos señalados.' };
  }
  if (result.status === 'already-installed') {
    redirect('/admin/panel');
  }
  if (result.status === 'error') {
    return { errors: { form: result.message }, message: null };
  }

  revalidatePath('/');
  revalidatePath('/web');
  revalidatePath('/admin/panel');
  redirect('/admin/panel');
}
