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
  const maintenanceCost = records.filter((r) => r.kind !== 'fuel').reduce((a, r) => a + (r.cost ?? 0), 0);
  const kms = records.map((r) => r.mileage).filter((m): m is number => !!m);
  const distance = kms.length >= 2 ? Math.max(...kms) - Math.min(...kms) : 0;
  const costPerKm = distance > 0 ? Math.round((fuelCost + maintenanceCost) / distance) / 100 : null; // euros/km
  const fuelLiters = records.filter((r) => r.kind === 'fuel').reduce((a, r) => a + (r.liters ?? 0), 0);
  return { cons, avgConsumption, fuelCost, maintenanceCost, totalCost: fuelCost + maintenanceCost, distance, costPerKm, fuelLiters };
}
