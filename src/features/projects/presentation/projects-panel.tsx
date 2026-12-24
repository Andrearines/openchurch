'use client';

import { Edit } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { PageHeader } from '@/components/ui/page-header';
import { countForFilter, FilterBar } from '@/components/ui/filter-bar';
import { DataTable } from '@/components/ui/data-table';
import Link from 'next/link';
import { calculateProgress } from '../domain/progress';
import { formatGoal, projectCoverUrl, type Project } from '../domain/project';

const STATUS_FILTERS: readonly { value: string; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'active', label: 'Activos' },
  { value: 'completed', label: 'Completados' },
];

export function ProjectsPanel({
  projects,
  currency,
  scopeLabel,
  canManage,
}: {
  projects: readonly Project[];
  currency: string;
  scopeLabel: string;
  canManage: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<string>('');

  const matchesStatus = (project: Project, value: string): boolean => {
    const progress = calculateProgress(project.checklistItems);
    if (value === 'active') return progress < 100;
    if (value === 'completed') return progress === 100 && project.checklistItems.length > 0;
    return true;
  };

  const filtered = projects.filter((project) => matchesStatus(project, status));

  const columns = [
    { header: 'Título', accessorKey: 'title' },
    {
      header: 'Meta',
      accessorKey: 'goalAmount',
      className: 'tabular-nums text-ink',
      render: (value: unknown) => `Meta: ${formatGoal(value as number, currency)}`,
    },
    {
      header: 'Avance',
      accessorKey: 'checklistItems',
      className: 'tabular-nums',
      render: (value: unknown, row: Project) => {
        const items = value as unknown as readonly { done: boolean }[];
        const progress = calculateProgress(items);
        return (
          <div
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Avance de ${row.title}`}
            className="flex min-w-0 flex-col gap-1"
          >
            <span className="text-body-sm text-ink">
              {progress}%{' '}
              <span className="text-ink-2">({items.length} ítem{items.length !== 1 ? 's' : ''})</span>
            </span>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      header: 'Estado',
      accessorKey: 'checklistItems',
      render: (value: unknown) => {
        const items = value as unknown as readonly { done: boolean }[];
        const progress = calculateProgress(items);
        return progress === 100 && items.length > 0 ? (
          <span className="text-body-sm text-ink">Completado</span>
        ) : (
          <span className="text-body-sm text-ink-2">En curso</span>
        );
      },
    },
  ];

  const rowActions = canManage
    ? [
        {
          label: 'Editar',
          icon: Edit,
          onAction: (row: Project) => {
            void router.push(`/admin/proyectos/${row.id}/editar`);
          },
        },
      ]
    : [];

  return (
    <div className="flex min-w-0 flex-col gap-gutter-lg">
      <PageHeader
        title="Proyectos"
        description={`Ámbito: ${scopeLabel}. Obra y campañas con avance calculado desde el checklist, nunca desde donaciones.`}
        actions={
          canManage ? (
            <Link
              href="/admin/proyectos/nuevo"
              className="inline-flex min-h-11 items-center rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Nuevo proyecto
            </Link>
          ) : null
        }
      />
      <FilterBar
        items={STATUS_FILTERS.map((filter) => ({
          value: filter.value,
          label: filter.label,
          count: countForFilter(projects, filter.value, matchesStatus),
        }))}
        selectedValue={status}
        onChange={setStatus}
      />
      <DataTable<Project>
        columns={columns}
        rows={filtered}
        rowActions={rowActions}
        emptyTitle="Sin proyectos en este ámbito"
        emptyDescription="Crea el primero desde «Nuevo proyecto»."
        emptyAction={
          canManage ? <Link href="/admin/proyectos/nuevo">Crear proyecto</Link> : null
        }
      />
    </div>
  );
}
