import type { EntityDef } from '@/components/shared/types';
import { BUDGET_PERIODS, BUDGET_TYPES, EXPENSE_CATEGORIES } from '@/constants/options';

export const budgetDef: EntityDef = {
  key: 'budget',
  table: 'budgets',
  singular: 'presupuesto',
  newLabel: 'Nuevo presupuesto',
  defaults: () => ({ type: 'monthly', period: 'monthly', alertAt: 80 }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Ocio del mes' },
    { name: 'amount', label: 'Importe máximo', type: 'money', required: true, half: true },
    { name: 'type', label: 'Tipo', type: 'select', options: BUDGET_TYPES, required: true, half: true },
    { name: 'accountId', label: 'Cuenta', type: 'relation', relation: { table: 'accounts', label: (r) => r.name, filter: (r) => !r.archived }, advanced: true, half: true, hint: 'Solo cuenta los gastos de esta cuenta' },
    { name: 'category', label: 'Categoría de gasto', type: 'category', scope: 'expense', baseOptions: EXPENSE_CATEGORIES, showIf: (v) => v.type === 'category' || v.type === 'custom' },
    { name: 'tripId', label: 'Viaje', type: 'relation', relation: { table: 'trips', label: (r) => r.name }, showIf: (v) => v.type === 'trip' },
    { name: 'period', label: 'Periodo', type: 'select', options: BUDGET_PERIODS, required: true, half: true },
    { name: 'alertAt', label: 'Avisar al alcanzar', type: 'select', half: true, options: [50, 70, 80, 90, 100].map((n) => ({ value: String(n), label: `${n} %` })) },
    { name: 'startDate', label: 'Fecha de inicio', type: 'date', half: true, showIf: (v) => v.period === 'once' },
    { name: 'endDate', label: 'Fecha de finalización', type: 'date', half: true, showIf: (v) => v.period === 'once' },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v) => ({ ...v, alertAt: v.alertAt ? Number(v.alertAt) : 80 }),
};
