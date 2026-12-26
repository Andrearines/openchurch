'use client';

import { Edit, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

import { PageHeader } from '@/components/ui/page-header';
import { countForFilter, FilterBar } from '@/components/ui/filter-bar';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable } from '@/components/ui/data-table';
import Link from 'next/link';
import { deleteSermonAction } from '../actions/sermon-actions';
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
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [syncedSermons, setSyncedSermons] = useState(sermons);
  const [confirming, setConfirming] = useState<Sermon | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const feedbackRef = useRef<HTMLParagraphElement>(null);

  if (sermons !== syncedSermons) {
    setSyncedSermons(sermons);
    setRemovedIds(new Set());
  }

  useEffect(() => {
    if (deleteError || deleteSuccess) feedbackRef.current?.focus();
  }, [deleteError, deleteSuccess]);

  const visibleSermons = sermons.filter((sermon) => !removedIds.has(sermon.id));
  const filtered = visibleSermons.filter(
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
        {
          label: 'Eliminar',
          icon: Trash2,
          variant: 'danger' as const,
          onAction: (row: Sermon) => setConfirming(row),
        },
      ]
    : [];

  function confirmDelete() {
    if (!confirming || pending) return;
    const target = confirming;
    const formData = new FormData();
    formData.set('sermonId', target.id);
    setDeleteError(null);
    setDeleteSuccess(null);
    startTransition(async () => {
      try {
        const result = await deleteSermonAction({ error: null, success: null }, formData);
        if (result.error) {
          setDeleteError(result.error);
          setConfirming(null);
          return;
        }
        if (!result.success) {
          setDeleteError('No se pudo eliminar la prédica. Inténtalo de nuevo.');
          setConfirming(null);
          return;
        }
        setRemovedIds((current) => {
          const next = new Set(current);
          next.add(target.id);
          return next;
        });
        setDeleteSuccess(result.success);
        setConfirming(null);
      } catch {
        setDeleteError('No se pudo eliminar la prédica. Inténtalo de nuevo.');
        setConfirming(null);
      }
    });
  }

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
          count: countForFilter(visibleSermons, filter.value, (sermon, value) => sermon.status === value),
        }))}
        selectedValue={status}
        onChange={(value) => setStatus(value as SermonStatus | '')}
      />
      {deleteError ? (
        <p
          ref={feedbackRef}
          role="alert"
          tabIndex={-1}
          className="text-body-sm text-danger focus:outline-none"
        >
          {deleteError}
        </p>
      ) : null}
      {deleteSuccess ? (
        <p
          ref={feedbackRef}
          role="status"
          tabIndex={-1}
          className="text-body-sm text-success focus:outline-none"
        >
          {deleteSuccess}
        </p>
      ) : null}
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
      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={confirmDelete}
        title="Eliminar prédica"
        description={
          confirming
            ? `Se eliminará la prédica «${confirming.title}» junto con su audio y portada. Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar prédica"
        pending={pending}
      />
    </div>
  );
}
