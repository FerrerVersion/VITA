import type { EntityDef, FieldDef } from '@/components/shared/types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, toOptions } from '@/constants/options';
import { ME } from '@/services/finance';
import { todayISO } from '@/utils/dates';
import type { TransactionType } from '@/types/entities';

const relations: FieldDef[] = [
  { name: 'tripId', label: 'Viaje', type: 'relation', relation: { table: 'trips', label: (r) => r.name }, advanced: true, half: true },
  { name: 'planId', label: 'Plan', type: 'relation', relation: { table: 'plans', label: (r) => r.title }, advanced: true, half: true },
  { name: 'vehicleId', label: 'Vehículo', type: 'relation', relation: { table: 'vehicles', label: (r) => `${r.brand} ${r.model}` }, advanced: true, half: true },
  { name: 'petId', label: 'Mascota', type: 'relation', relation: { table: 'pets', label: (r) => r.name }, advanced: true, half: true },
  { name: 'maintenanceId', label: 'Mantenimiento del hogar', type: 'relation', relation: { table: 'maintenance', label: (r) => r.title }, advanced: true, half: true },
  { name: 'projectId', label: 'Proyecto', type: 'relation', relation: { table: 'projects', label: (r) => r.name }, advanced: true, half: true },
  { name: 'homeId', label: 'Vivienda', type: 'relation', relation: { table: 'homes', label: (r) => r.name }, advanced: true, half: true },
];

const accountField: FieldDef = { name: 'accountId', label: 'Cuenta', type: 'account', required: true };
const personField: FieldDef = { name: 'personId', label: 'Realizado por', type: 'contact', half: true, placeholder: 'Elige una persona' };
const receiptField: FieldDef = { name: 'receiptIds', label: 'Justificante', type: 'photos', max: 4, advanced: true };
const notesField: FieldDef = { name: 'notes', label: 'Notas', type: 'textarea', advanced: true };

const withPerson = (v: Record<string, unknown>) => ({ ...v, personId: v.personId || ME });

export const expenseDef: EntityDef = {
  key: 'expense',
  table: 'transactions',
  singular: 'gasto',
  newLabel: 'Nuevo gasto',
  defaults: () => ({ type: 'expense', date: todayISO(), category: 'Alimentación', paymentMethod: 'Tarjeta', personId: ME }),
  fields: [
    { name: 'amount', label: 'Importe', type: 'money', required: true },
    { name: 'title', label: 'Concepto', type: 'text', required: true, placeholder: 'Supermercado' },
    accountField,
    { name: 'category', label: 'Categoría', type: 'category', scope: 'expense', baseOptions: EXPENSE_CATEGORIES, required: true, half: true },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    personField,
    { name: 'paymentMethod', label: 'Método de pago', type: 'select', options: toOptions(PAYMENT_METHODS), half: true },
    { name: 'recurrence', label: 'Gasto recurrente', type: 'recurrence', advanced: true },
    { name: 'contactIds', label: 'Personas relacionadas', type: 'contacts', advanced: true },
    receiptField,
    ...relations,
    { name: 'budgetId', label: 'Presupuesto', type: 'relation', relation: { table: 'budgets', label: (r) => r.name }, advanced: true, half: true, hint: 'Opcional: imputar a un presupuesto concreto' },
    { name: 'description', label: 'Descripción', type: 'text', advanced: true },
    notesField,
  ],
  beforeSave: (v) => withPerson({ ...v, type: 'expense', seriesId: v.recurrence ? (v.seriesId ?? v.id) : v.seriesId }),
};

export const incomeDef: EntityDef = {
  key: 'income',
  table: 'transactions',
  singular: 'ingreso',
  newLabel: 'Nuevo ingreso',
  defaults: () => ({ type: 'income', date: todayISO(), category: 'Nómina', personId: ME }),
  fields: [
    { name: 'amount', label: 'Importe', type: 'money', required: true },
    { name: 'title', label: 'Concepto', type: 'text', required: true, placeholder: 'Nómina' },
    accountField,
    { name: 'category', label: 'Categoría', type: 'category', scope: 'income', baseOptions: INCOME_CATEGORIES, required: true, half: true },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    personField,
    { name: 'paymentMethod', label: 'Método de cobro', type: 'select', options: toOptions(PAYMENT_METHODS), half: true },
    { name: 'recurrence', label: 'Ingreso recurrente', type: 'recurrence', advanced: true },
    receiptField,
    { name: 'tripId', label: 'Viaje', type: 'relation', relation: { table: 'trips', label: (r) => r.name }, advanced: true, half: true },
    { name: 'description', label: 'Descripción', type: 'text', advanced: true },
    notesField,
  ],
  beforeSave: (v) => withPerson({ ...v, type: 'income', seriesId: v.recurrence ? (v.seriesId ?? v.id) : v.seriesId }),
};

/** Retirada de dinero de una cuenta (p. ej. un titular saca dinero de la cuenta compartida). */
export const withdrawalDef: EntityDef = {
  key: 'withdrawal',
  table: 'transactions',
  singular: 'retirada',
  newLabel: 'Nueva retirada',
  defaults: () => ({ type: 'withdrawal', date: todayISO(), category: 'Retiradas', personId: ME, paymentMethod: 'Efectivo' }),
  fields: [
    { name: 'amount', label: 'Importe', type: 'money', required: true },
    { name: 'title', label: 'Concepto', type: 'text', required: true, placeholder: 'Retirada de efectivo' },
    accountField,
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { ...personField, label: '¿Quién retira?' },
    { name: 'paymentMethod', label: 'Método', type: 'select', options: toOptions(PAYMENT_METHODS), half: true },
    receiptField,
    notesField,
  ],
  beforeSave: (v) => withPerson({ ...v, type: 'withdrawal', category: v.category || 'Retiradas' }),
};

/** Ajuste manual del saldo (corrección), que no cuenta como ingreso ni gasto. */
export const adjustmentDef: EntityDef = {
  key: 'adjustment',
  table: 'transactions',
  singular: 'ajuste',
  newLabel: 'Ajuste de saldo',
  defaults: () => ({ type: 'adjustment', flow: 'in', date: todayISO(), title: 'Ajuste de saldo', category: 'Ajustes', personId: ME }),
  fields: [
    { name: 'flow', label: 'Tipo de ajuste', type: 'chips', options: [{ value: 'in', label: 'Sumar al saldo', color: '#36A269' }, { value: 'out', label: 'Restar del saldo', color: '#D65C5C' }] },
    { name: 'amount', label: 'Importe', type: 'money', required: true },
    { name: 'title', label: 'Concepto', type: 'text', required: true },
    accountField,
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    personField,
    notesField,
  ],
  beforeSave: (v) => withPerson({ ...v, type: 'adjustment', flow: v.flow === 'out' ? 'out' : 'in', category: 'Ajustes' }),
};

/** Formulario según el tipo de movimiento (transferencias y aportaciones tienen su propio formulario). */
export const MOVEMENT_DEFS: Partial<Record<TransactionType, EntityDef>> = {
  expense: expenseDef,
  income: incomeDef,
  withdrawal: withdrawalDef,
  adjustment: adjustmentDef,
};
