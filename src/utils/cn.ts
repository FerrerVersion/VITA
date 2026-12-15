import { twMerge } from 'tailwind-merge';

/** Une clases condicionales y resuelve conflictos de Tailwind (la última gana: `px-5` + `px-0` → `px-0`). */
export function cn(...classes: unknown[]): string {
  return twMerge(classes.filter((c) => typeof c === 'string' && c).join(' '));
}
