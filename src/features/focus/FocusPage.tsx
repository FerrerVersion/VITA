import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Pause, Play, RotateCcw, SkipForward, X } from 'lucide-react';
import { db } from '@/database/db';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { ProgressRing } from '@/components/ui/Progress';
import { toast } from '@/components/ui/Toast';
import { completeTask } from '@/services/recurring';
import { logEvent } from '@/services/system/activityLog';
import { useMyDay } from '@/features/myday/MyDayPage';
import { mmss } from '@/features/routines/RoutineDetailPage';
import { todayISO } from '@/utils/dates';

const KEY = 'vita-focus';
type Phase = 'focus' | 'break';
interface FocusState { taskId?: string; phase: Phase; focusMin: number; breakMin: number; endsAt?: number; leftSec: number; running: boolean }
const initial: FocusState = { phase: 'focus', focusMin: 25, breakMin: 5, leftSec: 25 * 60, running: false };

/** El temporizador se guarda en la sesión del navegador: no se pierde al cambiar de pantalla. */
function load(): FocusState {
  try {
    return { ...initial, ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}') };
  } catch {
    return initial;
  }
}

export default function FocusPage() {
  const nav = useNavigate();
  const [st, setSt] = useState<FocusState>(load);
  const [now, setNow] = useState(Date.now());
  const tasks = useLiveQuery(() => db.tasks.filter((t) => t.status !== 'completed' && t.status !== 'archived').toArray(), []) ?? [];
  const day = useMyDay(todayISO());
  const sessionsToday = useLiveQuery(() => db.activity.where('module').equals('focus').filter((a) => a.createdAt.startsWith(todayISO())).toArray(), []) ?? [];
  const task = tasks.find((t) => t.id === st.taskId);
  const left = st.running && st.endsAt ? Math.max(0, Math.ceil((st.endsAt - now) / 1000)) : st.leftSec;
  const total = (st.phase === 'focus' ? st.focusMin : st.breakMin) * 60;
  useEffect(() => sessionStorage.setItem(KEY, JSON.stringify(st)), [st]);
  useEffect(() => {
    if (!st.running) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [st.running]);
  useEffect(() => {
    if (!st.running || left > 0) return;
    navigator.vibrate?.([200, 100, 200]);
    if (st.phase === 'focus') {
      logEvent({ module: 'focus', action: 'completed', title: task ? `Concentración: ${task.title}` : 'Sesión de concentración', minutes: st.focusMin, link: '/concentracion' });
      toast.success('¡Bloque completado! Toca descansar.');
      setSt((s) => ({ ...s, phase: 'break', running: false, leftSec: s.breakMin * 60, endsAt: undefined }));
    } else {
      toast.info('Descanso terminado');
      setSt((s) => ({ ...s, phase: 'focus', running: false, leftSec: s.focusMin * 60, endsAt: undefined }));
    }
  }, [left, st.running, st.phase, st.focusMin, task]);
  const toggle = () => setSt((s) => (s.running ? { ...s, running: false, leftSec: left, endsAt: undefined } : { ...s, running: true, endsAt: Date.now() + left * 1000 }));
  const reset = () => setSt((s) => ({ ...s, running: false, endsAt: undefined, leftSec: (s.phase === 'focus' ? s.focusMin : s.breakMin) * 60 }));
  const next = day?.items.find((i) => !i.done && i.time && i.time > new Date().toTimeString().slice(0, 5));
  const focusMinutes = sessionsToday.reduce((a, x) => a + (x.minutes ?? 0), 0);

  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-between overflow-y-auto bg-bg px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="flex w-full max-w-md items-center justify-between">
        <span className="text-sm font-semibold text-muted">{st.phase === 'focus' ? 'Concentración' : 'Descanso'} · {sessionsToday.length} bloques hoy ({focusMinutes} min)</span>
        <Button variant="ghost" icon={X} onClick={() => nav(-1)}>Salir</Button>
      </div>
      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <Select aria-label="Tarea actual" value={st.taskId ?? ''} onChange={(e) => setSt({ ...st, taskId: e.target.value || undefined })} placeholder="Sin tarea concreta" options={tasks.map((t) => ({ value: t.id, label: t.title }))} />
        <AnimatePresence mode="wait">
          <motion.div key={st.phase} initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.92, opacity: 0 }}>
            <ProgressRing value={((total - left) / total) * 100} size={240} stroke={10} color={st.phase === 'focus' ? 'var(--accent)' : '#5F95B5'}>
              <span className="flex flex-col items-center"><span className="text-5xl font-bold tabular">{mmss(left)}</span><span className="text-sm text-muted">{task?.title ?? (st.phase === 'focus' ? 'Enfócate' : 'Respira')}</span></span>
            </ProgressRing>
          </motion.div>
        </AnimatePresence>
        <div className="flex items-center gap-3">
          <Button variant="secondary" icon={RotateCcw} onClick={reset} aria-label="Reiniciar" />
          <Button variant="primary" size="lg" icon={st.running ? Pause : Play} onClick={toggle}>{st.running ? 'Pausar' : 'Empezar'}</Button>
          <Button variant="secondary" icon={SkipForward} aria-label="Saltar fase" onClick={() => setSt((s) => ({ ...s, phase: s.phase === 'focus' ? 'break' : 'focus', running: false, endsAt: undefined, leftSec: (s.phase === 'focus' ? s.breakMin : s.focusMin) * 60 }))} />
        </div>
        <div className="flex gap-2">
          {[[25, 5], [50, 10], [15, 3]].map(([f, b]) => <Button key={f} size="sm" variant={st.focusMin === f ? 'soft' : 'ghost'} onClick={() => setSt({ ...st, focusMin: f, breakMin: b, running: false, endsAt: undefined, phase: 'focus', leftSec: f * 60 })}>{f}/{b}</Button>)}
        </div>
        {task && <Button variant="ghost" icon={Check} onClick={async () => { await completeTask(task); setSt({ ...st, taskId: undefined }); toast.success('Tarea completada'); }}>Marcar la tarea como hecha</Button>}
      </div>
      <div className="w-full max-w-md rounded-2xl bg-surface-2/60 p-3 text-sm">
        <span className="text-muted">Siguiente:</span> {next ? <b>{next.time} · {next.title}</b> : 'nada más con hora hoy'}
      </div>
    </div>
  );
}
