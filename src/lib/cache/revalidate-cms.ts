import { revalidatePath } from 'next/cache';

export const ADMIN_LAYOUT_PATH = '/(admin)/admin';
export const PUBLIC_LAYOUT_PATH = '/(public)/web';

export function revalidateAdminLayout(): void {
  revalidatePath(ADMIN_LAYOUT_PATH, 'layout');
}

export function revalidatePublicLayout(): void {
  revalidatePath(PUBLIC_LAYOUT_PATH, 'layout');
}

export function revalidateCmsLayouts(): void {
  revalidateAdminLayout();
  revalidatePublicLayout();
}
