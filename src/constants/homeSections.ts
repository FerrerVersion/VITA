import { Activity, ArrowDownLeft, ArrowUpRight, CreditCard, HandCoins, Landmark, Scale, Wallet, type LucideIcon } from 'lucide-react';
import { MODULE_BY_KEY } from './modules';

export interface HomeSectionMeta {
  key: string;
  label: string;
  description: string;
  icon: LucideIcon;
  color: string;
  /** Página del módulo (para «Ver todo»). */
  path?: string;
}

const fromModule = (key: string, label: string, description: string): HomeSectionMeta => {
  const m = MODULE_BY_KEY[key];
  return { key, label, description, icon: m.icon, color: m.color, path: m.path };
};

/** Todas las secciones que pueden mostrarse en Inicio, en su orden predeterminado. */
export const HOME_SECTIONS: HomeSectionMeta[] = [
  fromModule('myDay', 'Mi día', 'Lo previsto para hoy y tu progreso'),
  fromModule('tasks', 'Tareas', 'Tareas de hoy y atrasadas'),
  fromModule('shopping', 'Lista de la compra', 'Productos pendientes de comprar'),
  fromModule('calendar', 'Calendario', 'Lo que tienes en los próximos 14 días'),
  fromModule('notes', 'Notas', 'Notas fijadas y más recientes'),
  fromModule('importantDates', 'Fechas importantes', 'Cumpleaños y aniversarios cercanos'),
  fromModule('plans', 'Planes', 'Próximos planes e ideas'),
  fromModule('memories', 'Recuerdos', 'Tus últimos recuerdos con fotos'),
  fromModule('wishlist', 'Lista de deseos', 'Deseos pendientes por prioridad'),
  { key: 'economy', label: 'Economía', description: 'Balance del mes: ingresos y gastos', icon: Landmark, color: '#4F7063', path: '/economia' },
  fromModule('finances', 'Gastos e ingresos', 'Últimos movimientos registrados'),
  { key: 'totalBalance', label: 'Saldo total', description: 'Saldo de las cuentas incluidas en el balance', icon: Wallet, color: '#4F7063', path: '/economia' },
  { key: 'accountsSummary', label: 'Resumen de cuentas', description: 'Saldo de cada cuenta activa', icon: Landmark, color: '#5F95B5', path: '/economia?tab=accounts' },
  { key: 'accountCards', label: 'Cuenta específica', description: 'Tarjetas de las cuentas que elijas', icon: CreditCard, color: '#8298C5', path: '/economia?tab=accounts' },
  { key: 'recentExpenses', label: 'Gastos recientes', description: 'Tus últimos gastos', icon: ArrowUpRight, color: '#D65C5C', path: '/economia?tab=movements' },
  { key: 'recentIncome', label: 'Ingresos recientes', description: 'Tus últimos ingresos', icon: ArrowDownLeft, color: '#36A269', path: '/economia?tab=movements' },
  { key: 'debts', label: 'Deudas pendientes', description: 'Quién debe a quién en los gastos compartidos', icon: Scale, color: '#D08A5C', path: '/economia?tab=shared' },
  { key: 'contributions', label: 'Aportaciones compartidas', description: 'Lo que aporta cada titular a las cuentas compartidas', icon: HandCoins, color: '#6E9E7A', path: '/economia?tab=shared' },
  fromModule('budgets', 'Presupuestos', 'Cuánto llevas gastado de cada presupuesto'),
  fromModule('goals', 'Objetivos', 'Progreso de tus objetivos activos'),
  fromModule('savings', 'Huchas virtuales', 'Lo ahorrado en cada hucha'),
  fromModule('travel', 'Viajes', 'Tu próximo viaje y su cuenta atrás'),
  fromModule('destinations', 'Destinos pendientes', 'Lugares que quieres visitar'),
  fromModule('meals', 'Alimentación', 'El menú de hoy'),
  fromModule('recipes', 'Recetas', 'Tus recetas favoritas y mejor valoradas'),
  fromModule('inventory', 'Inventario', 'Productos con poco stock o a punto de caducar'),
  fromModule('maintenance', 'Mantenimiento del hogar', 'Tareas del hogar próximas o atrasadas'),
  fromModule('pets', 'Mascotas', 'Tus mascotas de un vistazo'),
  fromModule('vehicles', 'Vehículos', 'Tus vehículos y su kilometraje'),
  fromModule('documents', 'Documentos', 'Documentos caducados o que caducan pronto'),
  fromModule('habits', 'Hábitos', 'Hábitos de hoy y rachas'),
  fromModule('routines', 'Rutinas', 'Rutinas programadas para hoy'),
  fromModule('health', 'Salud', 'Agua, peso, sueño y ánimo de hoy'),
  fromModule('training', 'Entrenamiento', 'Sesiones de la semana y la última'),
  fromModule('subscriptions', 'Suscripciones', 'Gasto mensual y próximos cobros'),
  fromModule('loans', 'Préstamos', 'Pendiente y próxima cuota'),
  fromModule('wealth', 'Patrimonio', 'Activos, pasivos y patrimonio neto'),
  fromModule('forecast', 'Previsión', 'Saldo previsto a 30 días'),
  fromModule('projects', 'Proyectos', 'Progreso de tus proyectos en marcha'),
  fromModule('journal', 'Diario', 'Últimas entradas y «tal día como hoy»'),
  fromModule('statistics', 'Estadísticas', 'Resumen rápido de tu semana y tu mes'),
  fromModule('notifications', 'Notificaciones', 'Avisos sin leer'),
  { key: 'activity', label: 'Actividad reciente', description: 'Lo último que has creado o completado', icon: Activity, color: '#7D877F' },
];

export const HOME_SECTION_BY_KEY = Object.fromEntries(HOME_SECTIONS.map((s) => [s.key, s])) as Record<string, HomeSectionMeta>;

/** Secciones visibles en una instalación nueva (las del Inicio original). */
export const DEFAULT_HOME_VISIBLE = ['myDay', 'tasks', 'calendar', 'habits', 'shopping', 'economy', 'importantDates', 'plans', 'goals', 'activity'];

/** Accesos centrales de la barra inferior (Inicio y Más son fijos). */
export const DEFAULT_NAV_CENTER = ['tasks', 'shopping', 'calendar'];
export const NAV_CENTER_SLOTS = 3;
/** Módulos que no pueden ocupar un hueco central: ya son accesos fijos. */
export const NAV_FIXED = ['dashboard'];
