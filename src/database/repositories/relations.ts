/**
 * Relaciones entre tablas. Se usan para borrados en cascada y para desvincular
 * referencias suaves sin duplicar información entre módulos.
 */
export interface Cascade {
  table: string;
  field: string;
}

/** Hijos que se eliminan con su padre. */
export const CASCADE_DELETE: Record<string, Cascade[]> = {
  shoppingLists: [{ table: 'shoppingItems', field: 'listId' }],
  trips: [{ table: 'tripItems', field: 'tripId' }],
  goals: [{ table: 'goalMilestones', field: 'goalId' }],
  savings: [{ table: 'savingsMovements', field: 'savingsId' }],
  pets: [{ table: 'petLogs', field: 'petId' }],
  vehicles: [{ table: 'vehicleRecords', field: 'vehicleId' }],
  habits: [{ table: 'habitLogs', field: 'habitId' }],
  routines: [{ table: 'routineRuns', field: 'routineId' }],
  projects: [{ table: 'projectPhases', field: 'projectId' }],
  subscriptions: [{ table: 'subscriptionEvents', field: 'subscriptionId' }],
  loans: [{ table: 'loanPayments', field: 'loanId' }],
  homes: [{ table: 'homeRooms', field: 'homeId' }, { table: 'homeBills', field: 'homeId' }, { table: 'homeItems', field: 'homeId' }],
};

/** Referencias que se limpian (el registro relacionado se conserva). */
export const CASCADE_UNLINK: Record<string, Cascade[]> = {
  trips: [
    { table: 'transactions', field: 'tripId' },
    { table: 'memories', field: 'tripId' },
    { table: 'savings', field: 'tripId' },
    { table: 'goals', field: 'tripId' },
    { table: 'budgets', field: 'tripId' },
    { table: 'destinations', field: 'tripId' },
  ],
  plans: [
    { table: 'transactions', field: 'planId' },
    { table: 'memories', field: 'planId' },
  ],
  goals: [
    { table: 'savings', field: 'goalId' },
    { table: 'wishes', field: 'goalId' },
  ],
  savings: [{ table: 'wishes', field: 'savingsId' }],
  pets: [{ table: 'transactions', field: 'petId' }],
  vehicles: [{ table: 'transactions', field: 'vehicleId' }],
  maintenance: [{ table: 'transactions', field: 'maintenanceId' }],
  albums: [{ table: 'memories', field: 'albumId' }],
  recipes: [{ table: 'meals', field: 'recipeId' }],
  contacts: [{ table: 'tasks', field: 'assigneeId' }, { table: 'maintenance', field: 'responsibleId' }],
  memories: [{ table: 'plans', field: 'memoryId' }, { table: 'journal', field: 'memoryId' }],
  projects: [{ table: 'tasks', field: 'projectId' }, { table: 'transactions', field: 'projectId' }],
  projectPhases: [{ table: 'tasks', field: 'phaseId' }],
  subscriptions: [{ table: 'transactions', field: 'subscriptionId' }],
  loans: [{ table: 'transactions', field: 'loanId' }],
  homes: [{ table: 'transactions', field: 'homeId' }, { table: 'projects', field: 'homeId' }, { table: 'subscriptions', field: 'homeId' }, { table: 'loans', field: 'homeId' }],
  homeRooms: [{ table: 'homeItems', field: 'roomId' }],
  exercises: [],
}

/* Nota: los planes y viajes conservan sus entradas de diario (se desvinculan abajo). */
Object.assign(CASCADE_UNLINK, {
  trips: [...CASCADE_UNLINK.trips, { table: 'journal', field: 'tripId' }],
  plans: [...CASCADE_UNLINK.plans, { table: 'journal', field: 'planId' }],
  goals: [...CASCADE_UNLINK.goals, { table: 'habits', field: 'goalId' }, { table: 'projects', field: 'goalId' }],
  savings: [...CASCADE_UNLINK.savings, { table: 'projects', field: 'savingsId' }],
  vehicles: [...CASCADE_UNLINK.vehicles, { table: 'loans', field: 'vehicleId' }],
});

/** Tipo de relación usado por documentos (relatedType) según la tabla padre. */
export const DOCUMENT_RELATED: Record<string, string> = {
  trips: 'trip',
  vehicles: 'vehicle',
  transactions: 'transaction',
  pets: 'pet',
  maintenance: 'maintenance',
  goals: 'goal',
  loans: 'loan',
  homes: 'home',
  projects: 'project',
  subscriptions: 'subscription',
  homeItems: 'homeItem',
};
