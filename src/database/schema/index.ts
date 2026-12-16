/**
 * Definición de índices de IndexedDB por versión.
 * Cada versión nueva añade un objeto con los cambios (Dexie hereda las tablas previas).
 */
export const SCHEMA_V1: Record<string, string> = {
  profile: 'id',
  settings: 'key',
  files: 'id, createdAt, type',
  categories: 'id, scope, [scope+name]',
  contacts: 'id, name, relation, birthday, updatedAt',
  tasks: 'id, status, dueDate, category, assigneeId, priority, seriesId, [seriesId+dueDate], archived, completedAt, updatedAt',
  shoppingLists: 'id, status, updatedAt',
  shoppingItems: 'id, listId, bought, category, name, boughtAt, [listId+bought], updatedAt',
  frequentProducts: 'id, &nameKey, uses, favorite',
  events: 'id, startDate, endDate, category, updatedAt',
  notes: 'id, pinned, archived, category, type, updatedAt, *tags',
  importantDates: 'id, date, category, updatedAt',
  plans: 'id, status, category, date, favorite, updatedAt',
  albums: 'id, name',
  memories: 'id, date, albumId, category, favorite, tripId, planId, updatedAt',
  wishes: 'id, status, category, priority, price, favorite, updatedAt',
  transactions:
    'id, type, date, category, seriesId, [seriesId+date], tripId, planId, vehicleId, petId, maintenanceId, shared, updatedAt',
  settlements: 'id, fromId, toId, date',
  budgets: 'id, type, category, tripId, updatedAt',
  goals: 'id, status, deadline, tripId, updatedAt',
  goalMilestones: 'id, goalId, done',
  savings: 'id, status, goalId, tripId, updatedAt',
  savingsMovements: 'id, savingsId, date',
  trips: 'id, status, startDate, endDate, destinationId, updatedAt',
  tripItems: 'id, tripId, kind, date, [tripId+kind]',
  destinations: 'id, status, priority, updatedAt',
  meals: 'id, date, slot, recipeId, [date+slot]',
  favoriteMenus: 'id, name',
  recipes: 'id, category, difficulty, favorite, updatedAt',
  inventory: 'id, category, expiryDate, location, updatedAt',
  maintenance: 'id, category, nextDate, status, updatedAt',
  pets: 'id, name, species',
  petLogs: 'id, petId, kind, date, nextDate, [petId+kind]',
  vehicles: 'id, brand, plate',
  vehicleRecords: 'id, vehicleId, kind, date, nextDate, [vehicleId+kind]',
  documents: 'id, category, expiryDate, relatedType, relatedId, [relatedType+relatedId], fileId, updatedAt, *tags',
  notifications: 'id, &key, category, read, createdAt',
  activity: 'id, module, createdAt',
};

/**
 * Versión 2: cuentas económicas, transferencias y aportaciones.
 * Solo incluye las tablas nuevas o cuyos índices cambian.
 */
export const SCHEMA_V2: Record<string, string> = {
  transactions:
    'id, type, date, category, seriesId, [seriesId+date], tripId, planId, vehicleId, petId, maintenanceId, shared, updatedAt, accountId, [accountId+date], transferId, personId',
  settlements: 'id, fromId, toId, date, transferId',
  budgets: 'id, type, category, tripId, updatedAt, accountId',
  goals: 'id, status, deadline, tripId, updatedAt, accountId',
  savings: 'id, status, goalId, tripId, updatedAt, accountId',
  accounts: 'id, type, archived, isDefault, order, updatedAt',
  transfers: 'id, kind, fromAccountId, toAccountId, settlementId, date',
};

/** Tablas que contienen datos personales exportables (todas salvo ficheros, que se exportan aparte). */
export const DATA_TABLES = [...new Set([...Object.keys(SCHEMA_V1), ...Object.keys(SCHEMA_V2)])].filter((t) => t !== 'files');
