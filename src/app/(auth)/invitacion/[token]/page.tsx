import { Church } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { checkInvitation } from '@/features/users/application/accept-invitation';
import { PrismaInvitationRepository } from '@/features/users/data/invitation-repository';
import { AcceptInvitationForm } from '@/features/users/presentation/accept-invitation-form';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await checkInvitation(token, {
    invitations: new PrismaInvitationRepository(),
  });

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-gutter-md py-gutter-xl">
      <Card className="w-full max-w-md p-gutter-xl">
        <span
          aria-hidden="true"
          className="mx-auto mb-gutter-lg flex h-12 w-12 items-center justify-center rounded-md bg-primary text-on-primary"
        >
          <Church size={28} strokeWidth={1.8} />
        </span>
        {result.status === 'unavailable' ? (
          <div className="flex flex-col gap-gutter-md">
            <h1 className="font-display text-headline-lg text-ink">Invitación no disponible</h1>
            <p className="text-body-md text-ink-2">
              Esta invitación ya no está disponible. Puede que haya caducado o que ya se haya usado.
            </p>
            <Link href="/login" className="w-fit text-label-lg text-primary hover:underline">
              Ir al acceso
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-display text-headline-lg text-ink">Te damos la bienvenida</h1>
              <p className="text-body-md text-ink-2">
                Elige una contraseña para activar tu cuenta en OpenChurch.
              </p>
            </div>
            <AcceptInvitationForm
              token={token}
              name={result.invitation.name}
              email={result.invitation.email}
            />
          </div>
        )}
      </Card>
    </main>
  );
}
