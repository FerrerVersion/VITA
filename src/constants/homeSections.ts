import { Activity, Landmark, type LucideIcon } from 'lucide-react';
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
  fromModule('statistics', 'Estadísticas', 'Resumen rápido de tu semana y tu mes'),
  fromModule('notifications', 'Notificaciones', 'Avisos sin leer'),
  { key: 'activity', label: 'Actividad reciente', description: 'Lo último que has creado o completado', icon: Activity, color: '#7D877F' },
];

export const HOME_SECTION_BY_KEY = Object.fromEntries(HOME_SECTIONS.map((s) => [s.key, s])) as Record<string, HomeSectionMeta>;

/** Secciones visibles en una instalación nueva (las del Inicio original). */
export const DEFAULT_HOME_VISIBLE = ['tasks', 'calendar', 'shopping', 'economy', 'importantDates', 'plans', 'goals', 'activity'];

/** Accesos centrales de la barra inferior (Inicio y Más son fijos). */
export const DEFAULT_NAV_CENTER = ['tasks', 'shopping', 'calendar'];
export const NAV_CENTER_SLOTS = 3;
/** Módulos que no pueden ocupar un hueco central: ya son accesos fijos. */
export const NAV_FIXED = ['dashboard'];
