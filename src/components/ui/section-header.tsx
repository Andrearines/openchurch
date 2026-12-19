interface SectionHeaderProps {
  title: string;
  id?: string;
  count?: number;
  description?: string;
}

export function SectionHeader({ title, id, count, description }: SectionHeaderProps) {
  return (
    <div className="flex min-w-0 flex-wrap items-end justify-between gap-gutter-sm">
      <div className="flex min-w-0 flex-col gap-gutter-xs">
        <div className="flex min-w-0 flex-wrap items-center gap-gutter-sm">
          <h2 id={id} className="min-w-0 break-words font-display text-headline-md text-ink">
            {title}
          </h2>
          {count !== undefined ? (
            <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-0.5 text-label-md tabular-nums text-on-primary-soft">
              {count}
            </span>
          ) : null}
        </div>
        {description ? (
          <p className="min-w-0 break-words text-body-sm text-ink-2">{description}</p>
        ) : null}
      </div>
    </div>
  );
}
