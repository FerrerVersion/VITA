import { describe, expect, it } from 'vitest';
import { nextOccurrence, occurrencesBetween } from '@/services/recurrence';

describe('recurrence', () => {
  it('genera ocurrencias semanales en un rango', () => {
    expect(occurrencesBetween('2026-01-05', { freq: 'weekly' }, '2026-01-01', '2026-01-31')).toEqual(['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26']);
  });
  it('mantiene el día 31 en reglas mensuales cuando el mes lo permite', () => {
    const list = occurrencesBetween('2026-01-31', { freq: 'monthly' }, '2026-01-01', '2026-05-31');
    expect(list[0]).toBe('2026-01-31');
    expect(list).toContain('2026-03-31');
    expect(list).toContain('2026-05-31');
  });
  it('respeta la fecha límite y las excepciones', () => {
    const list = occurrencesBetween('2026-03-01', { freq: 'daily', until: '2026-03-05' }, '2026-03-01', '2026-03-31', ['2026-03-03']);
    expect(list).toEqual(['2026-03-01', '2026-03-02', '2026-03-04', '2026-03-05']);
  });
  it('calcula la siguiente ocurrencia por días de la semana', () => {
    // 2026-03-02 es lunes; días: lunes (1) y jueves (4)
    expect(nextOccurrence('2026-03-02', { freq: 'weekdays', weekdays: [1, 4] }, '2026-03-02')).toBe('2026-03-05');
  });
  it('devuelve null cuando la serie ha terminado', () => {
    expect(nextOccurrence('2026-01-01', { freq: 'yearly', until: '2026-06-01' }, '2026-01-01')).toBeNull();
  });
});
