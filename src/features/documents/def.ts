import type { EntityDef } from '@/components/shared/types';
import { DOCUMENT_CATEGORIES } from '@/constants/options';
import { todayISO } from '@/utils/dates';

export const documentDef: EntityDef = {
  key: 'document',
  table: 'documents',
  singular: 'documento',
  newLabel: 'Nuevo documento',
  defaults: () => ({ category: 'Facturas', date: todayISO(), tags: [] }),
  fields: [
    { name: 'fileId', label: 'Archivo', type: 'file' },
    { name: 'name', label: 'Nombre', type: 'text', required: true },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'documents', baseOptions: DOCUMENT_CATEGORIES, required: true, half: true },
    { name: 'date', label: 'Fecha', type: 'date', half: true },
    { name: 'expiryDate', label: 'Fecha de caducidad', type: 'date', half: true, hint: 'Recibirás un aviso antes' },
    { name: 'tags', label: 'Etiquetas', type: 'tags' },
    {
      name: 'relatedType', label: 'Relacionado con', type: 'select', advanced: true, half: true,
      options: [{ value: 'trip', label: 'Viaje' }, { value: 'vehicle', label: 'Vehículo' }, { value: 'pet', label: 'Mascota' }, { value: 'maintenance', label: 'Mantenimiento' }, { value: 'transaction', label: 'Gasto' }, { value: 'goal', label: 'Objetivo' }, { value: 'loan', label: 'Préstamo' }, { value: 'home', label: 'Vivienda' }, { value: 'project', label: 'Proyecto' }, { value: 'subscription', label: 'Suscripción' }, { value: 'homeItem', label: 'Electrodoméstico o mueble' }],
    },
    { name: 'relatedId', label: 'Viaje', type: 'relation', relation: { table: 'trips', label: (r) => r.name }, advanced: true, half: true, showIf: (v) => v.relatedType === 'trip' },
    { name: 'relatedId', label: 'Vehículo', type: 'relation', relation: { table: 'vehicles', label: (r) => `${r.brand} ${r.model}` }, advanced: true, half: true, showIf: (v) => v.relatedType === 'vehicle' },
    { name: 'relatedId', label: 'Mascota', type: 'relation', relation: { table: 'pets', label: (r) => r.name }, advanced: true, half: true, showIf: (v) => v.relatedType === 'pet' },
    { name: 'relatedId', label: 'Mantenimiento', type: 'relation', relation: { table: 'maintenance', label: (r) => r.title }, advanced: true, half: true, showIf: (v) => v.relatedType === 'maintenance' },
    { name: 'relatedId', label: 'Gasto', type: 'relation', relation: { table: 'transactions', label: (r) => `${r.title} (${r.date})` }, advanced: true, half: true, showIf: (v) => v.relatedType === 'transaction' },
    { name: 'relatedId', label: 'Objetivo', type: 'relation', relation: { table: 'goals', label: (r) => r.title }, advanced: true, half: true, showIf: (v) => v.relatedType === 'goal' },
    { name: 'relatedId', label: 'Préstamo', type: 'relation', relation: { table: 'loans', label: (r) => r.name }, advanced: true, half: true, showIf: (v) => v.relatedType === 'loan' },
    { name: 'relatedId', label: 'Vivienda', type: 'relation', relation: { table: 'homes', label: (r) => r.name }, advanced: true, half: true, showIf: (v) => v.relatedType === 'home' },
    { name: 'relatedId', label: 'Proyecto', type: 'relation', relation: { table: 'projects', label: (r) => r.name }, advanced: true, half: true, showIf: (v) => v.relatedType === 'project' },
    { name: 'relatedId', label: 'Suscripción', type: 'relation', relation: { table: 'subscriptions', label: (r) => r.name }, advanced: true, half: true, showIf: (v) => v.relatedType === 'subscription' },
    { name: 'relatedId', label: 'Electrodoméstico o mueble', type: 'relation', relation: { table: 'homeItems', label: (r) => r.name }, advanced: true, half: true, showIf: (v) => v.relatedType === 'homeItem' },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v) => ({ ...v, relatedId: v.relatedType ? v.relatedId : undefined }),
};
