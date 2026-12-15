import { describe, expect, it } from 'vitest';
import { toCents, centsToInput, splitEqual, splitPercent, sumCents } from '@/utils/money';

describe('money', () => {
  it('convierte entradas en euros a céntimos sin errores de coma flotante', () => {
    expect(toCents('12,34')).toBe(1234);
    expect(toCents('0.1')).toBe(10);
    expect(toCents(19.99)).toBe(1999);
    expect(toCents('1.234,56')).toBe(123456);
    expect(toCents('')).toBe(0);
  });
  it('vuelve a formato de entrada', () => {
    expect(centsToInput(1234)).toMatch(/12[,.]34/);
  });
  it('reparte a partes iguales sin perder céntimos', () => {
    const parts = splitEqual(1000, 3);
    expect(parts).toHaveLength(3);
    expect(sumCents(parts)).toBe(1000);
    expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
  });
  it('reparte por porcentajes y cuadra el total', () => {
    const parts = splitPercent(999, [50, 25, 25]);
    expect(sumCents(parts)).toBe(999);
  });
});

import { guessCategory } from '@/features/shopping/service';
describe('categorías de la compra', () => {
  it('sugiere la categoría por palabras clave', () => {
    expect(guessCategory('Naranjas')).toBe('Frutas y verduras');
    expect(guessCategory('leche desnatada')).toBe('Lácteos');
    expect(guessCategory('Papel higiénico')).toBe('Higiene');
    expect(guessCategory('Pañales')).toBe('Higiene');
    expect(guessCategory('Tornillos')).toBeUndefined();
  });
});
