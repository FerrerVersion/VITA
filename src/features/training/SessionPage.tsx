import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, ArrowUp, Check, Dumbbell, Flag, History, Plus, Save, Timer, Trash2, X } from 'lucide-react';
import { db } from '@/database/db';
import { updateRecord } from '@/database/repositories/base';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { NumberInput } from '@/components/ui/NumberInput';

let queue: Promise<unknown> = Promise.resolve();
import { EmptyState } from '@/components/ui/EmptyState';
import { confirm } from '@/components/ui/Confirm';
import { prompt } from '@/components/ui/Prompt';
import { toast } from '@/components/ui/Toast';
import { deleteWithUndo } from '@/components/shared/actions';
import { finishSession, previousFor, saveSessionAsTemplate, sessionVolume } from '@/services/life/training';
import { sessionMinutes } from '@/services/life/habits';
import { mmss } from '@/features/routines/RoutineDetailPage';
import { formatDate } from '@/utils/dates';
import { uuid } from '@/utils/id';
import { cn } from '@/utils/cn';
import type { SessionExercise } from '@/types/v2';

export default function SessionPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const session = useLiveQuery(async () => (await db.workoutSessions.get(id)) ?? null, [id]);
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray(), []) ?? [];
  const all = useLiveQuery(() => db.workoutSessions.toArray(), []) ?? [];
  const [rest, setRest] = useState<{ until: number; total: number } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [adding, setAdding] = useState('');
  useEffect(() => {
    if (!rest) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [rest]);
  const restLeft = rest ? Math.max(0, Math.ceil((rest.until - now) / 1000)) : 0;
  useEffect(() => {
    if (rest && restLeft === 0) {
      navigator.vibrate?.([200, 100, 200]);
      toast.info('¡Descanso terminado!');
      setRest(null);
    }
  }, [rest, restLeft]);

  if (session === undefined) return <Page><div className="h-60" /></Page>;
  if (!session) return <Page><EmptyState icon={Dumbbell} title="Sesión no encontrada" action={<Button onClick={() => nav('/entrenamiento')}>Volver</Button>} /></Page>;
  const s = session;
  const live = s.status === 'active';
  const exName = (eid: string) => exercises.find((e) => e.id === eid)?.name ?? 'Ejercicio';
  const isCardio = (eid: string) => exercises.find((e) => e.id === eid)?.type === 'cardio';
  // Cada cambio lee la versión guardada y se encola: no se pierden pulsaciones aunque se edite rápido.
  const mutate = (fn: (list: SessionExercise[]) => SessionExercise[]) => {
    queue = queue.then(async () => {
      const cur = await db.workoutSessions.get(s.id);
      if (cur) await updateRecord('workoutSessions', s.id, { exercises: fn(cur.exercises) });
    });
    return queue;
  };
  const updSet = (ei: number, si: number, patch: Record<string, unknown>) => mutate((list) => list.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.map((x, j) => (j === si ? { ...x, ...patch } : x)) })));
  const move = (i: number, d: number) =>
    mutate((list) => {
      const n = [...list];
      const [x] = n.splice(i, 1);
      n.splice(i + d, 0, x);
      return n;
    });
  const doneSets = s.exercises.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0);
  const totalSets = s.exercises.reduce((a, e) => a + e.sets.length, 0);

  const finish = async () => {
    const v = await prompt({ title: 'Finalizar sesión', description: 'Las series sin marcar no se guardan.', fields: [{ name: 'rpe', label: 'Esfuerzo percibido (1-10)', type: 'number' }, { name: 'notes', label: 'Notas', type: 'textarea' }], initial: { rpe: s.rpe, notes: s.notes }, submitLabel: 'Finalizar' });
    if (!v) return;
    await finishSession(s, { rpe: v.rpe as number | undefined, notes: v.notes as string | undefined });
    toast.success('¡Entrenamiento guardado! 💪');
  };

  return (
    <Page>
      <PageHeader back="/entrenamiento" title={s.name} subtitle={live ? `En curso · ${doneSets}/${totalSets} series` : `${formatDate(s.date)} · ${sessionMinutes(s)} min · ${Math.round(sessionVolume(s)).toLocaleString('es-ES')} kg de volumen${s.rpe ? ` · esfuerzo ${s.rpe}/10` : ''}`}
        actions={<>
          {!live && <Button variant="secondary" icon={Save} onClick={async () => { await saveSessionAsTemplate(s); toast.success('Guardada como rutina'); }}>Guardar como rutina</Button>}
          {live ? <Button variant="primary" icon={Flag} onClick={finish}>Finalizar</Button> : null}
          <IconButton icon={Trash2} label="Eliminar sesión" onClick={async () => { if (live && !(await confirm({ title: '¿Descartar la sesión en curso?', danger: true, confirmLabel: 'Descartar' }))) return; deleteWithUndo('workoutSessions', [s.id], { skipConfirm: live, onDone: () => nav('/entrenamiento') }); }} />
        </>} />
      <AnimatePresence>
        {rest && (
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+152px)] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink p-3 text-bg shadow-lift lg:bottom-6">
            <Timer size={20} />
            <span className="flex-1 font-semibold">Descanso</span>
            <span className="text-2xl font-bold tabular">{mmss(restLeft)}</span>
            <button type="button" className="rounded-lg px-2 py-1 text-sm hover:bg-white/10" onClick={() => setRest({ until: rest.until + 15_000, total: rest.total + 15 })}>+15 s</button>
            <button type="button" aria-label="Saltar descanso" className="rounded-lg p-1.5 hover:bg-white/10" onClick={() => setRest(null)}><X size={16} /></button>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="space-y-3">
        {s.exercises.map((e, ei) => {
          const prev = previousFor(e.exerciseId, all, s.id);
          const cardio = isCardio(e.exerciseId);
          return (
            <section key={e.id} className="card p-3">
              <div className="mb-2 flex items-center gap-2">
                <h3 className="min-w-0 flex-1 truncate font-bold">{exName(e.exerciseId)}</h3>
                <IconButton icon={ArrowUp} label="Subir" size="sm" disabled={!ei} onClick={() => move(ei, -1)} />
                <IconButton icon={ArrowDown} label="Bajar" size="sm" disabled={ei === s.exercises.length - 1} onClick={() => move(ei, 1)} />
                <IconButton icon={Trash2} label="Quitar ejercicio" size="sm" onClick={() => mutate((list) => list.filter((_, i) => i !== ei))} />
              </div>
              {prev && <p className="mb-2 flex items-center gap-1 text-xs text-muted"><History size={12} /> La vez anterior ({formatDate(prev.date)}): {prev.sets.map((x) => (cardio ? `${x.minutes ?? '–'} min${x.distanceKm ? ` / ${x.distanceKm} km` : ''}` : `${x.reps ?? '–'}×${x.weight ?? 0} kg`)).join(' · ')}</p>}
              <div className="space-y-1.5">
                <div className="grid grid-cols-[24px_1fr_1fr_56px_40px] gap-1.5 px-1 text-[11px] font-semibold text-muted">
                  <span>#</span><span>{cardio ? 'Min' : 'Reps'}</span><span>{cardio ? 'Km' : 'Kg'}</span><span>RPE</span><span />
                </div>
                {e.sets.map((x, si) => (
                  <div key={x.id} className={cn('grid grid-cols-[24px_1fr_1fr_56px_40px] items-center gap-1.5 rounded-xl px-1 py-0.5', x.done && 'bg-accent-soft')}>
                    <span className="text-center text-xs font-bold text-muted">{si + 1}</span>
                    {cardio ? (
                      <>
                        <NumberInput aria-label="Minutos" value={x.minutes} onCommit={(v) => updSet(ei, si, { minutes: v })} className="h-9" />
                        <NumberInput aria-label="Kilómetros" value={x.distanceKm} onCommit={(v) => updSet(ei, si, { distanceKm: v })} className="h-9" />
                      </>
                    ) : (
                      <>
                        <NumberInput aria-label="Repeticiones" value={x.reps} onCommit={(v) => updSet(ei, si, { reps: v })} className="h-9" />
                        <NumberInput aria-label="Peso" value={x.weight} onCommit={(v) => updSet(ei, si, { weight: v })} className="h-9" />
                      </>
                    )}
                    <NumberInput aria-label="Esfuerzo" value={x.rpe} onCommit={(v) => updSet(ei, si, { rpe: v })} className="h-9" />
                    <motion.button type="button" whileTap={{ scale: 0.85 }} aria-label={x.done ? 'Desmarcar serie' : 'Serie hecha'} onClick={() => {
                      updSet(ei, si, { done: !x.done });
                      if (!x.done && live && e.restSec) setRest({ until: Date.now() + e.restSec * 1000, total: e.restSec });
                    }} className={cn('flex size-9 items-center justify-center rounded-xl border-2', x.done ? 'border-accent bg-accent text-white' : 'border-line text-muted')}><Check size={16} /></motion.button>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Button size="sm" variant="ghost" icon={Plus} onClick={() => mutate((list) => list.map((y, i) => (i !== ei ? y : { ...y, sets: [...y.sets, { ...(y.sets.at(-1) ?? {}), id: uuid(), done: false }] })))}>Serie</Button>
                <span className="ml-auto text-xs text-muted">Descanso</span>
                <NumberInput aria-label="Descanso en segundos" value={e.restSec} onCommit={(v) => mutate((list) => list.map((y, i) => (i === ei ? { ...y, restSec: v } : y)))} className="h-8 w-16 text-sm" />
                <span className="text-xs text-muted">s</span>
              </div>
            </section>
          );
        })}
        <section className="card flex flex-wrap items-center gap-2 p-3">
          <Select value={adding} onChange={(e) => setAdding(e.target.value)} placeholder="Añadir ejercicio…" options={exercises.map((e) => ({ value: e.id, label: e.name }))} className="min-w-0 flex-1" />
          <Button variant="soft" icon={Plus} disabled={!adding} onClick={() => { const exId = adding; mutate((list) => [...list, { id: uuid(), exerciseId: exId, restSec: 90, sets: [{ id: uuid(), done: false }] }]); setAdding(''); }}>Añadir</Button>
          {!exercises.length && <p className="w-full text-xs text-muted">Tu biblioteca está vacía: añade ejercicios en Entrenamiento → Ejercicios.</p>}
        </section>
      </div>
    </Page>
  );
}
