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
  memories: [{ table: 'plans', field: 'memoryId' }],
};

/** Tipo de relación usado por documentos (relatedType) según la tabla padre. */
export const DOCUMENT_RELATED: Record<string, string> = {
  trips: 'trip',
  vehicles: 'vehicle',
  transactions: 'transaction',
  pets: 'pet',
  maintenance: 'maintenance',
  goals: 'goal',
};
