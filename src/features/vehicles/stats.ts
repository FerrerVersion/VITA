import type { VehicleRecord } from '@/types/entities';

export interface ConsumptionPoint { date: string; mileage: number; l100: number }

/**
 * Consumo medio por el método de depósito lleno: entre dos repostajes con depósito completo,
 * litros repostados (los del tramo) / km recorridos × 100.
 */
export function consumptionSeries(records: VehicleRecord[]): ConsumptionPoint[] {
  const fuel = records.filter((r) => r.kind === 'fuel' && r.mileage && r.liters).sort((a, b) => a.mileage! - b.mileage!);
  const out: ConsumptionPoint[] = [];
  let lastFull: VehicleRecord | null = null;
  let liters = 0;
  for (const r of fuel) {
    if (lastFull) liters += r.liters!;
    if (r.fullTank) {
      if (lastFull) {
        const km = r.mileage! - lastFull.mileage!;
        if (km > 0) out.push({ date: r.date, mileage: r.mileage!, l100: Math.round((liters / km) * 1000) / 10 });
      }
      lastFull = r;
      liters = 0;
    }
  }
  return out;
}

export function vehicleStats(records: VehicleRecord[]) {
  const cons = consumptionSeries(records);
  const avgConsumption = cons.length ? Math.round((cons.reduce((a, c) => a + c.l100, 0) / cons.length) * 10) / 10 : null;
  const fuelCost = records.filter((r) => r.kind === 'fuel').reduce((a, r) => a + (r.cost ?? 0), 0);
  const maintenanceCost = records.filter((r) => r.kind !== 'fuel' && !r.planned).reduce((a, r) => a + (r.cost ?? 0), 0);
  const kms = records.map((r) => r.mileage).filter((m): m is number => !!m);
  const distance = kms.length >= 2 ? Math.max(...kms) - Math.min(...kms) : 0;
  const costPerKm = distance > 0 ? Math.round((fuelCost + maintenanceCost) / distance) / 100 : null; // euros/km
  const fuelLiters = records.filter((r) => r.kind === 'fuel').reduce((a, r) => a + (r.liters ?? 0), 0);
  return { cons, avgConsumption, fuelCost, maintenanceCost, totalCost: fuelCost + maintenanceCost, distance, costPerKm, fuelLiters };
}

/** Km diarios medios según el historial (para estimar cuándo se alcanzará un kilometraje). */
export function kmPerDay(records: VehicleRecord[]): number | null {
  const pts = records.filter((r) => r.mileage).sort((a, b) => a.date.localeCompare(b.date));
  if (pts.length < 2) return null;
  const days = (new Date(pts.at(-1)!.date).getTime() - new Date(pts[0].date).getTime()) / 86_400_000;
  const km = pts.at(-1)!.mileage! - pts[0].mileage!;
  return days >= 7 && km > 0 ? km / days : null;
}

/**
 * Próximo mantenimiento por fecha o por km: gana el límite que llegue antes.
 * Si solo hay km, se estima la fecha con el ritmo de uso.
 */
export function nextLimit(r: Pick<VehicleRecord, 'nextDate' | 'nextMileage'>, currentKm: number | undefined, perDay: number | null, today = new Date()) {
  const byDate = r.nextDate ? new Date(r.nextDate) : null;
  const kmLeft = r.nextMileage && currentKm !== undefined ? r.nextMileage - currentKm : null;
  const byKm = kmLeft !== null && perDay ? new Date(today.getTime() + (kmLeft / perDay) * 86_400_000) : null;
  if (byDate && byKm) return byDate <= byKm ? { by: 'date' as const, date: byDate, kmLeft } : { by: 'km' as const, date: byKm, kmLeft };
  if (byDate) return { by: 'date' as const, date: byDate, kmLeft };
  if (kmLeft !== null) return { by: 'km' as const, date: byKm, kmLeft };
  return null;
}

/** Coste total de propiedad: compra − valor actual (depreciación) + combustible + mantenimiento. */
export function ownershipCost(v: { purchasePrice?: number; currentValue?: number; purchaseDate?: string }, records: VehicleRecord[], today = new Date()) {
  const s = vehicleStats(records);
  const depreciation = v.purchasePrice && v.currentValue !== undefined ? Math.max(0, v.purchasePrice - v.currentValue) : 0;
  const total = depreciation + s.totalCost;
  const months = v.purchaseDate ? Math.max(1, Math.round((today.getTime() - new Date(v.purchaseDate).getTime()) / (30.44 * 86_400_000))) : null;
  return { depreciation, running: s.totalCost, total, perMonth: months ? Math.round(total / months) : null, perKm: s.distance ? Math.round(total / s.distance) : null, months };
}
