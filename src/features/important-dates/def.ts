import type { EntityDef } from '@/components/shared/types';
import { IMPORTANT_DATE_CATEGORIES } from '@/constants/options';

export const importantDateDef: EntityDef = {
  key: 'importantDate',
  table: 'importantDates',
  singular: 'fecha',
  newLabel: 'Nueva fecha importante',
  defaults: () => ({ category: 'birthday', yearly: true, reminderDays: 7 }),
  fields: [
    { name: 'title', label: 'Nombre', type: 'text', required: true, placeholder: 'Nuestro aniversario' },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'category', label: 'Tipo', type: 'select', options: IMPORTANT_DATE_CATEGORIES, required: true, half: true },
    { name: 'yearly', label: 'Repetición anual', type: 'boolean', placeholder: 'Se repite cada año' },
    {
      name: 'reminderDays', label: 'Avisarme', type: 'select', half: true,
      options: [{ value: '0', label: 'El mismo día' }, { value: '1', label: '1 día antes' }, { value: '3', label: '3 días antes' }, { value: '7', label: '1 semana antes' }, { value: '14', label: '2 semanas antes' }, { value: '30', label: '1 mes antes' }],
    },
    { name: 'contactIds', label: 'Personas relacionadas', type: 'contacts' },
    { name: 'photoIds', label: 'Fotografía', type: 'photos', max: 4, advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
  ],
  beforeSave: (v) => ({ ...v, reminderDays: v.reminderDays === undefined ? 7 : Number(v.reminderDays) }),
};
