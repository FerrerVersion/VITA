import {
  House, CircleCheck, ShoppingBasket, CalendarDays, StickyNote, CalendarHeart, Sparkles, Images, Gem, Wallet,
  ChartPie, Target, PiggyBank, Plane, Compass, UtensilsCrossed, ChefHat, Package, Wrench, PawPrint, Car,
  FileText, Users, ChartColumn, Bell, UserRound, Settings, type LucideIcon,
} from 'lucide-react';

export interface ModuleMeta {
  key: string;
  label: string;
  short?: string;
  path: string;
  icon: LucideIcon;
  section: string;
  color: string;
  table?: string;
}

export const SECTIONS = ['Organización', 'Vida personal', 'Economía', 'Viajes', 'Hogar', 'Aplicación'] as const;

export const MODULES: ModuleMeta[] = [
  { key: 'dashboard', label: 'Inicio', path: '/', icon: House, section: 'Organización', color: '#78998C' },
  { key: 'tasks', label: 'Tareas', path: '/tareas', icon: CircleCheck, section: 'Organización', color: '#4F7063', table: 'tasks' },
  { key: 'shopping', label: 'Lista de compra', short: 'Compra', path: '/compra', icon: ShoppingBasket, section: 'Organización', color: '#6E9E7A', table: 'shoppingLists' },
  { key: 'calendar', label: 'Calendario', path: '/calendario', icon: CalendarDays, section: 'Organización', color: '#8298C5', table: 'events' },
  { key: 'notes', label: 'Notas', path: '/notas', icon: StickyNote, section: 'Organización', color: '#C9A15A', table: 'notes' },
  { key: 'importantDates', label: 'Fechas importantes', short: 'Fechas', path: '/fechas', icon: CalendarHeart, section: 'Vida personal', color: '#D07A8C', table: 'importantDates' },
  { key: 'plans', label: 'Planes', path: '/planes', icon: Sparkles, section: 'Vida personal', color: '#9A86C5', table: 'plans' },
  { key: 'memories', label: 'Recuerdos', path: '/recuerdos', icon: Images, section: 'Vida personal', color: '#C58C6E', table: 'memories' },
  { key: 'wishlist', label: 'Lista de deseos', short: 'Deseos', path: '/deseos', icon: Gem, section: 'Vida personal', color: '#B488B8', table: 'wishes' },
  { key: 'contacts', label: 'Personas', path: '/personas', icon: Users, section: 'Vida personal', color: '#7FA3A8', table: 'contacts' },
  { key: 'finances', label: 'Gastos e ingresos', short: 'Economía', path: '/economia', icon: Wallet, section: 'Economía', color: '#4F7063', table: 'transactions' },
  { key: 'budgets', label: 'Presupuestos', path: '/presupuestos', icon: ChartPie, section: 'Economía', color: '#8298C5', table: 'budgets' },
  { key: 'goals', label: 'Objetivos', path: '/objetivos', icon: Target, section: 'Economía', color: '#D08A5C', table: 'goals' },
  { key: 'savings', label: 'Huchas virtuales', short: 'Huchas', path: '/huchas', icon: PiggyBank, section: 'Economía', color: '#E09BA8', table: 'savings' },
  { key: 'travel', label: 'Viajes', path: '/viajes', icon: Plane, section: 'Viajes', color: '#5F95B5', table: 'trips' },
  { key: 'destinations', label: 'Destinos pendientes', short: 'Destinos', path: '/destinos', icon: Compass, section: 'Viajes', color: '#6FA79A', table: 'destinations' },
  { key: 'meals', label: 'Alimentación', path: '/alimentacion', icon: UtensilsCrossed, section: 'Hogar', color: '#C9A15A', table: 'meals' },
  { key: 'recipes', label: 'Recetas', path: '/recetas', icon: ChefHat, section: 'Hogar', color: '#D08A5C', table: 'recipes' },
  { key: 'inventory', label: 'Inventario', path: '/inventario', icon: Package, section: 'Hogar', color: '#8A9A6E', table: 'inventory' },
  { key: 'maintenance', label: 'Mantenimiento', path: '/mantenimiento', icon: Wrench, section: 'Hogar', color: '#7D8A99', table: 'maintenance' },
  { key: 'pets', label: 'Mascotas', path: '/mascotas', icon: PawPrint, section: 'Hogar', color: '#B5895F', table: 'pets' },
  { key: 'vehicles', label: 'Vehículos', path: '/vehiculos', icon: Car, section: 'Hogar', color: '#6B7FA8', table: 'vehicles' },
  { key: 'documents', label: 'Documentos', path: '/documentos', icon: FileText, section: 'Hogar', color: '#8C8C7A', table: 'documents' },
  { key: 'statistics', label: 'Estadísticas', path: '/estadisticas', icon: ChartColumn, section: 'Aplicación', color: '#8298C5' },
  { key: 'notifications', label: 'Notificaciones', path: '/notificaciones', icon: Bell, section: 'Aplicación', color: '#E5A94D', table: 'notifications' },
  { key: 'profile', label: 'Perfil', path: '/perfil', icon: UserRound, section: 'Aplicación', color: '#78998C' },
  { key: 'settings', label: 'Ajustes', path: '/ajustes', icon: Settings, section: 'Aplicación', color: '#7D877F' },
];

export const MODULE_BY_KEY = Object.fromEntries(MODULES.map((m) => [m.key, m])) as Record<string, ModuleMeta>;
export const MODULE_BY_TABLE = Object.fromEntries(MODULES.filter((m) => m.table).map((m) => [m.table!, m])) as Record<string, ModuleMeta>;
