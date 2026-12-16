import type { EntityDef } from '@/components/shared/types';
import { db } from '@/database/db';
import { syncLinkedExpense } from '@/services/linkedExpense';
import { FUEL_TYPES, VEHICLE_RECORD_KINDS, toOptions } from '@/constants/options';
import { todayISO } from '@/utils/dates';

export const vehicleDef: EntityDef = {
  key: 'vehicle',
  table: 'vehicles',
  singular: 'vehículo',
  newLabel: 'Nuevo vehículo',
  defaults: () => ({ fuel: 'Gasolina' }),
  fields: [
    { name: 'brand', label: 'Marca', type: 'text', required: true, half: true },
    { name: 'model', label: 'Modelo', type: 'text', required: true, half: true },
    { name: 'version', label: 'Versión', type: 'text', half: true },
    { name: 'year', label: 'Año', type: 'number', half: true, min: 1900, max: 2100 },
    { name: 'plate', label: 'Matrícula', type: 'text', half: true },
    { name: 'mileage', label: 'Kilometraje', type: 'number', suffix: 'km', half: true, min: 0 },
    { name: 'photoIds', label: 'Fotografía', type: 'photos', max: 6 },
    { name: 'fuel', label: 'Combustible', type: 'select', options: toOptions(FUEL_TYPES), half: true, advanced: true },
    { name: 'power', label: 'Potencia', type: 'number', suffix: 'CV', half: true, advanced: true },
    { name: 'color', label: 'Color', type: 'text', half: true, advanced: true },
    { name: 'purchaseDate', label: 'Fecha de compra', type: 'date', half: true, advanced: true },
    { name: 'purchasePrice', label: 'Precio de compra', type: 'money', half: true, advanced: true },
    { name: 'info', label: 'Información adicional', type: 'textarea', advanced: true },
  ],
};


/** Gasto vinculado + kilometraje del vehículo actualizado si el registro es más reciente. */
async function afterVehicleRecord(id: string, v: Record<string, unknown>) {
  const vehicleId = v.vehicleId as string;
  if (!vehicleId) return;
  const kind = v.kind as string;
  const label = kind === 'fuel' ? 'Repostaje' : (VEHICLE_RECORD_KINDS.find((o) => o.value === kind)?.label ?? 'Mantenimiento');
  const vehicle = await db.vehicles.get(vehicleId);
  const name = vehicle ? `${vehicle.brand} ${vehicle.model}` : 'vehículo';
  await syncLinkedExpense({ field: 'vehicleId', ownerId: vehicleId, sourceId: id, amount: v.cost as number | undefined, title: `${(v.title as string) || label} · ${name}`, date: v.date as string, category: 'Vehículos', accountId: v.accountId as string | undefined });
  const km = Number(v.mileage ?? 0);
  if (vehicle && km > (vehicle.mileage ?? 0)) await db.vehicles.update(vehicleId, { mileage: km, updatedAt: new Date().toISOString() });
}

export const vehicleRecordDef: EntityDef = {
  key: 'vehicleRecord',
  table: 'vehicleRecords',
  singular: 'mantenimiento',
  newLabel: 'Nuevo mantenimiento',
  defaults: () => ({ kind: 'service', date: todayISO() }),
  fields: [
    { name: 'kind', label: 'Tipo', type: 'select', options: VEHICLE_RECORD_KINDS, required: true, half: true },
    { name: 'title', label: 'Nombre', type: 'text', half: true, placeholder: 'Opcional' },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'mileage', label: 'Kilometraje', type: 'number', suffix: 'km', half: true },
    { name: 'cost', label: 'Coste', type: 'money', half: true, hint: 'Se registrará también como gasto' },
    { name: 'accountId', label: 'Cuenta de pago', type: 'account', showIf: (v) => !!v.cost },
    { name: 'workshop', label: 'Taller', type: 'text', half: true },
    { name: 'nextDate', label: 'Próxima revisión (fecha)', type: 'date', half: true },
    { name: 'nextMileage', label: 'Próxima revisión (km)', type: 'number', suffix: 'km', half: true },
    { name: 'photoIds', label: 'Fotografías', type: 'photos', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  afterSave: afterVehicleRecord,
};

export const fuelDef: EntityDef = {
  key: 'fuel',
  table: 'vehicleRecords',
  singular: 'repostaje',
  newLabel: 'Nuevo repostaje',
  defaults: () => ({ kind: 'fuel', date: todayISO(), fullTank: true }),
  fields: [
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'mileage', label: 'Kilometraje', type: 'number', suffix: 'km', required: true, half: true },
    { name: 'liters', label: 'Litros', type: 'number', suffix: 'L', required: true, half: true },
    { name: 'pricePerLiter', label: 'Precio por litro', type: 'number', suffix: '€/L', half: true, hint: 'Se calcula si indicas el total' },
    { name: 'cost', label: 'Importe total', type: 'money', half: true, hint: 'Se calcula si indicas el precio por litro' },
    { name: 'accountId', label: 'Cuenta de pago', type: 'account' },
    { name: 'fullTank', label: 'Depósito completo', type: 'boolean', placeholder: 'He llenado el depósito', half: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
  beforeSave: (v) => {
    const liters = Number(v.liters ?? 0);
    let cost = v.cost as number | undefined;
    let ppl = v.pricePerLiter as number | undefined;
    if (!cost && ppl && liters) cost = Math.round(ppl * liters * 100);
    if (cost && !ppl && liters) ppl = Math.round((cost / 100 / liters) * 1000) / 1000;
    return { ...v, kind: 'fuel', cost, pricePerLiter: ppl };
  },
  afterSave: afterVehicleRecord,
};
