import Dexie, { type EntityTable } from 'dexie';
import type * as T from '@/types/entities';
import type * as V from '@/types/v2';
import { applyMigrations } from './migrations';

export class VitaDB extends Dexie {
  profile!: EntityTable<T.Profile, 'id'>;
  settings!: EntityTable<T.SettingRow, 'key'>;
  files!: EntityTable<T.FileRecord, 'id'>;
  categories!: EntityTable<T.Category, 'id'>;
  contacts!: EntityTable<T.Contact, 'id'>;
  tasks!: EntityTable<T.Task, 'id'>;
  shoppingLists!: EntityTable<T.ShoppingList, 'id'>;
  shoppingItems!: EntityTable<T.ShoppingItem, 'id'>;
  frequentProducts!: EntityTable<T.FrequentProduct, 'id'>;
  events!: EntityTable<T.CalendarEvent, 'id'>;
  notes!: EntityTable<T.Note, 'id'>;
  importantDates!: EntityTable<T.ImportantDate, 'id'>;
  plans!: EntityTable<T.Plan, 'id'>;
  albums!: EntityTable<T.Album, 'id'>;
  memories!: EntityTable<T.Memory, 'id'>;
  wishes!: EntityTable<T.Wish, 'id'>;
  transactions!: EntityTable<T.Transaction, 'id'>;
  accounts!: EntityTable<T.Account, 'id'>;
  transfers!: EntityTable<T.Transfer, 'id'>;
  settlements!: EntityTable<T.Settlement, 'id'>;
  budgets!: EntityTable<T.Budget, 'id'>;
  goals!: EntityTable<T.Goal, 'id'>;
  goalMilestones!: EntityTable<T.GoalMilestone, 'id'>;
  savings!: EntityTable<T.Savings, 'id'>;
  savingsMovements!: EntityTable<T.SavingsMovement, 'id'>;
  trips!: EntityTable<T.Trip, 'id'>;
  tripItems!: EntityTable<T.TripItem, 'id'>;
  destinations!: EntityTable<T.Destination, 'id'>;
  meals!: EntityTable<T.Meal, 'id'>;
  favoriteMenus!: EntityTable<T.FavoriteMenu, 'id'>;
  recipes!: EntityTable<T.Recipe, 'id'>;
  inventory!: EntityTable<T.InventoryItem, 'id'>;
  maintenance!: EntityTable<T.HomeMaintenance, 'id'>;
  pets!: EntityTable<T.Pet, 'id'>;
  petLogs!: EntityTable<T.PetLog, 'id'>;
  vehicles!: EntityTable<T.Vehicle, 'id'>;
  vehicleRecords!: EntityTable<T.VehicleRecord, 'id'>;
  documents!: EntityTable<T.DocumentRecord, 'id'>;
  notifications!: EntityTable<T.AppNotification, 'id'>;
  activity!: EntityTable<T.Activity, 'id'>;
  trash!: EntityTable<V.TrashEntry, 'id'>;
  favorites!: EntityTable<V.Favorite, 'id'>;
  tags!: EntityTable<V.Tag, 'id'>;
  tagLinks!: EntityTable<V.TagLink, 'id'>;
  templates!: EntityTable<V.Template, 'id'>;
  habits!: EntityTable<V.Habit, 'id'>;
  habitLogs!: EntityTable<V.HabitLog, 'id'>;
  routines!: EntityTable<V.Routine, 'id'>;
  routineRuns!: EntityTable<V.RoutineRun, 'id'>;
  healthLogs!: EntityTable<V.HealthLog, 'id'>;
  foods!: EntityTable<V.Food, 'id'>;
  exercises!: EntityTable<V.Exercise, 'id'>;
  workoutTemplates!: EntityTable<V.WorkoutTemplate, 'id'>;
  workoutSessions!: EntityTable<V.WorkoutSession, 'id'>;
  journal!: EntityTable<V.JournalEntry, 'id'>;
  projects!: EntityTable<V.Project, 'id'>;
  projectPhases!: EntityTable<V.ProjectPhase, 'id'>;
  homes!: EntityTable<V.Home, 'id'>;
  homeRooms!: EntityTable<V.HomeRoom, 'id'>;
  homeBills!: EntityTable<V.HomeBill, 'id'>;
  homeItems!: EntityTable<V.HomeItem, 'id'>;
  subscriptions!: EntityTable<V.Subscription, 'id'>;
  subscriptionEvents!: EntityTable<V.SubscriptionEvent, 'id'>;
  loans!: EntityTable<V.Loan, 'id'>;
  loanPayments!: EntityTable<V.LoanPayment, 'id'>;
  wealthItems!: EntityTable<V.WealthItem, 'id'>;
  wealthSnapshots!: EntityTable<V.WealthSnapshot, 'id'>;
  monthlyCloses!: EntityTable<V.MonthlyClose, 'id'>;
  automations!: EntityTable<V.Automation, 'id'>;
  automationRuns!: EntityTable<V.AutomationRun, 'id'>;
  proposals!: EntityTable<V.Proposal, 'id'>;

  constructor(name = 'vita_db') {
    super(name);
    applyMigrations(this);
  }
}

export const db = new VitaDB();

export type TableName = {
  [K in keyof VitaDB]: VitaDB[K] extends EntityTable<infer _R, infer _K> ? K : never;
}[keyof VitaDB];
