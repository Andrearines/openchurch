import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <section
      data-state="empty"
      className="flex min-w-0 flex-col items-start gap-gutter-sm rounded-md border border-line bg-surface p-gutter-lg"
    >
      <h2 className="font-display text-headline-md text-ink">{title}</h2>
      {description ? <p className="measure text-body-md text-ink-2">{description}</p> : null}
      {action}
    </section>
  );
}
