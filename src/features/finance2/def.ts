import type { EntityDef } from '@/components/shared/types';
import { PAYMENT_METHODS, toOptions } from '@/constants/options';
import { CURRENCY_OPTIONS } from './currencies';
import { BILLING_PERIODS, SUBSCRIPTION_CATEGORIES, SUBSCRIPTION_STATUS } from '@/services/finance2/subscriptions';
import { LOAN_KINDS } from '@/services/finance2/loans';
import { ASSET_KINDS, LIABILITY_KINDS } from '@/services/finance2/wealth';
import { todayISO } from '@/utils/dates';

export const subscriptionDef: EntityDef = {
  key: 'subscription',
  table: 'subscriptions',
  singular: 'suscripción',
  newLabel: 'Nueva suscripción',
  defaults: () => ({ status: 'active', period: 'monthly', category: 'Entretenimiento', startDate: todayISO(), nextCharge: todayISO(), reminder: true }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Plataforma de música' },
    { name: 'icon', label: 'Icono', type: 'emoji', half: true },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'subscriptions', baseOptions: SUBSCRIPTION_CATEGORIES, required: true, half: true },
    { name: 'amount', label: 'Importe por cobro', type: 'money', required: true, half: true },
    { name: 'period', label: 'Periodicidad', type: 'select', options: BILLING_PERIODS.map(({ value, label }) => ({ value, label })), required: true, half: true },
    { name: 'customDays', label: 'Cada cuántos días', type: 'number', min: 1, half: true, showIf: (v) => v.period === 'custom' },
    { name: 'nextCharge', label: 'Próximo cobro', type: 'date', required: true, half: true },
    { name: 'accountId', label: 'Cuenta de pago', type: 'account', half: true },
    { name: 'status', label: 'Estado', type: 'select', options: SUBSCRIPTION_STATUS, required: true, half: true },
    { name: 'trialUntil', label: 'Fin del periodo de prueba', type: 'date', half: true, showIf: (v) => v.status === 'trial' },
    { name: 'cancelDate', label: 'Fecha de cancelación', type: 'date', half: true, showIf: (v) => v.status === 'cancelled' || v.status === 'finished' },
    { name: 'reminder', label: 'Avisarme antes del cobro', type: 'boolean' },
    { name: 'holderId', label: 'Titular', type: 'contact', advanced: true },
    { name: 'startDate', label: 'Fecha de contratación', type: 'date', half: true, advanced: true },
    { name: 'paymentMethod', label: 'Método de pago', type: 'select', options: toOptions(PAYMENT_METHODS), half: true, advanced: true },
    { name: 'currency', label: 'Moneda', type: 'select', options: CURRENCY_OPTIONS, half: true, advanced: true },
    { name: 'budgetId', label: 'Presupuesto', type: 'relation', relation: { table: 'budgets', label: (r) => r.name }, advanced: true, half: true },
    { name: 'homeId', label: 'Vivienda', type: 'relation', relation: { table: 'homes', label: (r) => r.name }, advanced: true, half: true },
    { name: 'contactIds', label: 'Personas relacionadas', type: 'contacts', advanced: true },
    { name: 'photoIds', label: 'Logotipo o foto', type: 'photos', max: 1, advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const loanDef: EntityDef = {
  key: 'loan',
  table: 'loans',
  singular: 'préstamo',
  newLabel: 'Nuevo préstamo',
  defaults: () => ({ kind: 'personal', rateType: 'fixed', rate: 0, months: 12, startDate: todayISO(), status: 'active' }),
  beforeSave: (v) => ({ ...v, rate: Number(v.rate) || 0, months: Math.max(1, Math.round(Number(v.months) || 1)) }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Préstamo del coche' },
    { name: 'kind', label: 'Tipo', type: 'select', options: LOAN_KINDS, required: true, half: true },
    { name: 'principal', label: 'Importe inicial', type: 'money', required: true, half: true },
    { name: 'rate', label: 'Tipo de interés anual (TIN)', type: 'number', step: 0.01, min: 0, suffix: '%', half: true },
    { name: 'rateType', label: 'Interés', type: 'select', options: [{ value: 'fixed', label: 'Fijo' }, { value: 'variable', label: 'Variable' }], half: true },
    { name: 'months', label: 'Número de cuotas (meses)', type: 'number', min: 1, required: true, half: true },
    { name: 'payment', label: 'Cuota mensual pactada', type: 'money', half: true, hint: 'Si la dejas vacía se calcula con el sistema francés' },
    { name: 'startDate', label: 'Fecha de inicio', type: 'date', required: true, half: true },
    { name: 'endDate', label: 'Fecha de finalización', type: 'date', half: true },
    { name: 'accountId', label: 'Cuenta de pago', type: 'account', half: true },
    { name: 'fees', label: 'Comisiones iniciales', type: 'money', half: true, advanced: true },
    { name: 'lender', label: 'Entidad o persona', type: 'text', half: true },
    { name: 'contactId', label: 'Persona (si es un contacto)', type: 'contact', advanced: true },
    { name: 'holderId', label: 'Titular', type: 'contact', advanced: true },
    { name: 'vehicleId', label: 'Vehículo', type: 'relation', relation: { table: 'vehicles', label: (r) => `${r.brand} ${r.model}` }, advanced: true, half: true },
    { name: 'homeId', label: 'Vivienda', type: 'relation', relation: { table: 'homes', label: (r) => r.name }, advanced: true, half: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const wealthDef: EntityDef = {
  key: 'wealth',
  table: 'wealthItems',
  singular: 'valoración',
  newLabel: 'Nueva valoración',
  defaults: () => ({ side: 'asset', kind: 'investment', date: todayISO() }),
  fields: [
    { name: 'side', label: 'Tipo', type: 'select', options: [{ value: 'asset', label: 'Activo (lo que tienes)' }, { value: 'liability', label: 'Pasivo (lo que debes)' }], required: true },
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Fondo indexado' },
    { name: 'kind', label: 'Categoría', type: 'select', options: [...ASSET_KINDS, ...LIABILITY_KINDS.map((k) => ({ ...k, value: k.value === 'other' ? 'other-l' : k.value }))], required: true, half: true },
    { name: 'value', label: 'Valor actual', type: 'money', required: true, half: true },
    { name: 'date', label: 'Fecha de la valoración', type: 'date', required: true, half: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};
