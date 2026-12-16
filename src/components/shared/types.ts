import type { ReactNode } from 'react';
import type { Option } from '@/constants/options';

export type FieldType =
  | 'text' | 'textarea' | 'number' | 'money' | 'date' | 'time' | 'select' | 'chips' | 'category' | 'contact' | 'contacts'
  | 'photos' | 'color' | 'emoji' | 'url' | 'tags' | 'rating' | 'boolean' | 'priority' | 'recurrence' | 'checklist'
  | 'relation' | 'file' | 'ingredients' | 'steps' | 'reminder' | 'account' | 'weekdays' | 'multiselect' | 'custom';

export interface RelationConfig {
  table: string;
  label: (r: Record<string, any>) => string; // eslint-disable-line @typescript-eslint/no-explicit-any
  filter?: (r: Record<string, any>) => boolean; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: Option[];
  /** Ámbito de categorías personalizadas. */
  scope?: string;
  baseOptions?: string[];
  relation?: RelationConfig;
  advanced?: boolean;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  hint?: string;
  half?: boolean;
  showIf?: (values: Record<string, unknown>) => boolean;
  /** Editor propio para campos 'custom'. */
  render?: (value: unknown, onChange: (v: unknown) => void, values: Record<string, unknown>) => ReactNode;
}

export interface EntityDef {
  key: string;
  table: string;
  singular: string;
  newLabel: string;
  editLabel?: string;
  fields: FieldDef[];
  defaults?: () => Record<string, unknown>;
  /** Ajustes finales antes de guardar (valores ya convertidos). */
  beforeSave?: (values: Record<string, unknown>, original?: Record<string, unknown>) => Record<string, unknown> | Promise<Record<string, unknown>>;
  /** Efectos tras guardar (p. ej. crear o actualizar el gasto vinculado). */
  afterSave?: (id: string, values: Record<string, unknown>, original?: Record<string, unknown>) => Promise<void>;
  favorite?: boolean;
}
