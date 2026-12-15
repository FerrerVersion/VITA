import type { EntityDef } from '@/components/shared/types';
import { WISH_CATEGORIES, WISH_STATUS } from '@/constants/options';

export const wishDef: EntityDef = {
  key: 'wish',
  table: 'wishes',
  singular: 'deseo',
  newLabel: 'Nuevo deseo',
  favorite: true,
  defaults: () => ({ status: 'pending', category: 'Productos', priority: 'medium', favorite: 0 }),
  fields: [
    { name: 'title', label: 'Nombre', type: 'text', required: true, placeholder: 'Cámara analógica' },
    { name: 'photoIds', label: 'Fotografía', type: 'photos', max: 4 },
    { name: 'price', label: 'Precio aproximado', type: 'money', half: true },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'wishes', baseOptions: WISH_CATEGORIES, required: true, half: true },
    { name: 'priority', label: 'Prioridad', type: 'priority' },
    { name: 'status', label: 'Estado', type: 'select', options: WISH_STATUS, required: true, half: true },
    { name: 'date', label: 'Fecha', type: 'date', half: true },
    { name: 'url', label: 'Enlace', type: 'url', advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};
