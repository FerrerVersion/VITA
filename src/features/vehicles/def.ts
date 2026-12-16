import type { EntityDef } from '@/components/shared/types';
import { db } from '@/database/db';
import { syncLinkedExpense } from '@/services/linkedExpense';
import { BREAKDOWN_STATUS, FUEL_TYPES, VEHICLE_MAINTENANCE_KINDS, VEHICLE_RECORD_KINDS, toOptions } from '@/constants/options';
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
    { name: 'currentValue', label: 'Valor actual estimado', type: 'money', half: true, advanced: true, hint: 'Se suma al patrimonio' },
    { name: 'engine', label: 'Motor', type: 'text', half: true, advanced: true, placeholder: '1.5 TSI' },
    { name: 'engineCode', label: 'Código de motor', type: 'text', half: true, advanced: true },
    { name: 'displacement', label: 'Cilindrada', type: 'number', suffix: 'cc', half: true, advanced: true },
    { name: 'transmission', label: 'Cambio', type: 'select', options: toOptions(['Manual', 'Automático']), half: true, advanced: true },
    { name: 'vin', label: 'Nº de bastidor (VIN)', type: 'text', advanced: true },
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
  // Las modificaciones planificadas y los presupuestos de averías no son gastos reales.
  await syncLinkedExpense({ field: 'vehicleId', ownerId: vehicleId, sourceId: id, amount: v.planned ? 0 : (v.cost as number | undefined), title: `${(v.title as string) || label} · ${name}`, date: v.date as string, category: 'Vehículos', accountId: v.accountId as string | undefined });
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
    { name: 'kind', label: 'Tipo', type: 'select', options: VEHICLE_MAINTENANCE_KINDS, required: true, half: true },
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

export const breakdownDef: EntityDef = {
  key: 'breakdown', table: 'vehicleRecords', singular: 'avería', newLabel: 'Nueva avería', defaults: () => ({ kind: 'breakdown', date: todayISO(), status: 'open' }),
  beforeSave: (v) => ({ ...v, kind: 'breakdown' }),
  afterSave: afterVehicleRecord,
  fields: [
    { name: 'title', label: 'Avería', type: 'text', required: true, placeholder: 'Ruido al frenar' },
    { name: 'status', label: 'Estado', type: 'select', options: BREAKDOWN_STATUS, required: true, half: true },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'mileage', label: 'Kilometraje', type: 'number', suffix: 'km', half: true },
    { name: 'obdCode', label: 'Código OBD', type: 'text', half: true, placeholder: 'P0300' },
    { name: 'symptoms', label: 'Síntomas', type: 'textarea' },
    { name: 'diagnosis', label: 'Diagnóstico', type: 'textarea', advanced: true },
    { name: 'estimate', label: 'Presupuesto', type: 'money', half: true, advanced: true, hint: 'No cuenta como gasto' },
    { name: 'cost', label: 'Coste final', type: 'money', half: true, advanced: true, hint: 'Se registra como gasto' },
    { name: 'accountId', label: 'Cuenta de pago', type: 'account', advanced: true, showIf: (v) => !!v.cost },
    { name: 'workshop', label: 'Taller', type: 'text', half: true, advanced: true },
    { name: 'parts', label: 'Piezas cambiadas', type: 'textarea', advanced: true },
    { name: 'photoIds', label: 'Fotografías', type: 'photos', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const partDef: EntityDef = {
  key: 'part', table: 'vehicleRecords', singular: 'pieza', newLabel: 'Nueva pieza', defaults: () => ({ kind: 'part', date: todayISO() }),
  beforeSave: (v) => ({ ...v, kind: 'part' }),
  afterSave: afterVehicleRecord,
  fields: [
    { name: 'title', label: 'Pieza', type: 'text', required: true, placeholder: 'Pastillas de freno delanteras' },
    { name: 'brand', label: 'Marca', type: 'text', half: true },
    { name: 'reference', label: 'Referencia', type: 'text', half: true },
    { name: 'date', label: 'Fecha de montaje', type: 'date', required: true, half: true },
    { name: 'mileage', label: 'Kilometraje', type: 'number', suffix: 'km', half: true },
    { name: 'cost', label: 'Precio', type: 'money', half: true },
    { name: 'warrantyUntil', label: 'Garantía hasta', type: 'date', half: true },
    { name: 'accountId', label: 'Cuenta de pago', type: 'account', advanced: true, showIf: (v) => !!v.cost },
    { name: 'workshop', label: 'Taller / tienda', type: 'text', advanced: true },
    { name: 'nextMileage', label: 'Cambiar de nuevo a los', type: 'number', suffix: 'km', half: true, advanced: true },
    { name: 'nextDate', label: 'o en la fecha', type: 'date', half: true, advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};

export const modificationDef: EntityDef = {
  key: 'modification', table: 'vehicleRecords', singular: 'modificación', newLabel: 'Nueva modificación', defaults: () => ({ kind: 'modification', date: todayISO(), planned: false }),
  beforeSave: (v) => ({ ...v, kind: 'modification', planned: !!v.planned }),
  afterSave: afterVehicleRecord,
  fields: [
    { name: 'title', label: 'Modificación', type: 'text', required: true, placeholder: 'Llantas 18"' },
    { name: 'planned', label: 'Planificada (aún no hecha)', type: 'boolean', hint: 'Las planificadas no cuentan como gasto' },
    { name: 'date', label: 'Fecha', type: 'date', required: true, half: true },
    { name: 'cost', label: 'Coste', type: 'money', half: true },
    { name: 'brand', label: 'Marca', type: 'text', half: true, advanced: true },
    { name: 'reference', label: 'Referencia', type: 'text', half: true, advanced: true },
    { name: 'accountId', label: 'Cuenta de pago', type: 'account', advanced: true, showIf: (v) => !!v.cost && !v.planned },
    { name: 'photoIds', label: 'Fotografías', type: 'photos', advanced: true },
    { name: 'notes', label: 'Notas', type: 'textarea', advanced: true },
  ],
};
