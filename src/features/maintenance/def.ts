import type { EntityDef } from '@/components/shared/types';
import { FREQUENCIES, MAINTENANCE_CATEGORIES, MAINTENANCE_STATUS } from '@/constants/options';

export const maintenanceDef: EntityDef = {
  key: 'maintenance',
  table: 'maintenance',
  singular: 'mantenimiento',
  newLabel: 'Nuevo mantenimiento',
  defaults: () => ({ status: 'scheduled', category: 'Limpieza periódica', history: [] }),
  fields: [
    { name: 'title', label: 'Nombre', type: 'text', required: true, placeholder: 'Limpiar filtro del aire acondicionado' },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'maintenance', baseOptions: MAINTENANCE_CATEGORIES, required: true, half: true },
    { name: 'status', label: 'Estado', type: 'select', options: MAINTENANCE_STATUS, required: true, half: true },
    { name: 'date', label: 'Última vez', type: 'date', half: true },
    { name: 'nextDate', label: 'Próxima revisión', type: 'date', half: true },
    { name: 'frequencyDays', label: 'Frecuencia', type: 'select', options: FREQUENCIES, half: true },
    { name: 'cost', label: 'Coste', type: 'money', half: true },
    { name: 'responsibleId', label: 'Responsable', type: 'contact', advanced: true },
    { name: 'photoIds', label: 'Fotografías', type: 'photos', advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v) => ({ ...v, frequencyDays: v.frequencyDays ? Number(v.frequencyDays) : undefined }),
};
