/** Enlace al registro original de cualquier tabla (favoritos, etiquetas, actividad, búsqueda). */
const DETAIL: Record<string, string> = {
  goals: '/objetivos/', savings: '/huchas/', trips: '/viajes/', recipes: '/recetas/', pets: '/mascotas/', vehicles: '/vehiculos/',
  accounts: '/economia/cuentas/', habits: '/habitos/', routines: '/rutinas/', projects: '/proyectos/', homes: '/viviendas/',
  loans: '/economia/prestamos/', shoppingLists: '/compra/', journal: '/diario/',
};
const LIST: Record<string, string> = {
  tasks: '/tareas', events: '/calendario', notes: '/notas', importantDates: '/fechas', plans: '/planes', memories: '/recuerdos',
  wishes: '/deseos', contacts: '/personas', transactions: '/economia', budgets: '/presupuestos', destinations: '/destinos',
  inventory: '/inventario', maintenance: '/mantenimiento', documents: '/documentos', subscriptions: '/economia/suscripciones',
  workoutTemplates: '/entrenamiento', exercises: '/entrenamiento', healthLogs: '/salud', foods: '/salud', wealthItems: '/economia/patrimonio',
  automations: '/automatizaciones', templates: '/plantillas', tags: '/etiquetas', meals: '/alimentacion',
};

export function recordLink(table: string, id: string, rec?: Record<string, unknown>): string | undefined {
  if (DETAIL[table]) return DETAIL[table] + id;
  if (table === 'events') return `/calendario?evento=${id}`;
  if (table === 'shoppingItems' && rec?.listId) return `/compra/${rec.listId}`;
  if (table === 'tripItems' && rec?.tripId) return `/viajes/${rec.tripId}`;
  if (table === 'goalMilestones' && rec?.goalId) return `/objetivos/${rec.goalId}`;
  if (table === 'projectPhases' && rec?.projectId) return `/proyectos/${rec.projectId}`;
  if (['homeRooms', 'homeBills', 'homeItems'].includes(table) && rec?.homeId) return `/viviendas/${rec.homeId}`;
  if (table === 'petLogs' && rec?.petId) return `/mascotas/${rec.petId}`;
  if (table === 'vehicleRecords' && rec?.vehicleId) return `/vehiculos/${rec.vehicleId}`;
  if (table === 'workoutSessions') return `/entrenamiento/sesion/${id}`;
  if (table === 'loanPayments' && rec?.loanId) return `/economia/prestamos/${rec.loanId}`;
  if (LIST[table]) return `${LIST[table]}?open=${id}`;
  return undefined;
}
