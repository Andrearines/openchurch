import { redirect } from 'next/navigation';
import { isInstalled } from '@/lib/config/install-state';
import { SetupWizard } from '@/features/setup/presentation/setup-wizard';

export const dynamic = 'force-dynamic';

export default async function SetupPage() {
  if (await isInstalled()) {
    redirect('/admin/panel');
  }
  return <SetupWizard />;
}
