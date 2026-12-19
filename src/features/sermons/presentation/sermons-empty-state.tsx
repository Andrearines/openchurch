import { Card } from '@/components/ui/card';

export function SermonsEmptyState() {
  return (
    <Card className="p-gutter-lg text-body-md text-ink-2">
      Todavía no hay prédicas publicadas. Vuelve pronto para escuchar la Palabra con nosotros.
    </Card>
  );
}
