import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import type { PanelSettingItem } from '../domain/panel-summary';

export function SettingsList({ settings }: { settings: readonly PanelSettingItem[] }) {
  return (
    <section className="flex min-w-0 flex-col gap-gutter-md">
      <SectionHeader title="Configuración" count={settings.length} />
      <div className="flex min-w-0 flex-col gap-gutter-sm">
        {settings.map((setting) => (
          <Card
            key={setting.id}
            className="flex min-w-0 w-full flex-wrap items-center justify-between gap-gutter-md overflow-hidden p-gutter-md"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
              <p className="min-w-0 break-words text-title-md text-ink">{setting.label}</p>
              <p className="min-w-0 break-all text-body-sm text-ink-2" title={setting.value}>
                {setting.value}
              </p>
            </div>
            <Badge tone={setting.state === 'upcoming' ? 'tertiary' : 'neutral'} className="shrink-0">
              {setting.state === 'upcoming' ? 'Próximamente' : 'Vigente'}
            </Badge>
          </Card>
        ))}
      </div>
    </section>
  );
}
