import type { EntityDef } from '@/components/shared/types';
import { DESTINATION_STATUS } from '@/constants/options';

export const destinationDef: EntityDef = {
  key: 'destination',
  table: 'destinations',
  singular: 'destino',
  newLabel: 'Nuevo destino',
  defaults: () => ({ status: 'wish', priority: 'medium' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Kioto' },
    { name: 'city', label: 'Ciudad', type: 'text', half: true },
    { name: 'country', label: 'País', type: 'text', half: true },
    { name: 'photoIds', label: 'Fotografías', type: 'photos' },
    { name: 'budget', label: 'Presupuesto aproximado', type: 'money', half: true },
    { name: 'season', label: 'Época preferida', type: 'text', placeholder: 'Primavera', half: true },
    { name: 'priority', label: 'Prioridad', type: 'priority' },
    { name: 'status', label: 'Estado', type: 'select', options: DESTINATION_STATUS, required: true, advanced: true },
    { name: 'placesOfInterest', label: 'Lugares de interés', type: 'textarea', advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};
