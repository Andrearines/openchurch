export function ProgressBar({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-gutter-xs">
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="text-label-md text-ink-2">{label}</span>
        <span className="text-label-md tabular-nums text-ink">{value}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className="h-2 w-full overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className="h-full rounded-full bg-secondary transition-all duration-state-change ease-state-change"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}
