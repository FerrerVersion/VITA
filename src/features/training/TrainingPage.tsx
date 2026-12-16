import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, format, startOfWeek } from 'date-fns';
import { Dumbbell, Medal, Play, Plus, Timer, TrendingUp } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge, Segmented, Select } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { BarsChart, ChartCard, DonutChart, TrendChart } from '@/components/ui/Charts';
import { toast } from '@/components/ui/Toast';
import { EntityList, IconTile, RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { exerciseDef, workoutTemplateDef } from './def';
import { EXERCISE_TYPES, MUSCLES, addStarterExercises, personalRecords, sessionVolume, startSession } from '@/services/life/training';
import { sessionMinutes } from '@/services/life/habits';
import { MODULE_BY_KEY } from '@/constants/modules';
import { optionLabel } from '@/constants/options';
import { formatDate } from '@/utils/dates';
import type { Exercise, WorkoutSession, WorkoutTemplate } from '@/types/v2';

type Tab = 'sessions' | 'templates' | 'exercises' | 'stats';

export default function TrainingPage() {
  const meta = MODULE_BY_KEY.training;
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'sessions';
  const sessions = useLiveQuery(() => db.workoutSessions.orderBy('date').reverse().toArray(), []);
  const templates = useLiveQuery(() => db.workoutTemplates.toArray(), []);
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray(), []);
  const active = sessions?.find((s) => s.status === 'active');
  const begin = async (t?: WorkoutTemplate) => nav(`/entrenamiento/sesion/${await startSession(t)}`);

  return (
    <Page wide>
      <PageHeader title="Entrenamiento" subtitle="Rutinas, sesiones y progreso" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Play} onClick={() => begin()}>{active ? 'Continuar sesión' : 'Empezar sesión'}</Button>} />
      {active && (
        <button type="button" onClick={() => nav(`/entrenamiento/sesion/${active.id}`)} className="card mb-4 flex w-full items-center gap-3 border-2 p-4 text-left" style={{ borderColor: meta.color }}>
          <IconTile icon={Timer} color={meta.color} size={40} />
          <span className="flex-1"><b>Sesión en curso: {active.name}</b><span className="block text-xs text-muted">Se guarda aunque cierres o recargues VITA</span></span>
          <Badge color={meta.color}>Abrir</Badge>
        </button>
      )}
      <Segmented<Tab> className="mb-4" value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} options={[{ value: 'sessions', label: 'Sesiones' }, { value: 'templates', label: 'Rutinas' }, { value: 'exercises', label: 'Ejercicios' }, { value: 'stats', label: 'Estadísticas' }]} />
      {tab === 'sessions' && (
        <EntityList<WorkoutSession>
          def={{ ...workoutTemplateDef, table: 'workoutSessions', singular: 'sesión', newLabel: 'Empezar sesión', fields: [] }}
          items={sessions?.filter((s) => s.status === 'finished')}
          onOpen={(s) => nav(`/entrenamiento/sesion/${s.id}`)}
          onEdit={(s) => nav(`/entrenamiento/sesion/${s.id}`)}
          search={(s) => [s.name, s.notes]}
          renderRow={(s) => <RowContent leading={<IconTile icon={Dumbbell} color={meta.color} size={40} />} title={s.name} subtitle={`${formatDate(s.date)} · ${sessionMinutes(s)} min · ${s.exercises.length} ejercicios`} trailing={sessionVolume(s) ? <span className="text-sm tabular">{Math.round(sessionVolume(s)).toLocaleString('es-ES')} kg</span> : null} />}
          empty={{ icon: Dumbbell, title: 'Aún no has entrenado', description: 'Empieza una sesión libre o desde una de tus rutinas.', color: meta.color }}
        />
      )}
      {tab === 'templates' && (
        <>
          <div className="mb-3 flex justify-end"><Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(workoutTemplateDef)}>Nueva rutina</Button></div>
          <EntityList<WorkoutTemplate>
            def={workoutTemplateDef}
            items={templates}
            search={(t) => [t.name, t.kind, t.description]}
            extraActions={(t) => [{ label: 'Empezar', icon: Play, onSelect: () => begin(t) }]}
            renderRow={(t) => <RowContent leading={<IconTile icon={Dumbbell} color={t.color ?? meta.color} size={40} />} title={t.name} subtitle={`${t.kind ?? ''} · ${t.exercises.length} ejercicios`} trailing={<Button size="sm" variant="soft" icon={Play} onClick={(e) => { e.stopPropagation(); begin(t); }}>Empezar</Button>} />}
            empty={{ icon: Dumbbell, title: 'Sin rutinas', description: 'Crea rutinas con ejercicios, series, repeticiones, peso objetivo y descanso.', color: meta.color }}
          />
        </>
      )}
      {tab === 'exercises' && (
        <>
          <div className="mb-3 flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={async () => { const n = await addStarterExercises(); toast.success(n ? `${n} ejercicios añadidos` : 'Ya los tenías todos'); }}>Añadir ejercicios básicos</Button>
            <Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(exerciseDef)}>Ejercicio</Button>
          </div>
          <EntityList<Exercise>
            def={exerciseDef}
            items={exercises}
            search={(e) => [e.name, e.equipment, e.description]}
            filters={[{ key: 'muscle', label: 'Grupo', options: MUSCLES, get: (e) => e.muscle }, { key: 'type', label: 'Tipo', options: EXERCISE_TYPES, get: (e) => e.type }]}
            renderRow={(e) => <RowContent title={e.name} subtitle={[optionLabel(MUSCLES, e.muscle), optionLabel(EXERCISE_TYPES, e.type), e.equipment].filter(Boolean).join(' · ')} />}
            empty={{ icon: Dumbbell, title: 'Biblioteca vacía', description: 'Añade tus ejercicios o pulsa «Añadir ejercicios básicos».', color: meta.color }}
          />
        </>
      )}
      {tab === 'stats' && <Stats sessions={(sessions ?? []).filter((s) => s.status === 'finished')} exercises={exercises ?? []} />}
    </Page>
  );
}

