import type { EntityDef } from '@/components/shared/types';
import { NOTE_COLORS, NOTE_TYPES } from '@/constants/options';

export const noteDef: EntityDef = {
  key: 'note',
  table: 'notes',
  singular: 'nota',
  newLabel: 'Nueva nota',
  defaults: () => ({ type: 'text', content: '', pinned: 0, archived: 0, checklist: [], tags: [], color: '' }),
  fields: [
    { name: 'title', label: 'Título', type: 'text', placeholder: 'Sin título' },
    { name: 'type', label: 'Tipo', type: 'chips', options: NOTE_TYPES },
    { name: 'content', label: 'Contenido', type: 'textarea', placeholder: 'Escribe aquí…' },
    { name: 'checklist', label: 'Checklist', type: 'checklist', showIf: (v) => v.type === 'checklist' || v.type === 'list' },
    { name: 'color', label: 'Color', type: 'color', options: NOTE_COLORS.map((c) => ({ value: c, label: c })) },
    { name: 'tags', label: 'Etiquetas', type: 'tags', advanced: true },
    { name: 'category', label: 'Categoría', type: 'category', scope: 'notes', advanced: true, half: true },
    { name: 'remindAt', label: 'Recordar el día', type: 'date', advanced: true, half: true },
    { name: 'photoIds', label: 'Fotografías', type: 'photos', advanced: true },
  ],
  beforeSave: (v) => ({ ...v, title: v.title ?? '', content: v.content ?? '' }),
};
