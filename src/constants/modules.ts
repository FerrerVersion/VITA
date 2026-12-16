import {
  House, CircleCheck, ShoppingBasket, CalendarDays, StickyNote, CalendarHeart, Sparkles, Images, Gem, Wallet,
  ChartPie, Target, PiggyBank, Plane, Compass, UtensilsCrossed, ChefHat, Package, Wrench, PawPrint, Car,
  FileText, Users, ChartColumn, Bell, UserRound, Settings, Sun, FolderKanban, Star, BookHeart, Repeat, ListChecks, Timer,
  HeartPulse, Dumbbell, Home, Receipt, Landmark, Scale, TrendingUp, CalendarRange, FileBarChart, Workflow, LayoutTemplate,
  Tags, History, Trash2, Luggage, BookCheck, type LucideIcon,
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

export const SECTIONS = ['Organización', 'Vida personal', 'Economía', 'Objetivos y productividad', 'Salud', 'Viajes', 'Hogar', 'Sistema'] as const;

export const MODULES: ModuleMeta[] = [
  { key: 'dashboard', label: 'Inicio', path: '/', icon: House, section: 'Organización', color: '#78998C' },
  { key: 'myDay', label: 'Mi día', path: '/mi-dia', icon: Sun, section: 'Organización', color: '#E5A94D' },
  { key: 'tasks', label: 'Tareas', path: '/tareas', icon: CircleCheck, section: 'Organización', color: '#4F7063', table: 'tasks' },
  { key: 'calendar', label: 'Calendario', path: '/calendario', icon: CalendarDays, section: 'Organización', color: '#8298C5', table: 'events' },
  { key: 'shopping', label: 'Lista de compra', short: 'Compra', path: '/compra', icon: ShoppingBasket, section: 'Organización', color: '#6E9E7A', table: 'shoppingLists' },
  { key: 'notes', label: 'Notas', path: '/notas', icon: StickyNote, section: 'Organización', color: '#C9A15A', table: 'notes' },
  { key: 'projects', label: 'Proyectos', path: '/proyectos', icon: FolderKanban, section: 'Organización', color: '#5F7FB5', table: 'projects' },
  { key: 'favorites', label: 'Favoritos', path: '/favoritos', icon: Star, section: 'Organización', color: '#E5A94D' },
  { key: 'plans', label: 'Planes', path: '/planes', icon: Sparkles, section: 'Vida personal', color: '#9A86C5', table: 'plans' },
  { key: 'memories', label: 'Recuerdos', path: '/recuerdos', icon: Images, section: 'Vida personal', color: '#C58C6E', table: 'memories' },
  { key: 'importantDates', label: 'Fechas importantes', short: 'Fechas', path: '/fechas', icon: CalendarHeart, section: 'Vida personal', color: '#D07A8C', table: 'importantDates' },
  { key: 'wishlist', label: 'Lista de deseos', short: 'Deseos', path: '/deseos', icon: Gem, section: 'Vida personal', color: '#B488B8', table: 'wishes' },
  { key: 'journal', label: 'Diario', path: '/diario', icon: BookHeart, section: 'Vida personal', color: '#C27B8E', table: 'journal' },
  { key: 'contacts', label: 'Personas', path: '/personas', icon: Users, section: 'Vida personal', color: '#7FA3A8', table: 'contacts' },
  { key: 'finances', label: 'Economía', short: 'Economía', path: '/economia', icon: Wallet, section: 'Economía', color: '#4F7063', table: 'transactions' },
  { key: 'budgets', label: 'Presupuestos', path: '/presupuestos', icon: ChartPie, section: 'Economía', color: '#8298C5', table: 'budgets' },
  { key: 'subscriptions', label: 'Suscripciones', path: '/economia/suscripciones', icon: Receipt, section: 'Economía', color: '#B07AA8', table: 'subscriptions' },
  { key: 'loans', label: 'Préstamos', path: '/economia/prestamos', icon: Landmark, section: 'Economía', color: '#7D8A99', table: 'loans' },
  { key: 'wealth', label: 'Patrimonio', path: '/economia/patrimonio', icon: Scale, section: 'Economía', color: '#5E8C6A', table: 'wealthItems' },
  { key: 'forecast', label: 'Previsiones', path: '/economia/previsiones', icon: TrendingUp, section: 'Economía', color: '#5F95B5' },
  { key: 'financeCalendar', label: 'Calendario financiero', short: 'Pagos', path: '/economia/calendario', icon: CalendarRange, section: 'Economía', color: '#C9A15A' },
  { key: 'monthlyClose', label: 'Cierres mensuales', short: 'Cierres', path: '/economia/cierres', icon: BookCheck, section: 'Economía', color: '#6E9E7A' },
  { key: 'goals', label: 'Objetivos', path: '/objetivos', icon: Target, section: 'Objetivos y productividad', color: '#D08A5C', table: 'goals' },
  { key: 'savings', label: 'Huchas virtuales', short: 'Huchas', path: '/huchas', icon: PiggyBank, section: 'Objetivos y productividad', color: '#E09BA8', table: 'savings' },
  { key: 'habits', label: 'Hábitos', path: '/habitos', icon: Repeat, section: 'Objetivos y productividad', color: '#36A269', table: 'habits' },
  { key: 'routines', label: 'Rutinas', path: '/rutinas', icon: ListChecks, section: 'Objetivos y productividad', color: '#8A7FC5', table: 'routines' },
  { key: 'focus', label: 'Concentración', path: '/concentracion', icon: Timer, section: 'Objetivos y productividad', color: '#5F7FB5' },
  { key: 'health', label: 'Salud', path: '/salud', icon: HeartPulse, section: 'Salud', color: '#D65C6C', table: 'healthLogs' },
  { key: 'training', label: 'Entrenamiento', path: '/entrenamiento', icon: Dumbbell, section: 'Salud', color: '#D0834F', table: 'workoutSessions' },
  { key: 'travel', label: 'Viajes', path: '/viajes', icon: Plane, section: 'Viajes', color: '#5F95B5', table: 'trips' },
  { key: 'destinations', label: 'Destinos pendientes', short: 'Destinos', path: '/destinos', icon: Compass, section: 'Viajes', color: '#6FA79A', table: 'destinations' },
  { key: 'tripMode', label: 'Modo viaje', path: '/viajes/modo', icon: Luggage, section: 'Viajes', color: '#4F86B0' },
  { key: 'homes', label: 'Viviendas', path: '/viviendas', icon: Home, section: 'Hogar', color: '#A07B5A', table: 'homes' },
  { key: 'inventory', label: 'Inventario', path: '/inventario', icon: Package, section: 'Hogar', color: '#8A9A6E', table: 'inventory' },
  { key: 'recipes', label: 'Recetas', path: '/recetas', icon: ChefHat, section: 'Hogar', color: '#D08A5C', table: 'recipes' },
  { key: 'meals', label: 'Planificador de comidas', short: 'Comidas', path: '/alimentacion', icon: UtensilsCrossed, section: 'Hogar', color: '#C9A15A', table: 'meals' },
  { key: 'maintenance', label: 'Mantenimiento', path: '/mantenimiento', icon: Wrench, section: 'Hogar', color: '#7D8A99', table: 'maintenance' },
  { key: 'pets', label: 'Mascotas', path: '/mascotas', icon: PawPrint, section: 'Hogar', color: '#B5895F', table: 'pets' },
  { key: 'vehicles', label: 'Vehículos', path: '/vehiculos', icon: Car, section: 'Hogar', color: '#6B7FA8', table: 'vehicles' },
  { key: 'documents', label: 'Documentos', path: '/documentos', icon: FileText, section: 'Hogar', color: '#8C8C7A', table: 'documents' },
  { key: 'statistics', label: 'Estadísticas', path: '/estadisticas', icon: ChartColumn, section: 'Sistema', color: '#8298C5' },
  { key: 'reports', label: 'Informes', path: '/informes', icon: FileBarChart, section: 'Sistema', color: '#9A86C5' },
  { key: 'automations', label: 'Automatizaciones', path: '/automatizaciones', icon: Workflow, section: 'Sistema', color: '#5F95B5', table: 'automations' },
  { key: 'templates', label: 'Plantillas', path: '/plantillas', icon: LayoutTemplate, section: 'Sistema', color: '#8A9A6E', table: 'templates' },
  { key: 'tags', label: 'Etiquetas', path: '/etiquetas', icon: Tags, section: 'Sistema', color: '#D08A5C', table: 'tags' },
  { key: 'activity', label: 'Actividad', path: '/actividad', icon: History, section: 'Sistema', color: '#7D877F' },
  { key: 'notifications', label: 'Notificaciones', path: '/notificaciones', icon: Bell, section: 'Sistema', color: '#E5A94D', table: 'notifications' },
  { key: 'trash', label: 'Papelera', path: '/papelera', icon: Trash2, section: 'Sistema', color: '#A3615A' },
  { key: 'profile', label: 'Perfil', path: '/perfil', icon: UserRound, section: 'Sistema', color: '#78998C' },
  { key: 'settings', label: 'Ajustes', path: '/ajustes', icon: Settings, section: 'Sistema', color: '#7D877F' },
];

export const MODULE_BY_KEY = Object.fromEntries(MODULES.map((m) => [m.key, m])) as Record<string, ModuleMeta>;
export const MODULE_BY_TABLE = Object.fromEntries(MODULES.filter((m) => m.table).map((m) => [m.table!, m])) as Record<string, ModuleMeta>;
