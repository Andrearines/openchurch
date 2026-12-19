interface ProgressProps {
  value: number;
  max?: number;
  label?: string;
  className?: string;
}

export function Progress({ value, max = 100, label, className = '' }: ProgressProps) {
  const upper = max > 0 ? max : 100;
  const bounded = Number.isFinite(value) ? Math.min(Math.max(value, 0), upper) : 0;
  const percent = Math.round((bounded / upper) * 100);

  return (
    <div className={`flex min-w-0 flex-col gap-gutter-xs ${className}`}>
      <div className="flex min-w-0 items-baseline justify-between gap-gutter-sm">
        {label ? <span className="text-body-sm text-ink-2">{label}</span> : null}
        <span className="text-body-sm text-ink tabular-nums">{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={label ?? 'Progreso'}
        aria-valuemin={0}
        aria-valuemax={upper}
        aria-valuenow={bounded}
        className="h-2 w-full overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
