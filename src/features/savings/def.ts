import type { EntityDef } from '@/components/shared/types';
import { SAVINGS_STATUS } from '@/constants/options';
import { todayISO } from '@/utils/dates';

export const savingsDef: EntityDef = {
  key: 'savings',
  table: 'savings',
  singular: 'hucha',
  newLabel: 'Nueva hucha',
  defaults: () => ({ status: 'active', color: '#E09BA8', icon: '🎁' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Viaje a Japón' },
    { name: 'target', label: 'Cantidad objetivo', type: 'money', required: true, half: true },
    { name: 'targetDate', label: 'Fecha objetivo', type: 'date', half: true },
    { name: 'accountId', label: 'Cuenta', type: 'relation', relation: { table: 'accounts', label: (r) => r.name, filter: (r) => !r.archived }, advanced: true, half: true, hint: 'Cuenta donde se guarda el dinero' },
    { name: 'icon', label: 'Icono', type: 'emoji' },
    { name: 'color', label: 'Color', type: 'color' },
    { name: 'goalId', label: 'Objetivo relacionado', type: 'relation', relation: { table: 'goals', label: (r) => r.title }, half: true, advanced: true },
    { name: 'tripId', label: 'Viaje relacionado', type: 'relation', relation: { table: 'trips', label: (r) => r.name }, half: true, advanced: true },
    { name: 'status', label: 'Estado', type: 'select', options: SAVINGS_STATUS, required: true, advanced: true },
    { name: 'photoIds', label: 'Fotografía', type: 'photos', max: 1, advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
  ],
};

export const movementDef: EntityDef = {
  key: 'savingsMovement',
  table: 'savingsMovements',
  singular: 'movimiento',
  newLabel: 'Nueva aportación',
  defaults: () => ({ type: 'deposit', date: todayISO() }),
  fields: [
    { name: 'type', label: 'Tipo', type: 'chips', options: [{ value: 'deposit', label: 'Aportación', color: '#36A269' }, { value: 'withdrawal', label: 'Retirada', color: '#D65C5C' }] },
    { name: 'amount', label: 'Importe', type: 'money', required: true, half: true },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'notes', label: 'Nota', type: 'text' },
  ],
};
