import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import type { PanelMetric, PanelMetricId } from '../domain/panel-summary';

export interface PanelMetricEmptyCopy {
  title: string;
  description: string;
  actionLabel: string;
  href: string;
}

export const PANEL_METRIC_EMPTY: Record<PanelMetricId, PanelMetricEmptyCopy> = {
  sedes: {
    title: 'Aún no hay sedes registradas',
    description: 'Crea la primera sede para verla aquí.',
    actionLabel: 'Gestionar sedes',
    href: '/admin/sedes',
  },
  users: {
    title: 'Aún no hay usuarios en este ámbito',
    description: 'Invita al primer usuario para verlo aquí.',
    actionLabel: 'Gestionar usuarios',
    href: '/admin/usuarios',
  },
  posts: {
    title: 'Aún no hay publicaciones',
    description: 'Añade tu primer artículo para verlo aquí.',
    actionLabel: 'Añadir publicación',
    href: '/admin/blog/nuevo',
  },
  sermons: {
    title: 'Aún no hay prédicas',
    description: 'Añade tu primera prédica con su audio para verla aquí.',
    actionLabel: 'Añadir prédica',
    href: '/admin/predicas/nuevo',
  },
  events: {
    title: 'Aún no hay eventos',
    description: 'Añade el primer evento para verlo aquí.',
    actionLabel: 'Añadir evento',
    href: '/admin/eventos/nuevo',
  },
  projects: {
    title: 'Aún no hay proyectos',
    description: 'Añade tu primer proyecto o campaña para verlo aquí.',
    actionLabel: 'Añadir proyecto',
    href: '/admin/proyectos/nuevo',
  },
  donations: {
    title: 'Aún no hay donaciones confirmadas',
    description:
      'Cuando confirmes la primera ofrenda, verás aquí su total. Solo se muestran donaciones confirmadas.',
    actionLabel: 'Ver donaciones',
    href: '/admin/donaciones',
  },
};

const ACTION_LINK_CLASS =
  'inline-flex min-h-11 items-center text-body-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

export function StatTile({ metric }: { metric: PanelMetric }) {
  if (metric.count === 0) {
    const copy = PANEL_METRIC_EMPTY[metric.id];
    return (
      <EmptyState
        title={copy.title}
        description={copy.description}
        action={
          <Link href={copy.href} className={ACTION_LINK_CLASS}>
            {copy.actionLabel}
          </Link>
        }
      />
    );
  }

  return (
    <Card className="flex min-w-0 flex-col justify-between gap-gutter-sm overflow-hidden p-gutter-lg transition-colors duration-state-change ease-state-change hover:border-primary">
      <p className="min-w-0 break-words text-label-md text-ink-2">{metric.label}</p>
      <p className="min-w-0 break-words font-display text-headline-lg tabular-nums text-ink">
        {metric.value}
      </p>
      <p className="min-w-0 break-words text-body-sm text-ink-2">{metric.note}</p>
    </Card>
  );
}
