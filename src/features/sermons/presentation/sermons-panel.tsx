'use client';

import { Edit } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { PageHeader } from '@/components/ui/page-header';
import { countForFilter, FilterBar } from '@/components/ui/filter-bar';
import { DataTable } from '@/components/ui/data-table';
import Link from 'next/link';
import { sermonAudioUrl, type Sermon, type SermonStatus } from '../domain/sermon';

const STATUS_FILTERS: readonly { value: SermonStatus | ''; label: string }[] = [
  { value: '', label: 'Todas' },
  { value: 'published', label: 'Publicadas' },
  { value: 'draft', label: 'Borradores' },
];

export function SermonsPanel({
  sermons,
  scopeLabel,
  canEdit,
}: {
  sermons: readonly Sermon[];
  scopeLabel: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<SermonStatus | ''>('');

  const filtered = sermons.filter(
    (sermon) => status === '' || sermon.status === status,
  ) as Sermon[];

  const columns = [
    { header: 'Título', accessorKey: 'title' },
    {
      header: 'Estado',
      accessorKey: 'status',
      render: (value: unknown) =>
        (value as string) === 'published' ? (
          <span className="text-body-sm text-ink">Publicada</span>
        ) : (
          <span className="text-body-sm text-ink-2">Borrador</span>
        ),
    },
    {
      header: 'Predicador',
      accessorKey: 'speaker',
    },
    {
      header: 'Pasaje',
      accessorKey: 'passage',
      className: 'break-all text-body-sm text-ink-2',
    },
    {
      header: 'Audio',
      accessorKey: 'audioKey',
      render: (_value: unknown, row: Sermon) => (
        <a
          href={sermonAudioUrl(row)}
          className="inline-flex min-h-11 items-center text-body-sm text-primary transition-colors duration-state-change ease-state-change hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Escuchar audio
        </a>
      ),
    },
  ];

  const rowActions = canEdit
    ? [
        {
          label: 'Editar',
          icon: Edit,
          onAction: (row: Sermon) => {
            void router.push(`/admin/predicas/${row.id}/editar`);
          },
        },
      ]
    : [];

  return (
    <div className="flex min-w-0 flex-col gap-gutter-lg">
      <PageHeader
        title="Prédicas"
        description={`Ámbito: ${scopeLabel}. Los borradores no son públicos.`}
        actions={
          canEdit ? (
            <Link
              href="/admin/predicas/nuevo"
              className="inline-flex min-h-11 items-center rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Nueva prédica
            </Link>
          ) : null
        }
      />
      <FilterBar
        items={STATUS_FILTERS.map((filter) => ({
          value: filter.value,
          label: filter.label,
          count: countForFilter(sermons, filter.value, (sermon, value) => sermon.status === value),
        }))}
        selectedValue={status}
        onChange={(value) => setStatus(value as SermonStatus | '')}
      />
      <DataTable<Sermon>
        columns={columns}
        rows={filtered}
        rowActions={rowActions}
        emptyTitle="Sin prédicas en este ámbito"
        emptyDescription="Publica la primera desde «Nueva prédica»."
        emptyAction={
          canEdit ? <Link href="/admin/predicas/nuevo">Crear prédica</Link> : null
        }
      />
    </div>
  );
}
