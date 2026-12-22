'use client';

import type { ReactNode } from 'react';

import { Card } from './card';
import { EmptyState } from './empty-state';
import { Skeleton } from './skeleton';

export interface DataTableColumn<T = unknown> {
  header: string;
  accessorKey?: string;
  className?: string;
  render?: (value: unknown, row: T) => ReactNode;
}

export interface DataTableRowAction<T = unknown> {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  onAction: (row: T) => void;
  icon?: React.ComponentType<{
    size?: number;
    strokeWidth?: number;
    className?: string;
  }>;
}

interface DataTableProps<T = unknown> {
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  rowActions?:
    | readonly DataTableRowAction<T>[]
    | ((row: T) => readonly DataTableRowAction<T>[]);
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  loading?: boolean;
  error?: string;
}

function actionButtonClass(variant?: DataTableRowAction['variant']): string {
  switch (variant) {
    case 'primary':
      return 'bg-primary text-on-primary hover:bg-inverse hover:text-on-primary';
    case 'secondary':
      return 'bg-surface-2 text-ink hover:border-primary hover:text-primary';
    case 'danger':
      return 'bg-danger text-on-danger hover:border-danger hover:text-on-danger';
    case 'ghost':
    default:
      return 'text-ink-2 hover:bg-surface-2 hover:text-ink';
  }
}

export function DataTable<T = unknown>({
  columns,
  rows,
  rowActions,
  emptyTitle = 'Sin resultados',
  emptyDescription = 'No hay elementos que mostrar.',
  emptyAction,
  loading,
  error,
}: DataTableProps<T>) {
  if (error) {
    return (
      <Card className="p-gutter-lg text-body-md text-ink-2" role="alert">
        {error}
      </Card>
    );
  }

  const actionsForRow = (row: T): readonly DataTableRowAction<T>[] =>
    typeof rowActions === 'function' ? rowActions(row) : (rowActions ?? []);

  const hasActions = rows.some((row) => actionsForRow(row).length > 0);

  if (loading) {
    return (
      <section className="flex min-w-0 flex-col gap-gutter-sm" aria-label="Cargando listado">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="flex min-w-0 items-center gap-gutter-md p-gutter-md rounded border border-line bg-surface-2"
          >
            <Skeleton className="h-10 w-10 shrink-0 rounded" aria-hidden="true" />
            <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
              <Skeleton className="h-4 w-1/3" aria-hidden="true" />
              <Skeleton className="h-4 w-2/3" aria-hidden="true" />
            </div>
          </div>
        ))}
      </section>
    );
  }

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div className="overflow-x-auto min-w-0" role="region" aria-label="Listado">
      <table className="min-w-full border-collapse border border-line rounded-md text-body-sm">
        <thead className="bg-surface-2 sticky top-0 z-10">
          <tr>
            {columns.map((column) => (
              <th
                key={String(column.accessorKey ?? column.header)}
                scope="col"
                className={`min-w-0 p-gutter-sm text-left text-label-sm text-ink-2 border-b border-line ${column.className ?? ''}`}
              >
                {column.header}
              </th>
            ))}
            {hasActions ? (
              <th scope="col" className="min-w-0 p-gutter-sm text-left text-label-sm text-ink-2">
                Acciones
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row, rowIndex) => {
            const rowId = (row as { id?: string | number }).id ?? rowIndex;
            const actions = actionsForRow(row);
            return (
              <tr
                key={String(rowId)}
                className="bg-surface group last:border-b-0"
              >
                {columns.map((column) => {
                  const value =
                    column.accessorKey != null
                      ? (row as Record<string, unknown>)[column.accessorKey]
                      : undefined;
                  return (
                    <td
                      key={String(column.accessorKey ?? column.header)}
                      className={`p-gutter-sm min-w-0 break-words text-ink border-b border-line ${column.className ?? ''}`}
                    >
                      {column.render ? column.render(value, row) : String(value ?? '')}
                    </td>
                  );
                })}
                {hasActions ? (
                  <td className="p-gutter-sm min-w-0">
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      {actions.map((action) => (
                        <button
                          key={action.label}
                          type="button"
                          onClick={() => action.onAction(row)}
                          aria-label={action.label}
                          title={action.label}
                          className={`pressable inline-flex h-11 w-11 shrink-0 items-center justify-center rounded border border-line bg-surface ${actionButtonClass(action.variant)} transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60`}
                        >
                          {action.icon ? (
                            <action.icon size={18} strokeWidth={1.6} aria-hidden="true" />
                          ) : null}
                        </button>
                      ))}
                    </div>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
