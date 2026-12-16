/**
 * Entidades de VITA 2.0. Mismas convenciones que entities.ts:
 * importes en céntimos, fechas 'yyyy-MM-dd', horas 'HH:mm'.
 */
import type { BaseRecord, Cents, ChecklistItem, ID, ISODate } from './entities';

/* ---------------- Sistema: papelera, favoritos, etiquetas, plantillas ---------------- */

export interface TrashEntry {
  id: ID;
  /** Tabla del registro principal eliminado. */
  table: string;
  module: string;
  recordId: ID;
  title: string;
  /** Registro principal y todos los registros enlazados que se eliminaron o modificaron con él. */
  snapshot: Record<string, Record<string, unknown>[]>;
  deletedAt: string;
}

export interface Favorite {
  id: ID;
  table: string;
  recordId: ID;
  createdAt: string;
}

export interface Tag extends BaseRecord {
  name: string;
  nameKey: string;
  color: string;
  icon?: string;
  description?: string;
}

export interface TagLink {
  id: ID;
  tagId: ID;
  table: string;
  recordId: ID;
  createdAt: string;
}

export type TemplateKind =
  | 'tasks' | 'shoppingList' | 'routine' | 'workout' | 'trip' | 'project' | 'budget' | 'note' | 'journal' | 'menu' | 'maintenance' | 'checklist' | 'automation';

export interface Template extends BaseRecord {
  kind: TemplateKind;
  name: string;
  description?: string;
  icon?: string;
  folder?: string;
  /** Datos de la plantilla (sin ids, sin históricos ni pagos). */
  data: Record<string, unknown>;
}

/* ---------------- Hábitos y rutinas ---------------- */

export type HabitType = 'check' | 'quantity' | 'duration' | 'avoid';
export type HabitFrequency = 'daily' | 'weekly' | 'monthly' | 'weekdays' | 'timesPerWeek' | 'interval';
export type HabitStatus = 'active' | 'paused' | 'archived';

export interface Habit extends BaseRecord {
  name: string;
  description?: string;
  icon?: string;
  color: string;
  category?: string;
  startDate: ISODate;
  type: HabitType;
  frequency: HabitFrequency;
  /** 0 = domingo … 6 = sábado (para 'weekdays'). */
  weekdays?: number[];
  /** Veces por semana ('timesPerWeek') o cada N días ('interval'). */
  timesPerWeek?: number;
  intervalDays?: number;
  /** Objetivo por día de registro (cantidad o minutos). */
  target?: number;
  unit?: string;
  time?: string;
  reminder?: boolean;
  status: HabitStatus;
  order?: number;
  goalId?: ID;
  /** Hábito alimentado automáticamente por Salud (agua, pasos, sueño) o entrenamientos. */
  healthLink?: 'water' | 'steps' | 'sleep' | 'workout' | 'activity';
}

export interface HabitLog {
  id: ID;
  habitId: ID;
  date: ISODate;
  /** Para 'check'/'avoid': 1 cumplido. Para cantidad/duración: valor registrado. */
  value: number;
  done: 0 | 1;
  note?: string;
  source?: 'manual' | 'routine' | 'health' | 'workout';
  createdAt: string;
  updatedAt: string;
}

export type RoutineStepKind = 'manual' | 'habit' | 'task' | 'timer' | 'checklist';

export interface RoutineStep {
  id: ID;
  kind: RoutineStepKind;
  title: string;
  minutes?: number;
  habitId?: ID;
  taskId?: ID;
  checklist?: ChecklistItem[];
}

export interface Routine extends BaseRecord {
  name: string;
  description?: string;
  icon?: string;
  color: string;
  time?: string;
  /** 0..6; vacío = todos los días. */
  weekdays?: number[];
  estimatedMinutes?: number;
  steps: RoutineStep[];
  reminder?: boolean;
  archived?: 0 | 1;
  isTemplate?: 0 | 1;
}

