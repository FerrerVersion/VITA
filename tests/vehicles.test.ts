import { describe, expect, it } from 'vitest';
import { consumptionSeries, vehicleStats } from '@/features/vehicles/stats';
import type { VehicleRecord } from '@/types/entities';

const r = (p: Partial<VehicleRecord>): VehicleRecord => ({ id: Math.random().toString(), vehicleId: 'v', kind: 'fuel', date: '2026-01-01', createdAt: '', updatedAt: '', ...p }) as VehicleRecord;

describe('estadísticas de vehículo', () => {
  it('calcula el consumo entre depósitos llenos', () => {
    const recs = [
      r({ mileage: 10000, liters: 40, fullTank: true, cost: 6000 }),
      r({ mileage: 10300, liters: 10, fullTank: false, cost: 1500 }),
      r({ mileage: 10600, liters: 32, fullTank: true, cost: 4800 }),
    ];
    const cons = consumptionSeries(recs);
    expect(cons).toHaveLength(1);
    expect(cons[0].l100).toBe(7); // (10 + 32) L / 600 km
  });
  it('calcula coste por km con combustible y mantenimiento', () => {
    const s = vehicleStats([
      r({ mileage: 10000, liters: 40, fullTank: true, cost: 6000 }),
      r({ kind: 'oil', mileage: 11000, cost: 4000 }),
    ]);
    expect(s.totalCost).toBe(10000);
    expect(s.distance).toBe(1000);
    expect(s.costPerKm).toBe(0.1);
  });
});
