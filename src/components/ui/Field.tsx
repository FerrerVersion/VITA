import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export function Field({ label, hint, error, children, className, htmlFor, optional }: { label?: string; hint?: string; error?: string; children: ReactNode; className?: string; htmlFor?: string; optional?: boolean }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-[13px] font-semibold text-ink-2">
          {label}
          {optional && <span className="ml-1 font-normal text-muted">(opcional)</span>}
        </label>
      )}
      {children}
      {error ? <p className="text-xs font-medium text-danger">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

const control =
  'w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted transition-[border,box-shadow] outline-none focus:border-accent focus:shadow-[0_0_0_4px_var(--accent-soft)] disabled:opacity-60 aria-[invalid=true]:border-danger';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean; leading?: ReactNode; trailing?: ReactNode }>(
  function Input({ className, invalid, leading, trailing, ...rest }, ref) {
    if (leading || trailing)
      return (
        <div className="relative">
          {leading && <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted">{leading}</span>}
          <input ref={ref} aria-invalid={invalid} className={cn(control, 'h-11', leading && 'pl-10', trailing && 'pr-12', className)} {...rest} />
          {trailing && <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{trailing}</span>}
        </div>
      );
    return <input ref={ref} aria-invalid={invalid} className={cn(control, 'h-11', className)} {...rest} />;
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(function Textarea(
  { className, invalid, rows = 3, ...rest },
  ref,
) {
  return <textarea ref={ref} rows={rows} aria-invalid={invalid} className={cn(control, 'resize-y py-2.5 leading-relaxed', className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean; options?: { value: string; label: string }[]; placeholder?: string }>(
  function Select({ className, invalid, options, placeholder, children, ...rest }, ref) {
    return (
      <div className="relative">
        <select ref={ref} aria-invalid={invalid} className={cn(control, 'h-11 cursor-pointer appearance-none pr-10', className)} {...rest}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
          {children}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-muted" />
      </div>
    );
  },
);

export function Switch({ checked, onChange, label, description, disabled, ariaLabel }: { checked: boolean; onChange: (v: boolean) => void; label?: string; description?: string; disabled?: boolean; ariaLabel?: string }) {
  const id = useId();
  return (
    <label htmlFor={id} className={cn('flex cursor-pointer items-center justify-between gap-4 py-1', disabled && 'opacity-50')}>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="block text-[15px] font-medium text-ink">{label}</span>}
          {description && <span className="block text-xs text-muted">{description}</span>}
        </span>
      )}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors', checked ? 'bg-accent' : 'bg-surface-3')}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 700, damping: 35 }}
          className={cn('absolute top-0.5 size-6 rounded-full bg-white shadow-md', checked ? 'right-0.5' : 'left-0.5')}
        />
      </button>
    </label>
  );
}

/** Casilla redonda animada (completar tareas, productos comprados…). */
export function CheckCircle({ checked, onChange, color, size = 24, label }: { checked: boolean; onChange: (v: boolean) => void; color?: string; size?: number; label?: string }) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label ?? (checked ? 'Marcar como pendiente' : 'Marcar como completado')}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      whileTap={{ scale: 0.8 }}
      className="relative flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size }}
    >
      <motion.span
        className="absolute inset-0 rounded-full border-2"
        animate={{ borderColor: checked ? (color ?? 'var(--success)') : 'var(--border-strong)', backgroundColor: checked ? (color ?? 'var(--success)') : 'rgba(0,0,0,0)' }}
        transition={{ duration: 0.2 }}
      />
      <motion.span initial={false} animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }} transition={{ type: 'spring', stiffness: 700, damping: 25 }} className="relative text-white">
        <Check size={size * 0.6} strokeWidth={3.2} />
      </motion.span>
      {checked && (
        <motion.span
          key="ring"
          className="absolute inset-0 rounded-full"
          style={{ boxShadow: `0 0 0 2px ${color ?? 'var(--success)'}` }}
          initial={{ scale: 1, opacity: 0.7 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
        />
      )}
    </motion.button>
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-[15px]">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn('flex size-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors', checked ? 'border-accent bg-accent text-white' : 'border-line-strong')}
      >
        {checked && <Check size={13} strokeWidth={3.4} />}
      </button>
      {label}
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, size = 'md', className, layoutId }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; size?: 'sm' | 'md'; className?: string; layoutId?: string }) {
  const lid = useId();
  return (
    <div role="tablist" className={cn('scroll-x scrollbar-none inline-flex max-w-full rounded-xl bg-surface-2 p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('relative flex-1 shrink-0 rounded-lg font-semibold whitespace-nowrap transition-colors', size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-[13px]', value === o.value ? 'text-ink' : 'text-muted hover:text-ink-2')}
        >
          {value === o.value && <motion.span layoutId={layoutId ?? lid} className="absolute inset-0 rounded-lg bg-surface shadow-soft" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <span className="relative flex items-center justify-center gap-1.5">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children, color, className }: { active?: boolean; onClick?: () => void; children: ReactNode; color?: string; className?: string }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold whitespace-nowrap transition-colors',
        active ? 'border-transparent bg-ink text-bg' : 'border-line bg-surface text-ink-2 hover:border-line-strong',
        className,
      )}
    >
      {color && <span className="size-2 rounded-full" style={{ background: color }} />}
      {children}
    </motion.button>
  );
}

export function Badge({ children, color, className, variant = 'soft' }: { children: ReactNode; color?: string; className?: string; variant?: 'soft' | 'solid' | 'outline' }) {
  const c = color ?? 'var(--accent)';
  const style =
    variant === 'solid'
      ? { background: c, color: 'white' }
      : variant === 'outline'
        ? { borderColor: c, color: c }
        : { background: `color-mix(in oklab, ${c} 15%, transparent)`, color: `color-mix(in oklab, ${c} 75%, var(--text))` };
  return (
    <span className={cn('inline-flex h-[22px] items-center gap-1 rounded-full px-2 text-[11.5px] font-semibold whitespace-nowrap', variant === 'outline' && 'border', className)} style={style}>
      {children}
    </span>
  );
}
