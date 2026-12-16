import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ListChecks, Pause, Pencil, Play, SkipForward, Square, Timer, Trash2 } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/Progress';
import { toast } from '@/components/ui/Toast';
import { DetailHero } from '@/components/shared/DetailHero';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, duplicate } from '@/components/shared/actions';
import { routineDef } from './def';
import { STEP_KINDS, finishRoutine, markStep, runDuration, startRoutine } from '@/services/life/routines';
import { updateRecord } from '@/database/repositories/base';
import { optionLabel } from '@/constants/options';
import { formatDate } from '@/utils/dates';
import { cn } from '@/utils/cn';
import type { Routine, RoutineRun } from '@/types/v2';

export function useCountdown(seconds: number | undefined, running: boolean, key: string) {
  const [left, setLeft] = useState(seconds ?? 0);
  useEffect(() => setLeft(seconds ?? 0), [seconds, key]);
  useEffect(() => {
    if (!running || !seconds) return;
    const id = window.setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(id);
  }, [running, seconds, key]);
  return [left, setLeft] as const;
}

export const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export default function RoutineDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const routine = useLiveQuery(async () => (await db.routines.get(id)) ?? null, [id]);
  const runs = useLiveQuery(() => db.routineRuns.where('routineId').equals(id).reverse().sortBy('startedAt'), [id]) ?? [];
  const run = runs.find((r) => r.status === 'running' || r.status === 'paused');
  const runMode = params.get('run') === '1' && !!run;
  if (routine === undefined) return <Page><div className="h-60" /></Page>;
  if (!routine) return <Page><EmptyState icon={ListChecks} title="Rutina no encontrada" action={<Button onClick={() => nav('/rutinas')}>Volver</Button>} /></Page>;
  if (runMode && run) return <RunMode routine={routine} run={run} onExit={() => setParams({})} />;
  const done = runs.filter((r) => r.status === 'completed');
  return (
    <Page>
      <DetailHero
        back="/rutinas"
        color={routine.color}
        icon={<span className="text-2xl">{routine.icon}</span>}
        title={routine.name}
        subtitle={`${routine.steps.length} pasos${routine.estimatedMinutes ? ` · ${routine.estimatedMinutes} min` : ''}${routine.time ? ` · ${routine.time}` : ''}`}
        actions={<><IconButton icon={Pencil} label="Editar" size="sm" onClick={() => openForm(routineDef, routine)} /><IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('routines', [routine.id], { onDone: () => nav('/rutinas') })} /></>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {!routine.isTemplate && <Button variant="primary" icon={Play} onClick={async () => { await startRoutine(routine); setParams({ run: '1' }); }}>{run ? 'Continuar' : 'Iniciar rutina'}</Button>}
        <Button variant="secondary" onClick={() => duplicate('routines', routine.id)}>Duplicar</Button>
        <Button variant="ghost" onClick={() => openForm(routineDef, { ...routine, id: undefined, isTemplate: 1, name: `${routine.name} (plantilla)` })}>Guardar como plantilla</Button>
      </div>
      <section className="card mb-4 p-4">
        <h3 className="mb-2 font-bold">Pasos</h3>
        <ol className="space-y-1.5">
          {routine.steps.map((s, i) => (
            <li key={s.id} className="flex items-center gap-3 text-sm">
              <span className="flex size-6 items-center justify-center rounded-full bg-surface-2 text-xs font-bold">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{s.title}</span>
              <span className="text-xs text-muted">{optionLabel(STEP_KINDS, s.kind)}{s.minutes ? ` · ${s.minutes} min` : ''}</span>
            </li>
          ))}
        </ol>
        {!routine.steps.length && <p className="text-sm text-muted">Añade pasos desde Editar.</p>}
      </section>
      <section className="card p-4">
        <h3 className="mb-2 font-bold">Historial ({done.length} completadas)</h3>
        {!runs.length ? <p className="text-sm text-muted">Aún no la has hecho.</p> : (
          <ul className="divide-y divide-line text-sm">
            {runs.slice(0, 30).map((r) => (
              <li key={r.id} className="flex justify-between py-2">
                <span>{formatDate(r.date)}</span>
                <span className="text-muted">{r.status === 'completed' ? `Completada · ${runDuration(r)} min · ${Object.values(r.steps).filter((x) => x === 'done').length}/${routine.steps.length} pasos` : r.status === 'abandoned' ? 'Abandonada' : 'En curso'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Page>
  );
}

function RunMode({ routine, run, onExit }: { routine: Routine; run: RoutineRun; onExit: () => void }) {
  const idx = Math.min(run.current, routine.steps.length - 1);
  const step = routine.steps[idx];
  const finished = run.current >= routine.steps.length;
  const paused = run.status === 'paused';
  const [left, setLeft] = useCountdown(step?.kind === 'timer' && step.minutes ? step.minutes * 60 : undefined, !paused && !finished, step?.id ?? 'x');
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const progress = Math.round((Object.keys(run.steps).length / Math.max(1, routine.steps.length)) * 100);
  useEffect(() => {
    if (step?.kind === 'timer' && step.minutes && left === 0) {
      navigator.vibrate?.(300);
      toast.info('Tiempo cumplido');
    }
  }, [left, step]);
  const end = async (status: 'completed' | 'abandoned') => {
    await finishRoutine(run, routine, status);
    if (status === 'completed') toast.success('¡Rutina completada! 🎉');
    onExit();
  };
  return (
    <Page>
      <div className="mx-auto flex min-h-[70dvh] max-w-lg flex-col">
        <div className="mb-4 flex items-center gap-3">
          <span className="text-2xl">{routine.icon}</span>
          <div className="min-w-0 flex-1"><p className="truncate font-bold">{routine.name}</p><ProgressBar value={progress} color={routine.color} height={6} /></div>
          <Button size="sm" variant="ghost" onClick={onExit}>Salir</Button>
        </div>
        <AnimatePresence mode="wait">
          {finished ? (
            <motion.div key="end" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="card flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
              <span className="text-5xl">🎉</span>
              <p className="text-xl font-bold">Todos los pasos revisados</p>
              <p className="text-sm text-muted">{Object.values(run.steps).filter((x) => x === 'done').length} hechos · {Object.values(run.steps).filter((x) => x === 'skipped').length} saltados</p>
              <Button variant="primary" icon={Check} onClick={() => end('completed')}>Finalizar rutina</Button>
            </motion.div>
          ) : (
            <motion.div key={step.id} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.22 }} className="card flex flex-1 flex-col items-center justify-center gap-5 p-6 text-center">
              <p className="text-xs font-bold tracking-wider text-muted uppercase">Paso {idx + 1} de {routine.steps.length} · {optionLabel(STEP_KINDS, step.kind)}</p>
              <h2 className="text-2xl font-bold">{step.title}</h2>
              {step.kind === 'timer' && step.minutes ? (
                <div className="flex flex-col items-center gap-2">
                  <span className={cn('text-6xl font-bold tabular', left === 0 && 'text-success')}>{mmss(left)}</span>
                  <Button size="sm" variant="ghost" icon={Timer} onClick={() => setLeft(step.minutes! * 60)}>Reiniciar</Button>
                </div>
              ) : step.minutes ? <p className="text-sm text-muted">Unos {step.minutes} minutos</p> : null}
              {step.kind === 'checklist' && (
                <ul className="w-full space-y-2 text-left">
                  {(step.checklist ?? []).map((c) => <li key={c.id}><Checkbox checked={!!checks[c.id]} onChange={(v) => setChecks({ ...checks, [c.id]: v })} label={c.text} /></li>)}
                </ul>
              )}
              {step.kind === 'habit' && <p className="text-sm text-muted">Al marcarlo se registra también en el hábito (una sola vez al día).</p>}
              {step.kind === 'task' && <p className="text-sm text-muted">Al marcarlo se completa la tarea.</p>}
            </motion.div>
          )}
        </AnimatePresence>
        {!finished && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Button variant="secondary" icon={SkipForward} onClick={() => markStep(run, routine, step.id, 'skipped')}>Saltar</Button>
            <Button variant="secondary" icon={paused ? Play : Pause} onClick={() => updateRecord('routineRuns', run.id, { status: paused ? 'running' : 'paused' })}>{paused ? 'Reanudar' : 'Pausar'}</Button>
            <Button variant="primary" icon={Check} disabled={paused} onClick={() => markStep(run, routine, step.id, 'done')}>Hecho</Button>
          </div>
        )}
        {!finished && <Button variant="ghost" icon={Square} className="mt-2" onClick={() => end(Object.keys(run.steps).length ? 'completed' : 'abandoned')}>Terminar ahora</Button>}
      </div>
    </Page>
  );
}
