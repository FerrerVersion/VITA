import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Input } from './Field';

/**
 * Campo numérico que conserva lo que escribes (coma decimal, campo vacío…) y
 * guarda el número al salir del campo o pulsar Intro. Evita perder pulsaciones
 * cuando el valor viene de la base de datos.
 */
export function NumberInput({ value, onCommit, ...rest }: { value?: number; onCommit: (v: number | undefined) => void } & Omit<ComponentProps<typeof Input>, 'value' | 'onChange'>) {
  const [text, setText] = useState(value === undefined || value === null ? '' : String(value).replace('.', ','));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value === undefined || value === null ? '' : String(value).replace('.', ','));
  }, [value]);
  const commit = () => {
    const t = text.trim().replace(',', '.');
    const n = t === '' ? undefined : Number(t);
    if (n === undefined || Number.isFinite(n)) {
      if (n !== value) onCommit(n);
    } else setText(value === undefined ? '' : String(value).replace('.', ','));
  };
  return (
    <Input
      {...rest}
      inputMode="decimal"
      value={text}
      onFocus={() => (focused.current = true)}
      onChange={(e) => setText(e.target.value.replace(/[^\d.,-]/g, ''))}
      onBlur={() => {
        focused.current = false;
        commit();
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
    />
  );
}
