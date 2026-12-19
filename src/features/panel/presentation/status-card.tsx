import { Card } from '@/components/ui/card';

export interface StatusCardFact {
  label: string;
  value: string;
  numeric?: boolean;
}

export function StatusCard({ facts }: { facts: readonly StatusCardFact[] }) {
  return (
    <Card className="flex min-w-0 w-full flex-col gap-gutter-md overflow-hidden p-gutter-lg">
      <p className="min-w-0 break-words text-label-md text-primary">Datos de tu instalación</p>
      <div className="grid w-full min-w-0 grid-cols-1 gap-gutter-sm sm:grid-cols-2 md:grid-cols-3">
        {facts.map((fact) => (
          <div
            key={fact.label}
            className="flex min-w-0 flex-col gap-0.5 rounded border border-line bg-surface-2 p-3"
          >
            <span className="text-label-sm text-ink-2">{fact.label}</span>
            <span
              className={`min-w-0 break-words text-title-md text-ink ${fact.numeric ? 'tabular-nums' : ''}`}
            >
              {fact.value}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
