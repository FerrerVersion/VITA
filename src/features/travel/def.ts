import { createElement } from 'react';
import { CategoryBudgetsEditor, CurrenciesEditor } from './editors';
import type { EntityDef, FieldDef } from '@/components/shared/types';
import { PACKING_CATEGORIES, TRANSPORT_TYPES, TRIP_STATUS, toOptions } from '@/constants/options';

export const tripDef: EntityDef = {
  key: 'trip',
  table: 'trips',
  singular: 'viaje',
  newLabel: 'Nuevo viaje',
  defaults: () => ({ status: 'planning' }),
  fields: [
    { name: 'name', label: 'Nombre del viaje', type: 'text', required: true, placeholder: 'Escapada a Lisboa' },
    { name: 'destination', label: 'Destino', type: 'text', placeholder: 'Lisboa, Portugal' },
    { name: 'city', label: 'Ciudad', type: 'text', half: true },
    { name: 'country', label: 'País', type: 'text', half: true },
    { name: 'startDate', label: 'Fecha de inicio', type: 'date', half: true },
    { name: 'endDate', label: 'Fecha de finalización', type: 'date', half: true },
    { name: 'status', label: 'Estado', type: 'select', options: TRIP_STATUS, required: true, half: true },
    { name: 'budget', label: 'Presupuesto', type: 'money', half: true },
    { name: 'dailyBudget', label: 'Presupuesto diario', type: 'money', half: true, advanced: true, hint: 'Vacío = presupuesto ÷ días' },
    { name: 'currencies', label: 'Monedas del viaje', type: 'custom', advanced: true, render: (v, set) => createElement(CurrenciesEditor, { value: v as { code: string; rate: number }[], onChange: set }) },
    { name: 'categoryBudgets', label: 'Presupuesto por categoría', type: 'custom', advanced: true, render: (v, set) => createElement(CategoryBudgetsEditor, { value: v as Record<string, number>, onChange: set }) },
    { name: 'photoIds', label: 'Fotografías', type: 'photos' },
    { name: 'participantIds', label: 'Participantes', type: 'contacts', advanced: true },
    { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v) => {
    if (v.startDate && v.endDate && (v.endDate as string) < (v.startDate as string)) throw new Error('La fecha de finalización no puede ser anterior al inicio');
    return v;
  },
};

const common: FieldDef[] = [{ name: 'notes', label: 'Notas', type: 'textarea', advanced: true }];

export const tripItemDefs: Record<string, EntityDef> = {
  activity: {
    key: 'tripActivity', table: 'tripItems', singular: 'actividad', newLabel: 'Nueva actividad',
    defaults: () => ({ kind: 'activity', status: 'pending', done: 0 }),
    fields: [
      { name: 'title', label: 'Actividad', type: 'text', required: true, placeholder: 'Visita al museo' },
      { name: 'date', label: 'Fecha', type: 'date', half: true },
      { name: 'time', label: 'Hora', type: 'time', half: true },
      { name: 'location', label: 'Ubicación', type: 'text', half: true },
      { name: 'duration', label: 'Duración', type: 'text', placeholder: '2 h', half: true },
      { name: 'price', label: 'Precio', type: 'money', half: true },
      { name: 'status', label: 'Estado', type: 'select', half: true, options: [{ value: 'pending', label: 'Pendiente' }, { value: 'booked', label: 'Reservada' }, { value: 'done', label: 'Hecha' }, { value: 'cancelled', label: 'Cancelada' }] },
      { name: 'url', label: 'Enlace', type: 'url', advanced: true },
      { name: 'description', label: 'Descripción', type: 'textarea', advanced: true },
      ...common,
    ],
  },
  lodging: {
    key: 'tripLodging', table: 'tripItems', singular: 'alojamiento', newLabel: 'Nuevo alojamiento',
    defaults: () => ({ kind: 'lodging' }),
    fields: [
      { name: 'title', label: 'Nombre', type: 'text', required: true, placeholder: 'Hotel / apartamento' },
      { name: 'address', label: 'Dirección', type: 'text' },
      { name: 'date', label: 'Entrada', type: 'date', half: true },
      { name: 'endDate', label: 'Salida', type: 'date', half: true },
      { name: 'price', label: 'Precio', type: 'money', half: true },
      { name: 'reference', label: 'Nº de reserva', type: 'text', half: true },
      { name: 'url', label: 'Enlace', type: 'url', advanced: true },
      ...common,
    ],
  },
  transport: {
    key: 'tripTransport', table: 'tripItems', singular: 'transporte', newLabel: 'Nuevo transporte',
    defaults: () => ({ kind: 'transport', transportType: 'Avión' }),
    fields: [
      { name: 'transportType', label: 'Tipo', type: 'select', options: toOptions(TRANSPORT_TYPES), required: true, half: true },
      { name: 'title', label: 'Nombre / compañía', type: 'text', required: true, placeholder: 'Vuelo IB3100', half: true },
      { name: 'origin', label: 'Origen', type: 'text', half: true },
      { name: 'location', label: 'Destino', type: 'text', half: true },
      { name: 'date', label: 'Fecha de salida', type: 'date', half: true },
      { name: 'time', label: 'Hora de salida', type: 'time', half: true },
      { name: 'endDate', label: 'Fecha de llegada', type: 'date', half: true, advanced: true },
      { name: 'endTime', label: 'Hora de llegada', type: 'time', half: true, advanced: true },
      { name: 'price', label: 'Precio', type: 'money', half: true },
      { name: 'reference', label: 'Referencia / localizador', type: 'text', half: true },
      { name: 'url', label: 'Enlace', type: 'url', advanced: true },
      ...common,
    ],
  },
  packing: {
    key: 'tripPacking', table: 'tripItems', singular: 'elemento', newLabel: 'Añadir al equipaje',
    defaults: () => ({ kind: 'packing', packingCategory: 'Ropa', done: 0 }),
    fields: [
      { name: 'title', label: 'Elemento', type: 'text', required: true, placeholder: 'Cargador del móvil' },
      { name: 'packingCategory', label: 'Categoría', type: 'select', options: toOptions(PACKING_CATEGORIES), required: true },
    ],
  },
  place: {
    key: 'tripPlace', table: 'tripItems', singular: 'lugar', newLabel: 'Lugar pendiente',
    defaults: () => ({ kind: 'place', done: 0 }),
    fields: [
      { name: 'title', label: 'Lugar', type: 'text', required: true },
      { name: 'address', label: 'Dirección', type: 'text' },
      { name: 'url', label: 'Enlace', type: 'url' },
      ...common,
    ],
  },
  todo: {
    key: 'tripTodo', table: 'tripItems', singular: 'tarea previa', newLabel: 'Nueva tarea previa',
    defaults: () => ({ kind: 'todo', done: 0 }),
    fields: [
      { name: 'title', label: 'Tarea', type: 'text', required: true, placeholder: 'Renovar pasaporte' },
      { name: 'date', label: 'Fecha límite', type: 'date' },
      ...common,
    ],
  },
};
