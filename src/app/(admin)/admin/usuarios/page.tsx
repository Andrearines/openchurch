import { AuthorizationService } from '@/features/auth/application/authorization-service';
import { getCurrentUser } from '@/features/auth/application/get-current-user';
import { SESSION_COOKIE_NAME } from '@/features/auth/domain/session';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { getSedesIndex, toPanelScope } from '@/features/panel/application/get-panel-summary';
import { resolveScopeFromRequest } from '@/features/shell/application/scope-resolver';
import { scopeSedeId } from '@/features/shell/domain/active-scope';
import { PrismaInvitationRepository } from '@/features/users/data/invitation-repository';
import { PrismaUserManagementRepository } from '@/features/users/data/user-management-repository';
import { RolesPanel } from '@/features/users/presentation/roles-panel';
import { UsersPanel } from '@/features/users/presentation/users-panel';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminUsuariosPage() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const user = await getCurrentUser(token);
  if (!user) redirect('/login');

  const resolution = await resolveScopeFromRequest();
  const scope = scopeSedeId(resolution.scope);
  const panelScope = toPanelScope(resolution.scope);
  const canManage = AuthorizationService.can(user, 'manageUsers', scope);
  const canInvite = AuthorizationService.can(user, 'inviteUser', scope);

  const blockedScope = scope === null && !user.isSuperadmin;

  const [invitations, sedes, managedUsers] = await Promise.all([
    blockedScope ? Promise.resolve([]) : new PrismaInvitationRepository().list(scope),
    getSedesIndex(panelScope),
    blockedScope
      ? Promise.resolve([])
      : new PrismaUserManagementRepository().listForScope(scope),
  ]);

  return (
    <div className="flex min-w-0 w-full flex-col gap-gutter-lg">
      <PageHeader
        title="Usuarios e invitaciones"
        description="Invita a tu comunidad sin registro público. Cada enlace es de un solo uso."
        actions={
          canInvite ? (
            <Button type="submit" form="invitar-usuario">
              Invitar usuario
            </Button>
          ) : null
        }
      />
      <UsersPanel
        sedes={sedes.map((sede) => ({ id: sede.id, name: sede.name }))}
        invitations={invitations}
        canInvite={canInvite}
      />
      <RolesPanel users={managedUsers} canManage={canManage} />
    </div>
  );
}
