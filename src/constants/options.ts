import type { Priority } from '@/types/entities';

export type Option = { value: string; label: string; color?: string };

export const PRIORITIES: (Option & { value: Priority })[] = [
  { value: 'low', label: 'Baja', color: '#8298C5' },
  { value: 'medium', label: 'Media', color: '#78998C' },
  { value: 'high', label: 'Alta', color: '#E5A94D' },
  { value: 'urgent', label: 'Urgente', color: '#D65C5C' },
];
export const PRIORITY_RANK: Record<string, number> = { urgent: 4, high: 3, medium: 2, low: 1 };

export const TASK_STATUS: Option[] = [
  { value: 'pending', label: 'Pendiente', color: '#8298C5' },
  { value: 'in_progress', label: 'En progreso', color: '#E5A94D' },
  { value: 'completed', label: 'Completada', color: '#36A269' },
  { value: 'archived', label: 'Archivada', color: '#7D877F' },
];

export const TASK_CATEGORIES = ['Limpieza', 'Cocina', 'Colada', 'Recados', 'Administración', 'Reparaciones', 'Jardín', 'Personal', 'Trabajo', 'Otros'];

export const SHOPPING_CATEGORIES = [
  'Frutas y verduras', 'Carne', 'Pescado', 'Lácteos', 'Panadería', 'Bebidas', 'Congelados', 'Despensa', 'Limpieza', 'Higiene', 'Mascotas', 'Otros',
];

export const UNITS = ['ud', 'kg', 'g', 'L', 'ml', 'paquete', 'caja', 'bote', 'docena', 'botella', 'lata', 'bolsa'];

export const EVENT_CATEGORIES = ['Personal', 'Trabajo', 'Familia', 'Salud', 'Social', 'Hogar', 'Deporte', 'Otros'];

export const IMPORTANT_DATE_CATEGORIES: Option[] = [
  { value: 'birthday', label: 'Cumpleaños', color: '#D07A8C' },
  { value: 'anniversary', label: 'Aniversario', color: '#C58C6E' },
  { value: 'celebration', label: 'Celebración', color: '#9A86C5' },
  { value: 'family', label: 'Familiar', color: '#78998C' },
  { value: 'milestone', label: 'Momento importante', color: '#8298C5' },
  { value: 'custom', label: 'Personalizada', color: '#7D877F' },
];

export const PLAN_CATEGORIES = ['Restaurantes', 'Cine', 'Escapadas', 'Conciertos', 'Excursiones', 'Actividades', 'Experiencias', 'Planes en casa', 'Deportes', 'Compras', 'Otros'];

export const PLAN_STATUS: Option[] = [
  { value: 'idea', label: 'Idea', color: '#9A86C5' },
  { value: 'pending', label: 'Pendiente', color: '#8298C5' },
  { value: 'planned', label: 'Planificado', color: '#E5A94D' },
  { value: 'done', label: 'Realizado', color: '#36A269' },
  { value: 'cancelled', label: 'Cancelado', color: '#7D877F' },
];

export const MEMORY_CATEGORIES = ['Viajes', 'Familia', 'Pareja', 'Amigos', 'Celebraciones', 'Naturaleza', 'Gastronomía', 'Logros', 'Día a día', 'Otros'];

export const WISH_CATEGORIES = ['Productos', 'Tecnología', 'Ropa', 'Regalos', 'Experiencias', 'Viajes', 'Lugares', 'Actividades', 'Vehículos', 'Hogar', 'Otros'];
export const WISH_STATUS: Option[] = [
  { value: 'pending', label: 'Pendiente', color: '#8298C5' },
  { value: 'in_progress', label: 'En proceso', color: '#E5A94D' },
  { value: 'achieved', label: 'Conseguido', color: '#36A269' },
  { value: 'discarded', label: 'Descartado', color: '#7D877F' },
];

export const EXPENSE_CATEGORIES = ['Alimentación', 'Vivienda', 'Transporte', 'Ocio', 'Viajes', 'Salud', 'Mascotas', 'Vehículos', 'Tecnología', 'Ropa', 'Compras', 'Suscripciones', 'Hogar', 'Otros'];
export const INCOME_CATEGORIES = ['Nómina', 'Freelance', 'Ventas', 'Regalos', 'Inversiones', 'Reembolsos', 'Otros'];
export const PAYMENT_METHODS = ['Tarjeta', 'Efectivo', 'Transferencia', 'Bizum', 'Domiciliación', 'Otro'];