function Stats({ sessions, exercises }: { sessions: WorkoutSession[]; exercises: Exercise[] }) {
  const [exId, setExId] = useState('');
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const weeks = Array.from({ length: 12 }, (_, i) => format(startOfWeek(addDays(new Date(), (i - 11) * 7), { weekStartsOn: 1 }), 'yyyy-MM-dd'));
  const perWeek = weeks.map((w, i) => ({ label: formatDate(w).slice(0, 6), sesiones: sessions.filter((s) => s.date >= w && (i === 11 || s.date < weeks[i + 1])).length }));
  const totalMin = sessions.reduce((a, s) => a + sessionMinutes(s), 0);
  const volume = sessions.reduce((a, s) => a + sessionVolume(s), 0);
  const prs = personalRecords(sessions);
  const used = useMemo(() => [...new Set(sessions.flatMap((s) => s.exercises.map((e) => e.exerciseId)))], [sessions]);
  const sel = exId || used[0] || '';
  const evo = [...sessions].reverse().filter((s) => s.exercises.some((e) => e.exerciseId === sel)).map((s) => {
    const sets = s.exercises.find((e) => e.exerciseId === sel)!.sets;
    return { label: formatDate(s.date), peso: Math.max(0, ...sets.map((x) => x.weight ?? 0)), reps: Math.max(0, ...sets.map((x) => x.reps ?? 0)) };
  });
  const muscles = Object.entries(sessions.flatMap((s) => s.exercises).reduce<Record<string, number>>((m, e) => {
    const k = optionLabel(MUSCLES, exMap.get(e.exerciseId)?.muscle ?? '');
    m[k] = (m[k] ?? 0) + e.sets.length;
    return m;
  }, {})).map(([name, value]) => ({ name, value }));
  const cardio = exMap.get(sel)?.type === 'cardio';
  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Entrenamientos" value={sessions.length} icon={Dumbbell} color="#D0834F" />
        <Stat label="Por semana" value={(perWeek.reduce((a, w) => a + w.sesiones, 0) / 12).toLocaleString('es-ES', { maximumFractionDigits: 1 })} hint="media de 12 semanas" />
        <Stat label="Tiempo total" value={`${Math.floor(totalMin / 60)} h ${totalMin % 60} min`} icon={Timer} />
        <Stat label="Volumen total" value={`${Math.round(volume).toLocaleString('es-ES')} kg`} hint="kg × repeticiones (fuerza)" icon={TrendingUp} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Frecuencia semanal"><BarsChart data={perWeek} bars={[{ key: 'sesiones', name: 'Sesiones', color: '#D0834F' }]} height={200} /></ChartCard>
        <ChartCard title="Series por grupo muscular" empty={!muscles.length}><DonutChart data={muscles} /></ChartCard>
      </div>
      <ChartCard title="Evolución por ejercicio" empty={!evo.length} action={used.length ? <Select value={sel} onChange={(e) => setExId(e.target.value)} options={used.map((id) => ({ value: id, label: exMap.get(id)?.name ?? 'Ejercicio' }))} className="h-9 w-auto text-sm" /> : undefined}>
        {cardio ? <p className="text-sm text-muted">Para ejercicios de cardio se registran minutos y distancia; no se mezclan con pesos.</p> : <TrendChart data={evo} lines={[{ key: 'peso', name: 'Peso máx. (kg)', color: '#D0834F' }, { key: 'reps', name: 'Reps máx.', color: '#5F95B5' }]} />}
      </ChartCard>
      <section className="card p-4">
        <h3 className="mb-2 flex items-center gap-2 font-bold"><Medal size={17} /> Récords personales</h3>
        {!prs.size ? <p className="text-sm text-muted">Termina sesiones para ver tus récords.</p> : (
          <ul className="divide-y divide-line text-sm">
            {[...prs.entries()].map(([id, r]) => <li key={id} className="flex justify-between gap-2 py-2"><span className="truncate">{exMap.get(id)?.name ?? 'Ejercicio eliminado'}</span><span className="text-right tabular text-muted">{r.maxWeight ? `${r.maxWeight} kg · ` : ''}{r.maxReps} reps · {formatDate(r.date)}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  );
}
