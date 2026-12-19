import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import type { PanelAdmin, PanelRole } from '../domain/panel-summary';

const ROLE_LABELS: Record<PanelRole, string> = {
  SUPERADMIN: 'Superadministrador',
  ADMIN: 'Administrador',
  PASTOR: 'Pastor',
  VIEWER: 'Observador',
};

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function AdminList({ admins }: { admins: readonly PanelAdmin[] }) {
  return (
    <section className="flex min-w-0 flex-col gap-gutter-md">
      <SectionHeader title="Administradores y roles" count={admins.length} />
      <div className="flex min-w-0 flex-col gap-gutter-sm">
        {admins.length === 0 ? (
          <Card className="p-gutter-md text-body-md text-ink-2">
            Todavía no hay usuarios en este ámbito.
          </Card>
        ) : (
          admins.map((admin) => (
            <Card
              key={admin.id}
              className="flex min-w-0 w-full flex-wrap items-center justify-between gap-gutter-md overflow-hidden p-gutter-md"
            >
              <div className="flex min-w-0 flex-1 items-center gap-gutter-md">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 font-label text-label-md text-primary"
                >
                  {initials(admin.name)}
                </span>
                <div className="min-w-0">
                  <p className="min-w-0 truncate text-title-md text-ink" title={admin.name}>
                    {admin.name}
                  </p>
                  <p className="min-w-0 break-all text-body-sm text-ink-2" title={admin.email}>
                    {admin.email}
                  </p>
                </div>
              </div>
              <Badge tone={admin.isSuperadmin ? 'primary' : 'neutral'} className="shrink-0">
                {admin.isSuperadmin ? 'Superadministrador' : ROLE_LABELS[admin.role]}
              </Badge>
            </Card>
          ))
        )}
      </div>
    </section>
  );
}
