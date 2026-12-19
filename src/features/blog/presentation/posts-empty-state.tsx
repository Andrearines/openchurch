import { Card } from '@/components/ui/card';

export function PostsEmptyState() {
  return (
    <Card className="p-gutter-lg text-body-md text-ink-2">
      Todavía no hay artículos publicados. Vuelve pronto para leer las novedades de la comunidad.
    </Card>
  );
}
