import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { DEMO_DATA_LABEL } from '@/data/demo/panel';
import type { PanelMetric } from '../domain/panel-summary';

export function StatTile({ metric }: { metric: PanelMetric }) {
  return (
    <Card className="flex min-w-0 flex-col justify-between gap-gutter-sm overflow-hidden p-gutter-lg transition-colors duration-state-change ease-state-change hover:border-primary">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-gutter-sm">
        <p className="min-w-0 break-words text-label-md text-ink-2">{metric.label}</p>
        {metric.isDemo ? <Badge tone="secondary" className="shrink-0">{DEMO_DATA_LABEL}</Badge> : null}
      </div>
      <p className="min-w-0 break-words font-display text-headline-lg tabular-nums text-ink">
        {metric.value}
      </p>
      <p className="min-w-0 break-words text-body-sm text-ink-2">{metric.note}</p>
    </Card>
  );
}
