import {
  CalendarDays,
  Church,
  CreditCard,
  FileText,
  FolderKanban,
  Heart,
  LayoutDashboard,
  Mic2,
  SlidersHorizontal,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Panel', href: '/admin/panel', icon: LayoutDashboard },
  { label: 'Usuarios', href: '/admin/usuarios', icon: UsersRound },
  { label: 'Sedes', href: '/admin/sedes', icon: Church },
  { label: 'Blog', href: '/admin/blog', icon: FileText },
  { label: 'Prédicas', href: '/admin/predicas', icon: Mic2 },
  { label: 'Eventos', href: '/admin/eventos', icon: CalendarDays },
  { label: 'Proyectos', href: '/admin/proyectos', icon: FolderKanban },
  { label: 'Cuentas', href: '/admin/cuentas', icon: CreditCard },
  { label: 'Donaciones', href: '/admin/donaciones', icon: Heart },
  { label: 'Personalizar', href: '/admin/personalizar', icon: SlidersHorizontal },
];

/** Única fuente del estado activo: lo usan barra, sidebar, móvil, drawer y migas. */
export function isNavItemActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (pathname === href) return true;
  if (href === '/admin/panel' && pathname === '/admin') return true;
  return pathname.startsWith(`${href}/`);
}