export const BUDGET_TYPES: Option[] = [
  { value: 'monthly', label: 'Mensual general' },
  { value: 'category', label: 'Por categoría' },
  { value: 'custom', label: 'Personalizado' },
  { value: 'trip', label: 'Para un viaje' },
  { value: 'activity', label: 'Para actividades' },
];
export const BUDGET_PERIODS: Option[] = [
  { value: 'monthly', label: 'Mensual' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'yearly', label: 'Anual' },
  { value: 'once', label: 'Periodo concreto' },
];

export const GOAL_CATEGORIES = ['Vivienda', 'Viajes', 'Aprendizaje', 'Ahorro', 'Vehículo', 'Proyecto', 'Hábitos', 'Salud', 'Actividad', 'Otros'];
export const GOAL_STATUS: Option[] = [
  { value: 'active', label: 'Activo', color: '#78998C' },
  { value: 'paused', label: 'En pausa', color: '#E5A94D' },
  { value: 'completed', label: 'Completado', color: '#36A269' },
  { value: 'abandoned', label: 'Abandonado', color: '#7D877F' },
];

export const SAVINGS_STATUS: Option[] = [
  { value: 'active', label: 'Activa', color: '#78998C' },
  { value: 'paused', label: 'En pausa', color: '#E5A94D' },
  { value: 'completed', label: 'Completada', color: '#36A269' },
];

export const TRIP_STATUS: Option[] = [
  { value: 'idea', label: 'Idea', color: '#9A86C5' },
  { value: 'pending', label: 'Pendiente', color: '#8298C5' },
  { value: 'planning', label: 'En planificación', color: '#E5A94D' },
  { value: 'confirmed', label: 'Confirmado', color: '#5F95B5' },
  { value: 'ongoing', label: 'En curso', color: '#36A269' },
  { value: 'finished', label: 'Finalizado', color: '#4F7063' },
  { value: 'cancelled', label: 'Cancelado', color: '#7D877F' },
];
export const TRANSPORT_TYPES = ['Avión', 'Tren', 'Autobús', 'Vehículo propio', 'Alquiler', 'Barco', 'Taxi', 'Otro'];
export const PACKING_CATEGORIES = ['Ropa', 'Higiene', 'Tecnología', 'Documentación', 'Medicación', 'Accesorios', 'Otros'];

export const DESTINATION_STATUS: Option[] = [
  { value: 'wish', label: 'Pendiente', color: '#8298C5' },
  { value: 'planned', label: 'Planificado', color: '#E5A94D' },
  { value: 'visited', label: 'Visitado', color: '#36A269' },
];

export const MEAL_SLOTS: Option[] = [
  { value: 'breakfast', label: 'Desayuno' },
  { value: 'brunch', label: 'Almuerzo' },
  { value: 'lunch', label: 'Comida' },
  { value: 'snack', label: 'Merienda' },
  { value: 'dinner', label: 'Cena' },
];

export const RECIPE_CATEGORIES = ['Entrantes', 'Principales', 'Pasta y arroces', 'Carnes', 'Pescados', 'Verduras', 'Sopas', 'Ensaladas', 'Postres', 'Desayunos', 'Bebidas', 'Otros'];
export const DIFFICULTY: Option[] = [
  { value: 'easy', label: 'Fácil', color: '#36A269' },
  { value: 'medium', label: 'Media', color: '#E5A94D' },
  { value: 'hard', label: 'Difícil', color: '#D65C5C' },
];

export const INVENTORY_CATEGORIES = ['Despensa', 'Nevera', 'Congelador', 'Limpieza', 'Higiene', 'Electrodomésticos', 'Herramientas', 'Muebles', 'Otros'];

export const MAINTENANCE_CATEGORIES = ['Limpieza periódica', 'Reparaciones', 'Revisiones', 'Electrodomésticos', 'Instalaciones', 'Filtros', 'Muebles', 'Garantías', 'Personalizado'];
export const MAINTENANCE_STATUS: Option[] = [
  { value: 'pending', label: 'Pendiente', color: '#E5A94D' },
  { value: 'scheduled', label: 'Programado', color: '#8298C5' },
  { value: 'done', label: 'Realizado', color: '#36A269' },
];
export const FREQUENCIES: Option[] = [
  { value: '', label: 'Sin repetición' },
  { value: '7', label: 'Semanal' },
  { value: '14', label: 'Cada 2 semanas' },
  { value: '30', label: 'Mensual' },
  { value: '90', label: 'Trimestral' },
  { value: '180', label: 'Semestral' },
  { value: '365', label: 'Anual' },
  { value: '730', label: 'Cada 2 años' },
];

