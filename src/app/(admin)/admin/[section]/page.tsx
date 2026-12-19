import { Card } from '@/components/ui/card';
import { notFound } from 'next/navigation';

const SECTION_COPY: Record<string, { title: string; description: string }> = {
  blog: {
    title: 'Blog',
    description: 'Artículos y noticias de tu iglesia, publicados en el sitio web.',
  },
  predicas: {
    title: 'Prédicas',
    description: 'Mensajes con audio que podrás publicar y escuchar desde el sitio.',
  },
  eventos: {
    title: 'Eventos',
    description: 'Calendario de actividades compartidas entre todas tus sedes.',
  },
  proyectos: {
    title: 'Proyectos',
    description: 'Campañas y avance de obras, con listas de tareas por completar.',
  },
  donaciones: {
    title: 'Donaciones',
    description:
      'Cuentas bancarias por sede y ofrendas autodeclaradas, confirmadas desde el panel de cada comunidad.',
  },
  ajustes: {
    title: 'Ajustes',
    description: 'Datos de la iglesia, identidad visual y configuración general.',
  },
};

export default async function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const copy = SECTION_COPY[section];
  if (!copy) notFound();

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-sm">
        <h1 className="font-display text-headline-lg text-ink">{copy.title}</h1>
        <p className="text-body-md text-ink-2">{copy.description}</p>
      </div>
      <Card className="p-gutter-lg">
        <p className="text-body-md text-ink-2">
          Esta sección estará disponible en una próxima entrega. Mientras tanto, tu instalación ya
          funciona y el sitio público puede visitarse.
        </p>
      </Card>
    </div>
  );
}
