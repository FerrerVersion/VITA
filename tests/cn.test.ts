import { describe, expect, it } from 'vitest';
import { cn } from '@/utils/cn';

describe('cn', () => {
  it('resuelve conflictos de Tailwind a favor de la última clase', () => {
    expect(cn('h-12 px-5', 'w-12 px-0')).toBe('h-12 w-12 px-0');
  });
  it('mantiene juntas clases de color y tamaño de texto propias del tema', () => {
    expect(cn('text-ink text-sm', false, undefined)).toBe('text-ink text-sm');
  });
});