export const PET_SPECIES = ['Perro', 'Gato', 'Conejo', 'Ave', 'Pez', 'Roedor', 'Reptil', 'Otro'];
export const PET_LOG_KINDS: Option[] = [
  { value: 'food', label: 'Alimentación', color: '#C9A15A' },
  { value: 'walk', label: 'Paseo', color: '#78998C' },
  { value: 'care', label: 'Cuidados', color: '#9A86C5' },
  { value: 'bath', label: 'Baño', color: '#5F95B5' },
  { value: 'vaccine', label: 'Vacuna', color: '#36A269' },
  { value: 'vet', label: 'Veterinario', color: '#D65C5C' },
  { value: 'medication', label: 'Medicación', color: '#E5A94D' },
  { value: 'weight', label: 'Peso', color: '#8298C5' },
];

export const FUEL_TYPES = ['Gasolina', 'Diésel', 'Híbrido', 'Híbrido enchufable', 'Eléctrico', 'GLP', 'Otro'];
export const VEHICLE_RECORD_KINDS: Option[] = [
  { value: 'oil', label: 'Cambio de aceite' },
  { value: 'filters', label: 'Filtros' },
  { value: 'tires', label: 'Neumáticos' },
  { value: 'brakes', label: 'Frenos' },
  { value: 'battery', label: 'Batería' },
  { value: 'repair', label: 'Reparación' },
  { value: 'service', label: 'Revisión' },
  { value: 'itv', label: 'ITV' },
  { value: 'insurance', label: 'Seguro' },
  { value: 'tax', label: 'Impuestos' },
  { value: 'custom', label: 'Otro mantenimiento' },
  { value: 'breakdown', label: 'Avería' },
  { value: 'part', label: 'Pieza' },
  { value: 'modification', label: 'Modificación' },
  { value: 'parking', label: 'Aparcamiento / peajes' },
];
/** Tipos que se registran como mantenimiento general (sin averías, piezas ni modificaciones). */
export const VEHICLE_MAINTENANCE_KINDS = VEHICLE_RECORD_KINDS.filter((k) => !['breakdown', 'part', 'modification'].includes(k.value));
export const BREAKDOWN_STATUS: Option[] = [
  { value: 'open', label: 'Detectada', color: '#D65C5C' },
  { value: 'diagnosed', label: 'Diagnosticada', color: '#E5A94D' },
  { value: 'repairing', label: 'En reparación', color: '#8298C5' },
  { value: 'fixed', label: 'Reparada', color: '#36A269' },
];

export const DOCUMENT_CATEGORIES = ['Facturas', 'Garantías', 'Contratos', 'Seguros', 'Vehículos', 'Viajes', 'Justificantes', 'Fotografías', 'Salud', 'Identidad', 'Otros'];

export const RELATIONS = ['Pareja', 'Familia', 'Amistad', 'Trabajo', 'Vecindario', 'Otro'];

export const NOTE_TYPES: Option[] = [
  { value: 'text', label: 'Texto' },
  { value: 'list', label: 'Lista' },
  { value: 'checklist', label: 'Checklist' },
  { value: 'idea', label: 'Idea' },
  { value: 'reminder', label: 'Recordatorio' },
];

export const COLOR_SWATCHES = ['#78998C', '#4F7063', '#8298C5', '#5F95B5', '#9A86C5', '#B488B8', '#D07A8C', '#D65C5C', '#D08A5C', '#E5A94D', '#C9A15A', '#8A9A6E', '#7D877F'];

export const NOTE_COLORS = ['', '#F3E3B5', '#D9E7DC', '#DCE3F2', '#EBDDF0', '#F4DCD9', '#E6E1D6'];

export const ICON_EMOJIS = ['🛒', '🏠', '🎁', '🍎', '🥖', '🧴', '🐶', '🎉', '✈️', '🚗', '💡', '📚', '💼', '🌿', '☕', '🎬', '🏖️', '💍', '🎸', '⚽', '🧳', '🏔️', '🍷', '🧸'];

export const optionLabel = (opts: Option[], value?: string) => opts.find((o) => o.value === value)?.label ?? value ?? '';
export const optionColor = (opts: Option[], value?: string) => opts.find((o) => o.value === value)?.color;
export const toOptions = (values: string[]): Option[] => values.map((v) => ({ value: v, label: v }));
