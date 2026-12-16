/**
 * Modelo de datos de VITA.
 * Todos los importes monetarios se guardan en céntimos enteros.
 * Las fechas de calendario se guardan como 'yyyy-MM-dd' y las horas como 'HH:mm'.
 * Las marcas temporales (createdAt/updatedAt) son ISO strings.
 */

export type ID = string;
export type ISODate = string; // yyyy-MM-dd
export type Cents = number;

export interface BaseRecord {
  id: ID;
  createdAt: string;
  updatedAt: string;
}

export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface ChecklistItem {
  id: ID;
  text: string;
  done: boolean;
}

export type RecurrenceFreq = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'weekdays' | 'interval';

export interface Recurrence {
  freq: RecurrenceFreq;
  /** Cada N unidades (para 'interval' se usa intervalUnit). */
  interval?: number;
  intervalUnit?: 'day' | 'week' | 'month';
  /** 0 = domingo … 6 = sábado (para 'weekdays'). */
  weekdays?: number[];
  until?: ISODate;
}

export interface Reminder {
  /** Minutos antes del inicio. */
  minutesBefore: number;
}

/* ---------- Perfil y ajustes ---------- */

export interface Profile {
  id: 'me';
  name: string;
  lastName?: string;
  photoId?: ID;
  avatar?: string; // emoji
  birthday?: ISODate;
  color?: string;
  /** Contacto que representa al propio usuario (se fusiona con el perfil en Economía para no duplicarlo). */
  linkedContactId?: ID;
  onboarded: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FileRecord {
  id: ID;
  name: string;
  type: string;
  size: number;
  blob: Blob;
  thumb?: Blob;
  width?: number;
  height?: number;
  createdAt: string;
}

export interface Category extends BaseRecord {
  scope: string;
  name: string;
  color?: string;
  icon?: string;
}

export interface Contact extends BaseRecord {
  name: string;
  lastName?: string;
  photoIds?: ID[];
  color?: string;
  relation?: string;
  birthday?: ISODate;
  notes?: string;
}

/* ---------- Organización ---------- */

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'archived';

export interface Task extends BaseRecord {
  title: string;
  description?: string;
  photoIds?: ID[];
  category?: string;
  assigneeId?: ID;
  dueDate?: ISODate;
  dueTime?: string;
  priority: Priority;
  status: TaskStatus;
  checklist?: ChecklistItem[];
  notes?: string;
  reminder?: number; // minutos antes
  recurrence?: Recurrence;
  seriesId?: ID;
  completedAt?: string;
  archived?: 0 | 1;
  /** VITA 2.0: proyecto y fase a los que pertenece, y tareas de las que depende. */
  projectId?: ID;
  phaseId?: ID;
  dependsOn?: ID[];
  /** Columna del tablero Kanban del proyecto (por defecto se deriva del estado). */
  board?: 'todo' | 'doing' | 'review' | 'done';
  favorite?: 0 | 1;
}

export interface ShoppingList extends BaseRecord {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  date?: ISODate;
  status: 'active' | 'completed' | 'archived';
}

export interface ShoppingItem extends BaseRecord {
  listId: ID;
  name: string;
  description?: string;
  photoIds?: ID[];
  category?: string;
  quantity?: number;
  unit?: string;
  estimatedPrice?: Cents;
  realPrice?: Cents;
  priority?: Priority;
  notes?: string;
  bought: 0 | 1;
  boughtAt?: string;
  sourceRecipeId?: ID;
}

export interface FrequentProduct extends BaseRecord {
  name: string;
  nameKey: string;
  category?: string;
  unit?: string;
  lastPrice?: Cents;
  uses: number;
  favorite?: 0 | 1;
}

export interface CalendarEvent extends BaseRecord {
  title: string;
  description?: string;
  startDate: ISODate;
  endDate?: ISODate;
  allDay?: boolean;
  startTime?: string;
  endTime?: string;
  location?: string;
  category?: string;
  color?: string;
  participantIds?: ID[];
  notes?: string;
  reminder?: number;
  recurrence?: Recurrence;
  exceptions?: ISODate[];
}

export type NoteType = 'text' | 'list' | 'checklist' | 'idea' | 'reminder';

export interface Note extends BaseRecord {
  title: string;
  content: string;
  type: NoteType;
  checklist?: ChecklistItem[];
  category?: string;
  color?: string;
  tags?: string[];
  photoIds?: ID[];
  pinned: 0 | 1;
  archived: 0 | 1;
  remindAt?: ISODate;
}

/* ---------- Vida personal ---------- */

export interface ImportantDate extends BaseRecord {
  title: string;
  description?: string;
  date: ISODate;
  photoIds?: ID[];
  category: string;
  contactIds?: ID[];
  yearly: boolean;
  reminderDays?: number;
}

export type PlanStatus = 'idea' | 'pending' | 'planned' | 'done' | 'cancelled';

export interface Plan extends BaseRecord {
  title: string;
  description?: string;
  photoIds?: ID[];
  category: string;
  location?: string;
  address?: string;
  url?: string;
  estimatedPrice?: Cents;
  date?: ISODate;
  time?: string;
  participantIds?: ID[];
  priority?: Priority;
  notes?: string;
  status: PlanStatus;
  favorite?: 0 | 1;
  memoryId?: ID;
}

export interface Album extends BaseRecord {
  name: string;
  description?: string;
  coverId?: ID;
}

export interface Memory extends BaseRecord {
  title: string;
  description?: string;
  photoIds?: ID[];
  date: ISODate;
  location?: string;
  contactIds?: ID[];
  category?: string;
  albumId?: ID;
  favorite?: 0 | 1;
  tripId?: ID;
  planId?: ID;
}

export type WishStatus = 'pending' | 'in_progress' | 'achieved' | 'discarded';

export interface Wish extends BaseRecord {
  title: string;
  description?: string;
  photoIds?: ID[];
  url?: string;
  price?: Cents;
  category: string;
  priority?: Priority;
  date?: ISODate;
  status: WishStatus;
  notes?: string;
  favorite?: 0 | 1;
  goalId?: ID;
  savingsId?: ID;
}

/* ---------- Economía ---------- */

export interface ShareSplit {
  personId: ID; // 'me' o id de contacto
  amount: Cents;
}

/**
 * Tipos de movimiento.
 * - income/expense: ingresos y gastos reales (cuentan en el balance).
 * - transfer: una de las dos patas de una transferencia entre cuentas (no cuenta como ingreso/gasto).
 * - contribution/withdrawal: aportación o retirada de una cuenta (p. ej. compartida) por una persona.
 * - adjustment: ajuste de saldo (corrección), suma o resta según `flow`.
 */
export type TransactionType = 'expense' | 'income' | 'transfer' | 'contribution' | 'withdrawal' | 'adjustment';

export interface Transaction extends BaseRecord {
  type: TransactionType;
  /** Cuenta a la que pertenece el movimiento. Vacía solo en gastos compartidos pagados fuera de VITA. */
  accountId?: ID;
  /** Persona que realiza el movimiento ('me' o id de contacto). */
  personId?: ID;
  /** Sentido del dinero en la cuenta para transferencias y ajustes. */
  flow?: 'in' | 'out';
  /** Transferencia (o liquidación) a la que pertenece esta pata. */
  transferId?: ID;
  title: string;
  description?: string;
  amount: Cents;
  category: string;
  date: ISODate;
  paymentMethod?: string;
  contactIds?: ID[];
  receiptIds?: ID[];
  notes?: string;
  recurrence?: Recurrence;
  seriesId?: ID;
  /** Gasto compartido */
  shared?: boolean;
  payerId?: ID;
  splitMode?: 'equal' | 'percent' | 'amount';
  splits?: ShareSplit[];
  /** Relaciones */
  tripId?: ID;
  planId?: ID;
  vehicleId?: ID;
  petId?: ID;
  maintenanceId?: ID;
  budgetId?: ID;
  /** Registro de origen (repostaje, visita al veterinario…) para no duplicar el gasto al editar. */
  sourceId?: ID;
  /** VITA 2.0 */
  subscriptionId?: ID;
  loanId?: ID;
  homeId?: ID;
  projectId?: ID;
  /** Moneda original y tipo de cambio manual usado (importe ya convertido a la moneda de la cuenta). */
  originalCurrency?: string;
  originalAmount?: Cents;
  fxRate?: number;
}

export interface Settlement extends BaseRecord {
  fromId: ID; // quien paga la deuda ('me' o contacto)
  toId: ID;
  amount: Cents;
  date: ISODate;
  notes?: string;
  /** Cuentas de VITA implicadas (opcionales). Si hay alguna, se genera una transferencia vinculada. */
  fromAccountId?: ID;
  toAccountId?: ID;
  transferId?: ID;
}

export type AccountType = 'personal' | 'shared' | 'bank' | 'cash' | 'savings' | 'travel' | 'custom';

export interface AccountHolder {
  personId: ID; // 'me' o id de contacto
  /** Participación en porcentaje (0-100). */
  share: number;
}

/** Cuenta económica local (no es una cuenta bancaria real ni de usuario). */
export interface Account extends BaseRecord {
  name: string;
  description?: string;
  icon?: string; // emoji
  color: string;
  photoId?: ID;
  initialBalance: Cents;
  openedAt: ISODate;
  type: AccountType;
  holders: AccountHolder[];
  currency: string;
  /** 1 = suma en el saldo total y en el balance general. */
  includeInTotal: 0 | 1;
  archived: 0 | 1;
  /** Cuenta por defecto para los movimientos nuevos. */
  isDefault?: 0 | 1;
  order?: number;
}

/** Transferencia entre cuentas: sus dos patas son movimientos con el mismo `transferId`. */
export interface Transfer extends BaseRecord {
  kind: 'transfer' | 'contribution' | 'settlement';
  fromAccountId?: ID;
  toAccountId?: ID;
  amount: Cents;
  date: ISODate;
  title: string;
  notes?: string;
  /** Quién hace la aportación (kind = contribution). */
  personId?: ID;
  settlementId?: ID;
}

export interface Budget extends BaseRecord {
  name: string;
  type: 'monthly' | 'category' | 'custom' | 'trip' | 'activity';
  amount: Cents;
  category?: string;
  period: 'monthly' | 'weekly' | 'yearly' | 'once';
  startDate?: ISODate;
  endDate?: ISODate;
  tripId?: ID;
  /** Si se indica, solo cuentan los gastos de esa cuenta. */
  accountId?: ID;
  alertAt?: number; // porcentaje
  notes?: string;
}

export type GoalStatus = 'active' | 'paused' | 'completed' | 'abandoned';

export interface Goal extends BaseRecord {
  title: string;
  description?: string;
  photoIds?: ID[];
  category?: string;
  deadline?: ISODate;
  priority?: Priority;
  progress: number; // 0-100 manual
  autoProgress?: boolean;
  status: GoalStatus;
  checklist?: ChecklistItem[];
  notes?: string;
  contactIds?: ID[];
  tripId?: ID;
  accountId?: ID;
  completedAt?: string;
}

export interface GoalMilestone extends BaseRecord {
  goalId: ID;
  title: string;
  date?: ISODate;
  done: 0 | 1;
  notes?: string;
}

export interface Savings extends BaseRecord {
  name: string;
  description?: string;
  photoIds?: ID[];
  color?: string;
  icon?: string;
  target: Cents;
  targetDate?: ISODate;
  status: 'active' | 'completed' | 'paused';
  goalId?: ID;
  tripId?: ID;
  accountId?: ID;
}

export interface SavingsMovement extends BaseRecord {
  savingsId: ID;
  type: 'deposit' | 'withdrawal';
  amount: Cents;
  date: ISODate;
  notes?: string;
}

/* ---------- Viajes ---------- */

export type TripStatus = 'idea' | 'pending' | 'planning' | 'confirmed' | 'ongoing' | 'finished' | 'cancelled';

export interface Trip extends BaseRecord {
  name: string;
  destination?: string;
  country?: string;
  city?: string;
  photoIds?: ID[];
  description?: string;
  startDate?: ISODate;
  endDate?: ISODate;
  participantIds?: ID[];
  budget?: Cents;
  status: TripStatus;
  notes?: string;
  destinationId?: ID;
  /** VITA 2.0: presupuesto diario, por categoría y monedas con cambio manual. */
  dailyBudget?: Cents;
  categoryBudgets?: Record<string, Cents>;
  currencies?: { code: string; rate: number }[];
  favorite?: 0 | 1;
}

export type TripItemKind = 'activity' | 'lodging' | 'transport' | 'packing' | 'place' | 'todo';

export interface TripItem extends BaseRecord {
  tripId: ID;
  kind: TripItemKind;
  title: string;
  description?: string;
  date?: ISODate;
  endDate?: ISODate;
  time?: string;
  endTime?: string;
  location?: string;
  address?: string;
  duration?: string;
  price?: Cents;
  url?: string;
  reference?: string;
  transportType?: string;
  origin?: string;
  packingCategory?: string;
  done?: 0 | 1;
  notes?: string;
  status?: string;
}

export interface Destination extends BaseRecord {
  name: string;
  country?: string;
  city?: string;
  photoIds?: ID[];
  description?: string;
  placesOfInterest?: string;
  budget?: Cents;
  season?: string;
  priority?: Priority;
  notes?: string;
  status: 'wish' | 'planned' | 'visited';
  tripId?: ID;
}

/* ---------- Hogar ---------- */

export type MealSlot = 'breakfast' | 'brunch' | 'lunch' | 'snack' | 'dinner';

export interface Meal extends BaseRecord {
  date: ISODate;
  slot: MealSlot;
  recipeId?: ID;
  title?: string;
  servings?: number;
  notes?: string;
}

export interface FavoriteMenu extends BaseRecord {
  name: string;
  days: number; // 1 o 7
  meals: { dayOffset: number; slot: MealSlot; recipeId?: ID; title?: string; servings?: number }[];
}

export interface Ingredient {
  id: ID;
  name: string;
  quantity?: number;
  unit?: string;
}

export interface Recipe extends BaseRecord {
  title: string;
  description?: string;
  photoIds?: ID[];
  category?: string;
  ingredients: Ingredient[];
  servings: number;
  prepTime?: number;
  cookTime?: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  steps: string[];
  notes?: string;
  rating?: number;
  favorite?: 0 | 1;
}

export interface InventoryItem extends BaseRecord {
  name: string;
  description?: string;
  photoIds?: ID[];
  category: string;
  quantity: number;
  unit?: string;
  location?: string;
  purchaseDate?: ISODate;
  expiryDate?: ISODate;
  minQuantity?: number;
  price?: Cents;
  notes?: string;
}

export interface MaintenanceLog {
  id: ID;
  date: ISODate;
  cost?: Cents;
  notes?: string;
}

export interface HomeMaintenance extends BaseRecord {
  title: string;
  description?: string;
  category: string;
  photoIds?: ID[];
  date?: ISODate;
  nextDate?: ISODate;
  frequencyDays?: number;
  cost?: Cents;
  responsibleId?: ID;
  notes?: string;
  status: 'pending' | 'scheduled' | 'done';
  history?: MaintenanceLog[];
}

export interface Pet extends BaseRecord {
  name: string;
  photoIds?: ID[];
  species: string;
  breed?: string;
  birthDate?: ISODate;
  sex?: 'male' | 'female' | 'unknown';
  weight?: number;
  color?: string;
  identifier?: string;
  info?: string;
}

export type PetLogKind = 'food' | 'walk' | 'care' | 'bath' | 'vaccine' | 'vet' | 'medication' | 'weight';

export interface PetLog extends BaseRecord {
  petId: ID;
  kind: PetLogKind;
  title?: string;
  date: ISODate;
  time?: string;
  value?: number; // peso en kg, minutos de paseo…
  nextDate?: ISODate;
  cost?: Cents;
  notes?: string;
}

export interface Vehicle extends BaseRecord {
  brand: string;
  model: string;
  version?: string;
  year?: number;
  plate?: string;
  photoIds?: ID[];
  mileage?: number;
  fuel?: string;
  power?: number;
  color?: string;
  purchaseDate?: ISODate;
  purchasePrice?: Cents;
  info?: string;
  /** VITA 2.0: ficha técnica ampliada. */
  engine?: string;
  engineCode?: string;
  displacement?: number;
  transmission?: string;
  vin?: string;
  currentValue?: Cents;
  favorite?: 0 | 1;
}

export type VehicleRecordKind =
  | 'oil'
  | 'filters'
  | 'tires'
  | 'brakes'
  | 'battery'
  | 'repair'
  | 'service'
  | 'itv'
  | 'insurance'
  | 'tax'
  | 'custom'
  | 'fuel'
  | 'breakdown'
  | 'part'
  | 'modification'
  | 'parking';

export interface VehicleRecord extends BaseRecord {
  vehicleId: ID;
  kind: VehicleRecordKind;
  title?: string;
  date: ISODate;
  mileage?: number;
  cost?: Cents;
  workshop?: string;
  nextDate?: ISODate;
  nextMileage?: number;
  photoIds?: ID[];
  notes?: string;
  liters?: number;
  pricePerLiter?: number; // euros por litro (3 decimales)
  fullTank?: boolean;
  /** VITA 2.0: averías, piezas y modificaciones. */
  status?: string;
  symptoms?: string;
  obdCode?: string;
  diagnosis?: string;
  estimate?: Cents;
  parts?: string;
  brand?: string;
  reference?: string;
  warrantyUntil?: ISODate;
  planned?: boolean;
}

export interface DocumentRecord extends BaseRecord {
  name: string;
  description?: string;
  category: string;
  fileId?: ID;
  fileType?: string;
  fileSize?: number;
  date?: ISODate;
  expiryDate?: ISODate;
  tags?: string[];
  notes?: string;
  relatedType?: RelatedType;
  relatedId?: ID;
}

export type RelatedType = 'trip' | 'vehicle' | 'transaction' | 'pet' | 'maintenance' | 'goal' | 'loan' | 'home' | 'project' | 'subscription' | 'homeItem';

/* ---------- Sistema ---------- */

export interface AppNotification {
  id: ID;
  key: string;
  category: NotificationCategory;
  title: string;
  body?: string;
  link?: string;
  createdAt: string;
  read: 0 | 1;
  /** Descartada por el usuario: se oculta pero conserva la clave para no volver a generarse. */
  dismissed?: 0 | 1;
  /** Pospuesta hasta esta fecha y hora (ISO): mientras tanto no aparece ni cuenta como no leída. */
  snoozedUntil?: string;
}

export type NotificationCategory =
  | 'tasks'
  | 'events'
  | 'dates'
  | 'trips'
  | 'plans'
  | 'goals'
  | 'budgets'
  | 'inventory'
  | 'maintenance'
  | 'vehicles'
  | 'pets'
  | 'documents'
  | 'summary'
  | 'habits'
  | 'finance'
  | 'homes'
  | 'automations';

export interface Activity {
  id: ID;
  module: string;
  action: 'created' | 'updated' | 'completed' | 'deleted' | 'restored' | 'automation';
  title: string;
  link?: string;
  table?: string;
  recordId?: ID;
  detail?: string;
  /** Minutos de actividad registrados (concentración). */
  minutes?: number;
  createdAt: string;
}

export interface SettingRow {
  key: string;
  value: unknown;
}
