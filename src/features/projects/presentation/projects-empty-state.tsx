import { Card } from '@/components/ui/card';

export function ProjectsEmptyState() {
  return (
    <Card className="p-gutter-lg text-body-md text-ink-2">
      Todavía no hay proyectos publicados. Pronto compartiremos los avances de la comunidad.
    </Card>
  );
}
