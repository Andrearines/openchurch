export interface NavItem {
  label: string;
  href: string;
  iconPath: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Panel',
    href: '/admin/panel',
    iconPath: 'M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z',
  },
  {
    label: 'Usuarios',
    href: '/admin/usuarios',
    iconPath: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20m6-9a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8-2v6m-3-3h6',
  },
  {
    label: 'Sedes',
    href: '/admin/sedes',
    iconPath: 'M4 21V5l8-3 8 3v16M9 21v-5h6v5M8 8h1m6 0h1M8 12h1m6 0h1M8 16h1m6 0h1',
  },
  {
    label: 'Blog',
    href: '/admin/blog',
    iconPath: 'M4 4h16v16H4V4Zm3 4h10v2H7V8Zm0 4h10v2H7v-2Zm0 4h7v2H7v-2Z',
  },
  {
    label: 'Prédicas',
    href: '/admin/predicas',
    iconPath: 'M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3Zm-6-2a6 6 0 0 0 12 0M12 18v3m-4 0h8',
  },
  {
    label: 'Eventos',
    href: '/admin/eventos',
    iconPath: 'M5 5h14v15H5V5Zm0 4h14M9 3v4m6-4v4',
  },
  {
    label: 'Proyectos',
    href: '/admin/proyectos',
    iconPath: 'M3 6h6l2 2h10v11H3V6Z',
  },
  {
    label: 'Cuentas',
    href: '/admin/cuentas',
    iconPath: 'M3 8h18v11H3V8Zm0 4h18M7 15h4',
  },
  {
    label: 'Donaciones',
    href: '/admin/donaciones',
    iconPath: 'M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.65-7 9-7 9Z',
  },
  {
    label: 'Personalizar',
    href: '/admin/personalizar',
    iconPath: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-3a8 8 0 0 0-.2-1.7l2-1.5-2-3.4-2.3 1a8 8 0 0 0-2.9-1.7L14.2 3h-4l-.4 2.7A8 8 0 0 0 6.9 7.4l-2.3-1-2 3.4 2 1.5A8 8 0 0 0 4.4 13c0 .6.1 1.2.2 1.7l-2 1.5 2 3.4 2.3-1a8 8 0 0 0 2.9 1.7l.4 2.7h4l.4-2.7a8 8 0 0 0 2.9-1.7l2.3 1 2-3.4-2-1.5c.1-.5.2-1.1.2-1.7Z',
  },
];
