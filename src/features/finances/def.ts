import type { EntityDef } from '@/components/shared/types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, toOptions } from '@/constants/options';
import { todayISO } from '@/utils/dates';

const relations = [
  { name: 'tripId', label: 'Viaje', type: 'relation' as const, relation: { table: 'trips', label: (r: Record<string, string>) => r.name }, advanced: true, half: true },
  { name: 'planId', label: 'Plan', type: 'relation' as const, relation: { table: 'plans', label: (r: Record<string, string>) => r.title }, advanced: true, half: true },
  { name: 'vehicleId', label: 'Vehículo', type: 'relation' as const, relation: { table: 'vehicles', label: (r: Record<string, string>) => `${r.brand} ${r.model}` }, advanced: true, half: true },
  { name: 'petId', label: 'Mascota', type: 'relation' as const, relation: { table: 'pets', label: (r: Record<string, string>) => r.name }, advanced: true, half: true },
  { name: 'maintenanceId', label: 'Mantenimiento del hogar', type: 'relation' as const, relation: { table: 'maintenance', label: (r: Record<string, string>) => r.title }, advanced: true, half: true },
];

export const expenseDef: EntityDef = {
  key: 'expense',
  table: 'transactions',
  singular: 'gasto',
  newLabel: 'Nuevo gasto',
  defaults: () => ({ type: 'expense', date: todayISO(), category: 'Alimentación', paymentMethod: 'Tarjeta' }),
  fields: [
    { name: 'amount', label: 'Importe', type: 'money', required: true },
    { name: 'title', label: 'Concepto', type: 'text', required: true, placeholder: 'Supermercado' },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'expense', baseOptions: EXPENSE_CATEGORIES, required: true, half: true },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'paymentMethod', label: 'Método de pago', type: 'select', options: toOptions(PAYMENT_METHODS), half: true, advanced: true },
    { name: 'recurrence', label: 'Gasto recurrente', type: 'recurrence', advanced: true },
    { name: 'contactIds', label: 'Personas relacionadas', type: 'contacts', advanced: true },
    { name: 'receiptIds', label: 'Justificante', type: 'photos', max: 4, advanced: true },
    ...relations,
    { name: 'budgetId', label: 'Presupuesto', type: 'relation', relation: { table: 'budgets', label: (r) => r.name }, advanced: true, half: true, hint: 'Opcional: imputar a un presupuesto concreto' },
    { name: 'description', label: 'Descripción', type: 'text', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v) => ({ ...v, type: 'expense', seriesId: v.recurrence ? (v.seriesId ?? v.id) : v.seriesId }),
};

export const incomeDef: EntityDef = {
  key: 'income',
  table: 'transactions',
  singular: 'ingreso',
  newLabel: 'Nuevo ingreso',
  defaults: () => ({ type: 'income', date: todayISO(), category: 'Nómina' }),
  fields: [
    { name: 'amount', label: 'Importe', type: 'money', required: true },
    { name: 'title', label: 'Concepto', type: 'text', required: true, placeholder: 'Nómina' },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'income', baseOptions: INCOME_CATEGORIES, required: true, half: true },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'recurrence', label: 'Ingreso recurrente', type: 'recurrence', advanced: true },
    { name: 'description', label: 'Descripción', type: 'text', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v) => ({ ...v, type: 'income' }),
};

export const settlementDef: EntityDef = {
  key: 'settlement',
  table: 'settlements',
  singular: 'liquidación',
  newLabel: 'Registrar devolución',
  defaults: () => ({ date: todayISO() }),
  fields: [
    { name: 'fromId', label: 'Quién paga', type: 'contact', required: true, half: true },
    { name: 'toId', label: 'A quién', type: 'contact', required: true, half: true },
    { name: 'amount', label: 'Importe', type: 'money', required: true, half: true },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'notes', label: 'Notas', type: 'textarea' },
  ],
  beforeSave: (v) => {
    if (!v.fromId || !v.toId || v.fromId === v.toId) throw new Error('Elige dos personas distintas');
    return v;
  },
};
