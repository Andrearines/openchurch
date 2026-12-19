import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  eyebrow?: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, eyebrow, description, actions }: PageHeaderProps) {
  return (
    <header className="flex min-w-0 flex-wrap items-end justify-between gap-gutter-md border-b border-line pb-gutter-md">
      <div className="flex min-w-0 flex-col gap-gutter-xs">
        {eyebrow ? (
          <p className="text-label-md uppercase tracking-wide text-ink-2">{eyebrow}</p>
        ) : null}
        <h1 className="min-w-0 break-words font-display text-headline-lg text-ink">{title}</h1>
        {description ? (
          <p className="measure min-w-0 break-words text-body-lg text-ink-2">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex min-w-0 flex-wrap items-center gap-gutter-sm">{actions}</div> : null}
    </header>
  );
}