export interface RoutineRun extends BaseRecord {
  routineId: ID;
  date: ISODate;
  status: 'running' | 'paused' | 'completed' | 'abandoned';
  startedAt: string;
  finishedAt?: string;
  /** Estado de cada paso por id. */
  steps: Record<ID, 'done' | 'skipped'>;
  current: number;
}

/* ---------------- Salud ---------------- */

export type HealthKind = 'weight' | 'measures' | 'water' | 'sleep' | 'activity' | 'mood' | 'nutrition';

export interface HealthLog extends BaseRecord {
  kind: HealthKind;
  date: ISODate;
  time?: string;
  notes?: string;
  // Peso y medidas
  weight?: number; // kg
  height?: number; // cm
  waist?: number;
  chest?: number;
  hips?: number;
  arms?: number;
  legs?: number;
  bodyFat?: number; // %
  photoIds?: ID[];
  // Agua (ml)
  ml?: number;
  // Sueño
  bedTime?: string;
  wakeTime?: string;
  sleepMinutes?: number;
  interruptions?: number;
  quality?: number; // 1-5
  nap?: boolean;
  // Actividad
  activityType?: string;
  steps?: number;
  distanceKm?: number;
  minutes?: number;
  calories?: number;
  // Ánimo
  mood?: number; // 1-5
  energy?: number; // 1-5
  stress?: number; // 1-5
  motivation?: number; // 1-5
  activities?: string[];
  // Nutrición
  meal?: string;
  foodId?: ID;
  foodName?: string;
  grams?: number;
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

export interface Food extends BaseRecord {
  name: string;
  brand?: string;
  /** Valores por 100 g (introducidos por el usuario). */
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  portion?: number; // gramos de la ración habitual
  notes?: string;
}

/* ---------------- Entrenamiento ---------------- */

export type MuscleGroup =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'abs' | 'fullbody' | 'cardio';
export type ExerciseType = 'strength' | 'cardio' | 'bodyweight' | 'mobility';

export interface Exercise extends BaseRecord {
  name: string;
  muscle: MuscleGroup;
  equipment?: string;
  type: ExerciseType;
  description?: string;
  photoIds?: ID[];
  notes?: string;
}

export interface PlannedExercise {
  id: ID;
  exerciseId: ID;
  sets?: number;
  reps?: number;
  weight?: number; // kg
  restSec?: number;
  minutes?: number;
  distanceKm?: number;
}

export interface WorkoutTemplate extends BaseRecord {
  name: string;
  description?: string;
  kind?: string; // fuerza, cardio, casa, gimnasio…
  weekdays?: number[];
  color?: string;
  exercises: PlannedExercise[];
}

export interface WorkoutSet {
  id: ID;
  reps?: number;
  weight?: number;
  minutes?: number;
  distanceKm?: number;
  rpe?: number;
  done: boolean;
}

export interface SessionExercise {
  id: ID;
  exerciseId: ID;
  restSec?: number;
  sets: WorkoutSet[];
}

export interface WorkoutSession extends BaseRecord {
  templateId?: ID;
  name: string;
  date: ISODate;
  status: 'active' | 'finished';
  startedAt: string;
  finishedAt?: string;
  exercises: SessionExercise[];
  rpe?: number;
  notes?: string;
}

/* ---------------- Diario ---------------- */

export interface JournalEntry extends BaseRecord {
  title?: string;
  text: string;
  date: ISODate;
  time?: string;
  photoIds?: ID[];
  mood?: number; // 1-5
  tags?: string[];
  contactIds?: ID[];
  location?: string;
  activities?: string[];
  favorite?: 0 | 1;
  template?: string;
  tripId?: ID;
  planId?: ID;
  memoryId?: ID;
  rating?: number;
}

/* ---------------- Proyectos ---------------- */

export type ProjectStatus = 'idea' | 'pending' | 'planning' | 'in_progress' | 'paused' | 'completed' | 'cancelled' | 'archived';

export interface Project extends BaseRecord {
  name: string;
  description?: string;
  photoIds?: ID[];
  icon?: string;
  color: string;
  category?: string;
  startDate?: ISODate;
  deadline?: ISODate;
  budget?: Cents;
  priority?: string;
  status: ProjectStatus;
  /** Progreso manual; si no hay, se calcula con tareas y fases. */
  progress?: number;
  contactIds?: ID[];
  notes?: string;
  goalId?: ID;
  savingsId?: ID;
  budgetId?: ID;
  homeId?: ID;
  favorite?: 0 | 1;
}

export interface ProjectPhase extends BaseRecord {
  projectId: ID;
  kind: 'phase' | 'milestone';
  title: string;
  description?: string;
  startDate?: ISODate;
  dueDate?: ISODate;
  done: 0 | 1;
  order: number;
}

/* ---------------- Viviendas ---------------- */

export type HomeType = 'owned' | 'rented' | 'second' | 'family' | 'other';

export interface Home extends BaseRecord {
  name: string;
  address?: string;
  photoIds?: ID[];
  type: HomeType;
  area?: number; // m²
  since?: ISODate;
  holderIds?: ID[];
  residentIds?: ID[];
  /** Valoración manual para el patrimonio. */
  value?: Cents;
  notes?: string;
}

export interface HomeRoom extends BaseRecord {
  homeId: ID;
  name: string;
  kind: string;
  area?: number;
  photoIds?: ID[];
  notes?: string;
}

export type BillKind =
  | 'rent' | 'mortgage' | 'electricity' | 'water' | 'gas' | 'internet' | 'community' | 'insurance' | 'taxes' | 'repairs' | 'cleaning' | 'other';

export interface HomeBill extends BaseRecord {
  homeId: ID;
  kind: BillKind;
  amount: Cents;
  date: ISODate;
  periodFrom?: ISODate;
  periodTo?: ISODate;
  consumption?: number;
  consumptionUnit?: string;
  provider?: string;
  accountId?: ID;
  fileId?: ID;
  status: 'pending' | 'paid';
  /** Gasto vinculado en Economía (se crea al marcarla pagada con cuenta). */
  transactionId?: ID;
  notes?: string;
}

export interface HomeItem extends BaseRecord {
  homeId: ID;
  roomId?: ID;
  kind: 'appliance' | 'furniture' | 'other';
  name: string;
  brand?: string;
  model?: string;
  serial?: string;
  purchaseDate?: ISODate;
  price?: Cents;
  warrantyUntil?: ISODate;
  invoiceFileId?: ID;
  manualFileId?: ID;
  photoIds?: ID[];
  notes?: string;
}

/* ---------------- Economía avanzada ---------------- */

export type BillingPeriod = 'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'yearly' | 'custom';
export type SubscriptionStatus = 'active' | 'paused' | 'trial' | 'renewal' | 'cancelled' | 'finished';

export interface Subscription extends BaseRecord {
  name: string;
  description?: string;
  icon?: string;
  photoIds?: ID[];
  category: string;
  amount: Cents;
  currency?: string;
  accountId?: ID;
  holderId?: ID;
  startDate?: ISODate;
  nextCharge?: ISODate;
  period: BillingPeriod;
  customDays?: number;
  paymentMethod?: string;
  cancelDate?: ISODate;
  trialUntil?: ISODate;
  notes?: string;
  status: SubscriptionStatus;
  archived?: 0 | 1;
  reminder?: boolean;
  contactIds?: ID[];
  budgetId?: ID;
  homeId?: ID;
}

export interface SubscriptionEvent {
  id: ID;
  subscriptionId: ID;
  date: ISODate;
  kind: 'payment' | 'price' | 'status';
  amount?: Cents;
  previousAmount?: Cents;
  status?: SubscriptionStatus;
  transactionId?: ID;
  note?: string;
  createdAt: string;
}

export type LoanKind = 'personal' | 'vehicle' | 'mortgage' | 'installments' | 'lent' | 'borrowed' | 'other';

export interface Loan extends BaseRecord {
  name: string;
  kind: LoanKind;
  principal: Cents;
  /** TIN anual en %. */
  rate: number;
  rateType: 'fixed' | 'variable';
  fees?: Cents;
  startDate: ISODate;
  endDate?: ISODate;
  months: number;
  /** Cuota pactada (si no, se calcula con el sistema francés). */
  payment?: Cents;
  accountId?: ID;
  holderId?: ID;
  lender?: string;
  contactId?: ID;
  vehicleId?: ID;
  homeId?: ID;
  notes?: string;
  status: 'active' | 'paid';
  /** Cambios de tipo (préstamos variables). */
  rateChanges?: { date: ISODate; rate: number }[];
}

export interface LoanPayment extends BaseRecord {
  loanId: ID;
  date: ISODate;
  kind: 'installment' | 'extra' | 'partial';
  principal: Cents;
  interest: Cents;
  fees?: Cents;
  /** Amortización anticipada: reducir plazo o cuota. */
  strategy?: 'term' | 'payment';
  transactionId?: ID;
  note?: string;
}

export interface WealthItem extends BaseRecord {
  side: 'asset' | 'liability';
  kind: string;
  name: string;
  value: Cents;
  date: ISODate;
  notes?: string;
  /** Si está enlazado a otro registro, el patrimonio usa ese valor y no lo duplica. */
  linkTable?: string;
  linkId?: ID;
}

export interface WealthSnapshot {
  id: ID;
  date: ISODate;
  assets: Cents;
  liabilities: Cents;
  createdAt: string;
}

export interface MonthlyClose {
  id: ID;
  /** 'yyyy-MM' */
  month: string;
  data: Record<string, unknown>;
  /** Huella de los movimientos del mes al cerrar; si cambia, el cierre está desactualizado. */
  fingerprint: string;
  createdAt: string;
  updatedAt: string;
}

/* ---------------- Automatizaciones ---------------- */

export type AutomationTrigger =
  | 'record.created' | 'record.updated' | 'task.completed' | 'habit.completed' | 'plan.done' | 'trip.finished'
  | 'income.created' | 'expense.created' | 'date.reached' | 'amount.reached' | 'stock.low' | 'expiry.soon'
  | 'day.start' | 'week.start' | 'month.start' | 'year.start' | 'shopping.completed' | 'routine.completed'
  | 'subscription.soon' | 'goal.deadline' | 'maintenance.soon' | 'vehicle.itv';

export interface AutomationCondition {
  field: string;
  op: 'eq' | 'neq' | 'gt' | 'lt' | 'contains' | 'withinDays';
  value: string;
}

export type AutomationActionKind =
  | 'task' | 'reminder' | 'notification' | 'shopping' | 'proposeExpense' | 'proposeContribution' | 'event' | 'status' | 'note'
  | 'summary' | 'proposeMemory' | 'habitLog' | 'budgetPrepare';

export interface AutomationAction {
  kind: AutomationActionKind;
  /** Texto con variables {title}, {amount}, {date}… */
  text?: string;
  value?: string;
  table?: string;
}

export interface Automation extends BaseRecord {
  name: string;
  description?: string;
  trigger: AutomationTrigger;
  /** Tabla a la que se limita el activador de registros. */
  table?: string;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  enabled: 0 | 1;
  templateKey?: string;
  lastRunAt?: string;
}

export interface AutomationRun {
  id: ID;
  automationId: ID;
  /** Clave de deduplicación (regla + registro + fecha). */
  key: string;
  createdAt: string;
  summary: string;
  ok: boolean;
}

export interface Proposal extends BaseRecord {
  kind: 'expense' | 'contribution' | 'memory' | 'summary';
  title: string;
  body?: string;
  data: Record<string, unknown>;
  status: 'pending' | 'accepted' | 'dismissed';
  automationId?: ID;
  link?: string;
}
