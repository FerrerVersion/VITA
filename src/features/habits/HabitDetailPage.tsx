import { useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Archive, Flame, Pause, Pencil, Play, Repeat, Trash2, Trophy } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { prompt } from '@/components/ui/Prompt';
import { DetailHero, InfoGrid } from '@/components/shared/DetailHero';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, setField } from '@/components/shared/actions';
import { HabitControl, Heatmap } from './components';
import { habitDef } from './def';
import { HABIT_FREQUENCIES, HABIT_TYPES, habitStats, setHabitLog, toggleHabit } from '@/services/life/habits';
import { optionLabel } from '@/constants/options';
import { formatDate } from '@/utils/dates';

export default function HabitDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const habit = useLiveQuery(async () => (await db.habits.get(id)) ?? null, [id]);
  const logs = useLiveQuery(() => db.habitLogs.where('habitId').equals(id).toArray(), [id]) ?? [];
  const goal = useLiveQuery(async () => (habit?.goalId ? db.goals.get(habit.goalId) : undefined), [habit?.goalId]);
  if (habit === undefined) return <Page><div className="h-60" /></Page>;
  if (!habit) return <Page><EmptyState icon={Repeat} title="Hábito no encontrado" action={<Button onClick={() => nav('/habitos')}>Volver</Button>} /></Page>;
  const st = habitStats(habit, logs);
  const measured = (habit.type === 'quantity' || habit.type === 'duration') && !!habit.target;
  const onDay = async (date: string) => {
    if (!measured) return toggleHabit(habit, date);
    const current = logs.find((l) => l.date === date);
    const v = await prompt({ title: `Registro del ${formatDate(date)}`, fields: [{ name: 'value', label: habit.type === 'duration' ? 'Minutos' : `Cantidad${habit.unit ? ` (${habit.unit})` : ''}`, type: 'number', required: true }, { name: 'note', label: 'Nota', type: 'text' }], initial: { value: current?.value ?? 0, note: current?.note } });
    if (v) await setHabitLog(habit, date, { value: v.value as number, note: v.note as string | undefined });
  };
  return (
    <Page>
      <DetailHero
        back="/habitos"
        color={habit.color}
        icon={<span className="text-2xl">{habit.icon}</span>}
        title={habit.name}
        subtitle={[optionLabel(HABIT_TYPES, habit.type), optionLabel(HABIT_FREQUENCIES, habit.frequency), habit.category].filter(Boolean).join(' · ')}
        badges={habit.status !== 'active' ? <Badge variant="solid" color="#7D8A99">{habit.status === 'paused' ? 'En pausa' : 'Archivado'}</Badge> : undefined}
        actions={<><IconButton icon={Pencil} label="Editar" size="sm" onClick={() => openForm(habitDef, habit)} /><IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('habits', [habit.id], { onDone: () => nav('/habitos') })} /></>}
      />
      <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Racha actual" value={`${st.current} ${st.unit}`} icon={Flame} color="#D0834F" />
        <Stat label="Mejor racha" value={`${st.best} ${st.unit}`} icon={Trophy} color="#E5A94D" />
        <Stat label="Cumplimiento" value={`${st.rate}%`} hint="últimos 30 días" color={habit.color} />
        <Stat label="Registros" value={logs.length} />
      </section>
      {habit.status === 'active' && (
        <section className="card mb-4 flex items-center justify-between gap-3 p-4">
          <div><p className="font-bold">Hoy</p><p className="text-xs text-muted">{st.dueToday || st.doneToday ? 'Te toca hoy' : 'Hoy no toca'}</p></div>
          <HabitControl habit={habit} logs={logs} size={52} />
        </section>
      )}
      <section className="card mb-4 p-4">
        <h3 className="mb-3 font-bold">Mapa de actividad</h3>
        <Heatmap habit={habit} logs={logs} weeks={26} onDay={habit.status === 'active' ? onDay : undefined} />
        <p className="mt-2 text-xs text-muted">Toca un día para corregir su registro. Los días que no tocan aparecen más claros y no rompen la racha.</p>
      </section>
      <section className="card p-4">
        <InfoGrid items={[
          { label: 'Inicio', value: formatDate(habit.startDate) },
          { label: 'Objetivo', value: `${habit.target} ${habit.type === 'duration' ? 'min' : (habit.unit ?? '')}`, hidden: !habit.target },
          { label: 'Horario', value: habit.time ?? '', hidden: !habit.time },
          { label: 'Objetivo relacionado', value: goal?.title ?? '', hidden: !goal },
          { label: 'Se completa con', value: habit.healthLink ?? '', hidden: !habit.healthLink },
        ]} />
        {habit.description && <p className="mt-3 text-sm text-ink-2">{habit.description}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {habit.status === 'active' ? <Button size="sm" variant="secondary" icon={Pause} onClick={() => setField('habits', habit.id, { status: 'paused' })}>Pausar</Button> : <Button size="sm" variant="secondary" icon={Play} onClick={() => setField('habits', habit.id, { status: 'active' })}>Reanudar</Button>}
          {habit.status !== 'archived' && <Button size="sm" variant="ghost" icon={Archive} onClick={() => setField('habits', habit.id, { status: 'archived' })}>Archivar</Button>}
        </div>
      </section>
    </Page>
  );
}
