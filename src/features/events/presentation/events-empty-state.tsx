import { Card } from '@/components/ui/card';

export function EventsEmptyState() {
  return (
    <Card className="p-gutter-lg text-body-md text-ink-2">
      Todavía no hay eventos programados. Pronto compartiremos nuestra agenda contigo.
    </Card>
  );
}
