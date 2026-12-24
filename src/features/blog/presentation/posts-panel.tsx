'use client';

import { Edit } from 'lucide-react';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { PageHeader } from '@/components/ui/page-header';
import { countForFilter, FilterBar } from '@/components/ui/filter-bar';
import { DataTable } from '@/components/ui/data-table';
import Link from 'next/link';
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

  const filtered = posts.filter(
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
      ]
    : [];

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
          count: countForFilter(posts, filter.value, (post, value) => post.status === value),
        }))}
        selectedValue={status}
        onChange={(value) => setStatus(value as PostStatus | '')}
      />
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
    </div>
  );
}
