'use client';

import { Edit, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

import { PageHeader } from '@/components/ui/page-header';
import { countForFilter, FilterBar } from '@/components/ui/filter-bar';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable } from '@/components/ui/data-table';
import Link from 'next/link';
import { deletePostAction } from '../actions/post-actions';
import type { Post, PostStatus } from '../domain/post';

const STATUS_FILTERS: readonly { value: PostStatus | ''; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'published', label: 'Publicados' },
  { value: 'draft', label: 'Borradores' },
];

export function PostsPanel({
  posts,
  scopeLabel,
  canEdit,
}: {
  posts: readonly Post[];
  scopeLabel: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<PostStatus | ''>('');
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [syncedPosts, setSyncedPosts] = useState(posts);
  const [confirming, setConfirming] = useState<Post | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const feedbackRef = useRef<HTMLParagraphElement>(null);

  if (posts !== syncedPosts) {
    setSyncedPosts(posts);
    setRemovedIds(new Set());
  }

  useEffect(() => {
    if (deleteError || deleteSuccess) feedbackRef.current?.focus();
  }, [deleteError, deleteSuccess]);

  const visiblePosts = posts.filter((post) => !removedIds.has(post.id));
  const filtered = visiblePosts.filter(
    (post) => status === '' || post.status === status,
  );

  const columns = [
    { header: 'Título', accessorKey: 'title' },
    {
      header: 'Estado',
      accessorKey: 'status',
      render: (value: unknown) =>
        (value as string) === 'published' ? (
          <span className="text-body-sm text-ink">Publicado</span>
        ) : (
          <span className="text-body-sm text-ink-2">Borrador</span>
        ),
    },
    {
      header: 'Publicado',
      accessorKey: 'publishedAt',
      render: (value: unknown) =>
        value ? new Date(value as Date).toLocaleDateString('es-ES') : '—',
    },
    {
      header: 'Slug',
      accessorKey: 'slug',
      className: 'break-all text-body-sm text-ink-2',
    },
  ];

  const rowActions = canEdit
    ? [
        {
          label: 'Editar',
          icon: Edit,
          onAction: (row: Post) => {
            void router.push(`/admin/blog/${row.id}/editar`);
          },
        },
        {
          label: 'Eliminar',
          icon: Trash2,
          variant: 'danger' as const,
          onAction: (row: Post) => setConfirming(row),
        },
      ]
    : [];

  function confirmDelete() {
    if (!confirming || pending) return;
    const target = confirming;
    const formData = new FormData();
    formData.set('postId', target.id);
    setDeleteError(null);
    setDeleteSuccess(null);
    startTransition(async () => {
      try {
        const result = await deletePostAction({ error: null, success: null }, formData);
        if (result.error) {
          setDeleteError(result.error);
          setConfirming(null);
          return;
        }
        if (!result.success) {
          setDeleteError('No se pudo eliminar el artículo. Inténtalo de nuevo.');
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
        setDeleteError('No se pudo eliminar el artículo. Inténtalo de nuevo.');
        setConfirming(null);
      }
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-gutter-lg">
      <PageHeader
        title="Blog"
        description={`Ámbito: ${scopeLabel}. Los borradores no son públicos.`}
        actions={
          canEdit ? (
            <Link
              href="/admin/blog/nuevo"
              className="inline-flex min-h-11 items-center rounded bg-primary px-gutter-md py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-inverse focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Nuevo artículo
            </Link>
          ) : null
        }
      />
      <FilterBar
        items={STATUS_FILTERS.map((filter) => ({
          value: filter.value,
          label: filter.label,
          count: countForFilter(visiblePosts, filter.value, (post, value) => post.status === value),
        }))}
        selectedValue={status}
        onChange={(value) => setStatus(value as PostStatus | '')}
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
      <DataTable<Post>
        columns={columns}
        rows={filtered}
        rowActions={rowActions}
        emptyTitle="Sin artículos en este ámbito"
        emptyDescription="Publica el primero desde «Nuevo artículo»."
        emptyAction={
          canEdit ? <Link href="/admin/blog/nuevo">Crear artículo</Link> : null
        }
      />
      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={confirmDelete}
        title="Eliminar artículo"
        description={
          confirming
            ? `Se eliminará el artículo «${confirming.title}». Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar artículo"
        pending={pending}
      />
    </div>
  );
}
