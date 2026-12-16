import type { EntityDef } from '@/components/shared/types';
import { db } from '@/database/db';
import { syncLinkedExpense } from '@/services/linkedExpense';
import { PET_LOG_KINDS, PET_SPECIES, toOptions } from '@/constants/options';
import { todayISO } from '@/utils/dates';

export const petDef: EntityDef = {
  key: 'pet',
  table: 'pets',
  singular: 'mascota',
  newLabel: 'Nueva mascota',
  defaults: () => ({ species: 'Perro', sex: 'unknown' }),
  fields: [
    { name: 'name', label: 'Nombre', type: 'text', required: true },
    { name: 'photoIds', label: 'Fotografía', type: 'photos', max: 6 },
    { name: 'species', label: 'Especie', type: 'select', options: toOptions(PET_SPECIES), required: true, half: true },
    { name: 'breed', label: 'Raza', type: 'text', half: true },
    { name: 'birthDate', label: 'Fecha de nacimiento', type: 'date', half: true },
    { name: 'sex', label: 'Sexo', type: 'select', half: true, options: [{ value: 'male', label: 'Macho' }, { value: 'female', label: 'Hembra' }, { value: 'unknown', label: 'Sin indicar' }] },
    { name: 'weight', label: 'Peso', type: 'number', suffix: 'kg', half: true },
    { name: 'color', label: 'Color / capa', type: 'text', half: true },
    { name: 'identifier', label: 'Nº de identificación (chip)', type: 'text', advanced: true },
    { name: 'info', label: 'Información adicional', type: 'textarea', advanced: true },
  ],
};

export const petLogDef: EntityDef = {
  key: 'petLog',
  table: 'petLogs',
  singular: 'registro',
  newLabel: 'Nuevo registro',
  defaults: () => ({ kind: 'walk', date: todayISO() }),
  fields: [
    { name: 'kind', label: 'Tipo', type: 'chips', options: PET_LOG_KINDS },
    { name: 'title', label: 'Detalle', type: 'text', placeholder: 'Pienso, vacuna de la rabia, revisión…' },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'time', label: 'Hora', type: 'time', half: true },
    { name: 'value', label: 'Peso (kg)', type: 'number', half: true, showIf: (v) => v.kind === 'weight' },
    { name: 'value', label: 'Duración (min)', type: 'number', half: true, showIf: (v) => v.kind === 'walk' },
    { name: 'nextDate', label: 'Próxima fecha / recordatorio', type: 'date', half: true, showIf: (v) => ['vaccine', 'vet', 'medication', 'bath', 'care'].includes(v.kind as string) },
    { name: 'cost', label: 'Coste', type: 'money', half: true, hint: 'Se registrará también como gasto' },
    { name: 'accountId', label: 'Cuenta de pago', type: 'account', showIf: (v) => !!v.cost },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  afterSave: async (id, v) => {
    const petId = v.petId as string;
    if (!petId) return;
    const pet = await db.pets.get(petId);
    const kind = PET_LOG_KINDS.find((o) => o.value === v.kind)?.label ?? 'Mascota';
    await syncLinkedExpense({ field: 'petId', ownerId: petId, sourceId: id, amount: v.cost as number | undefined, title: `${(v.title as string) || kind} · ${pet?.name ?? ''}`.trim(), date: v.date as string, category: 'Mascotas', accountId: v.accountId as string | undefined });
    if (v.kind === 'weight' && v.value) {
      const latest = await db.petLogs.where('[petId+kind]').equals([petId, 'weight']).reverse().sortBy('date');
      if (latest[0]?.id === id) await db.pets.update(petId, { weight: Number(v.value), updatedAt: new Date().toISOString() });
    }
  },
};
