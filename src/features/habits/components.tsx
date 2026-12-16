import { addDays, format, parseISO, startOfWeek } from 'date-fns';
import { motion } from 'motion/react';
import { Check, Flame, Minus, Plus } from 'lucide-react';
import { addHabitAmount, habitStats, isDue, logDone, toggleHabit } from '@/services/life/habits';
import { ProgressRing } from '@/components/ui/Progress';
import { fmt, todayISO } from '@/utils/dates';
import { cn } from '@/utils/cn';
import type { Habit, HabitLog } from '@/types/v2';

/** Control principal: marcar, sumar cantidad o minutos. */
export function HabitControl({ habit, logs, date = todayISO(), size = 44 }: { habit: Habit; logs: HabitLog[]; date?: string; size?: number }) {
  const log = logs.find((l) => l.date === date);
  const done = logDone(habit, log);
  if ((habit.type === 'quantity' || habit.type === 'duration') && habit.target) {
    const step = habit.type === 'duration' ? 5 : habit.unit === 'ml' ? 250 : 1;
    const value = log?.value ?? 0;
    return (
      <div className="flex items-center gap-1.5">
        <button type="button" aria-label="Restar" onClick={() => addHabitAmount(habit, -step, date)} className="flex size-8 items-center justify-center rounded-full bg-surface-2 text-muted hover:text-ink disabled:opacity-40" disabled={!value}><Minus size={15} /></button>
        <ProgressRing value={Math.min(100, (value / habit.target) * 100)} size={size} stroke={5} color={habit.color}>
          <span className="text-[10px] font-bold tabular">{done ? <Check size={16} style={{ color: habit.color }} /> : value}</span>
        </ProgressRing>
        <button type="button" aria-label="Sumar" onClick={() => addHabitAmount(habit, step, date)} className="flex size-8 items-center justify-center rounded-full text-white" style={{ background: habit.color }}><Plus size={15} /></button>
      </div>
    );
  }
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.85 }}
      aria-pressed={done}
      aria-label={done ? 'Marcar como no hecho' : 'Marcar como hecho'}
      onClick={() => toggleHabit(habit, date)}
      className="flex items-center justify-center rounded-full border-2 transition-colors"
      style={{ width: size, height: size, borderColor: habit.color, background: done ? habit.color : 'transparent', color: done ? 'white' : habit.color }}
    >
      <motion.span initial={false} animate={{ scale: done ? 1 : 0.6, opacity: done ? 1 : 0.35 }}>
        <Check size={size * 0.45} strokeWidth={3} />
      </motion.span>
    </motion.button>
  );
}

export function StreakBadge({ habit, logs }: { habit: Habit; logs: HabitLog[] }) {
  const st = habitStats(habit, logs);
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: st.current ? '#D0834F' : 'var(--muted)' }}>
      <Flame size={13} /> {st.current} {st.unit}
    </span>
  );
}

/** Mapa de actividad (heatmap) de las últimas N semanas. */
export function Heatmap({ habit, logs, weeks = 26, onDay }: { habit: Habit; logs: HabitLog[]; weeks?: number; onDay?: (date: string) => void }) {
  const today = todayISO();
  const start = startOfWeek(addDays(parseISO(today), -(weeks - 1) * 7), { weekStartsOn: 1 });
  const map = new Map(logs.map((l) => [l.date, l]));
  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => format(addDays(start, w * 7 + d), 'yyyy-MM-dd')));
  return (
    <div className="overflow-x-auto">
      <div className="flex w-max gap-[3px]">
        {cols.map((col, i) => (
          <div key={i} className="flex flex-col gap-[3px]">
            {col.map((d) => {
              const l = map.get(d);
              const ok = logDone(habit, l);
              const partial = !ok && !!l?.value;
              const due = isDue(habit, d);
              return (
                <button
                  key={d}
                  type="button"
                  disabled={d > today || !onDay}
                  onClick={() => onDay?.(d)}
                  title={`${fmt(d, "d 'de' MMM")}${ok ? ' · hecho' : partial ? ` · ${l?.value}` : ''}`}
                  className={cn('size-3 rounded-[3px] sm:size-3.5', d > today && 'opacity-0')}
                  style={{ background: ok ? habit.color : partial ? `color-mix(in oklab, ${habit.color} 40%, var(--surface-2))` : due ? 'var(--surface-3)' : 'var(--surface-2)' }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
