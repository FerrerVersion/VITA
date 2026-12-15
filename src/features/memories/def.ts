import type { EntityDef } from '@/components/shared/types';
import { MEMORY_CATEGORIES } from '@/constants/options';
import { todayISO } from '@/utils/dates';

export const memoryDef: EntityDef = {
  key: 'memory',
  table: 'memories',
  singular: 'recuerdo',
  newLabel: 'Nuevo recuerdo',
  favorite: true,
  defaults: () => ({ date: todayISO(), favorite: 0, photoIds: [] }),
  fields: [
    { name: 'title', label: 'Título', type: 'text', required: true, placeholder: 'Atardecer en la playa' },
    { name: 'photoIds', label: 'Fotografías', type: 'photos', max: 60 },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'location', label: 'Ubicación', type: 'text', half: true },
    { name: 'description', label: 'Descripción', type: 'textarea', placeholder: '¿Qué hizo especial este momento?' },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'memories', baseOptions: MEMORY_CATEGORIES, half: true },
    { name: 'albumId', label: 'Álbum', type: 'relation', relation: { table: 'albums', label: (r) => r.name }, half: true, placeholder: 'Sin álbum' },
    { name: 'contactIds', label: 'Personas', type: 'contacts', advanced: true },
    { name: 'tripId', label: 'Viaje relacionado', type: 'relation', relation: { table: 'trips', label: (r) => r.name }, advanced: true, half: true },
    { name: 'planId', label: 'Plan relacionado', type: 'relation', relation: { table: 'plans', label: (r) => r.title }, advanced: true, half: true },
    { name: 'favorite', label: 'Favorito', type: 'boolean', placeholder: 'Marcar como favorito', advanced: true },
  ],
  beforeSave: (v) => ({ ...v, favorite: v.favorite ? 1 : 0 }),
};

export const albumDef: EntityDef = {
  key: 'album',
  table: 'albums',
  singular: 'álbum',
  newLabel: 'Nuevo álbum',
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true, placeholder: 'Verano 2026' },
    { name: 'description', label: 'Descripción', type: 'textarea' },
  ],
};
