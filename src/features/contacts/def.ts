import type { EntityDef } from '@/components/shared/types';
import { RELATIONS } from '@/constants/options';

export const contactDef: EntityDef = {
  key: 'contact',
  table: 'contacts',
  singular: 'persona',
  newLabel: 'Nueva persona',
  defaults: () => ({ relation: 'Familia', color: '#8298C5' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, half: true },
    { name: 'lastName', label: 'Apellidos', type: 'text', half: true },
    { name: 'photoIds', label: 'Fotografía', type: 'photos', max: 1 },
    { name: 'relation', label: 'Relación', type: 'category', scope: 'relations', baseOptions: RELATIONS, half: true },
    { name: 'birthday', label: 'Cumpleaños', type: 'date', half: true },
    { name: 'color', label: 'Color identificativo', type: 'color' },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};
