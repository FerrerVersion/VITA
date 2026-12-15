import type { EntityDef } from '@/components/shared/types';
import { PLAN_CATEGORIES, PLAN_STATUS } from '@/constants/options';

export const planDef: EntityDef = {
  key: 'plan',
  table: 'plans',
  singular: 'plan',
  newLabel: 'Nuevo plan',
  favorite: true,
  defaults: () => ({ status: 'idea', category: 'Restaurantes', priority: 'medium', favorite: 0 }),
  fields: [
    { name: 'title', label: 'Nombre', type: 'text', required: true, placeholder: 'Probar ese restaurante japonés' },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'plans', baseOptions: PLAN_CATEGORIES, required: true, half: true },
    { name: 'status', label: 'Estado', type: 'select', options: PLAN_STATUS, required: true, half: true },
    { name: 'date', label: 'Fecha prevista', type: 'date', half: true },
    { name: 'time', label: 'Hora', type: 'time', half: true },
    { name: 'photoIds', label: 'Fotografías', type: 'photos' },
    { name: 'location', label: 'Ubicación', type: 'text', half: true },
    { name: 'estimatedPrice', label: 'Precio estimado', type: 'money', half: true },
    { name: 'participantIds', label: 'Participantes', type: 'contacts', advanced: true },
    { name: 'address', label: 'Dirección', type: 'text', advanced: true },
    { name: 'url', label: 'Enlace', type: 'url', advanced: true, placeholder: 'https://' },
    { name: 'priority', label: 'Prioridad', type: 'priority', advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};
