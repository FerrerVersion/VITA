import type { EntityDef } from '@/components/shared/types';
import { EVENT_CATEGORIES } from '@/constants/options';

export const eventDef: EntityDef = {
  key: 'event',
  table: 'events',
  singular: 'evento',
  newLabel: 'Nuevo evento',
  defaults: () => ({ allDay: false, color: '#8298C5' }),
  fields: [
    { name: 'title', label: 'Nombre', type: 'text', required: true, placeholder: 'Cena con amigos' },
    { name: 'startDate', label: 'Fecha de inicio', type: 'date', required: true, half: true },
    { name: 'endDate', label: 'Fecha de fin', type: 'date', half: true },
    { name: 'allDay', label: 'Todo el día', type: 'boolean', placeholder: 'Evento de día completo' },
    { name: 'startTime', label: 'Hora de inicio', type: 'time', half: true, showIf: (v) => !v.allDay },
    { name: 'endTime', label: 'Hora de fin', type: 'time', half: true, showIf: (v) => !v.allDay },
    { name: 'location', label: 'Ubicación', type: 'text', placeholder: 'Dirección o lugar' },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'events', baseOptions: EVENT_CATEGORIES, half: true },
    { name: 'reminder', label: 'Recordatorio', type: 'reminder', half: true },
    { name: 'color', label: 'Color', type: 'color', advanced: true },
    { name: 'recurrence', label: 'Repetición', type: 'recurrence', advanced: true },
    { name: 'participantIds', label: 'Participantes', type: 'contacts', advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v) => ({ ...v, endDate: v.endDate && (v.endDate as string) < (v.startDate as string) ? v.startDate : v.endDate }),
};
