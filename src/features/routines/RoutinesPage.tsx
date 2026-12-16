import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Copy, ListChecks, Play, Plus } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { EntityList, RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { routineDef } from './def';
import { isRoutineDay, startRoutine } from '@/services/life/routines';
import { MODULE_BY_KEY } from '@/constants/modules';
import { WEEKDAY_SHORT } from '@/services/recurrence';
import { todayISO } from '@/utils/dates';
import { uuid } from '@/utils/id';
import type { Routine } from '@/types/v2';

export default function RoutinesPage() {
  const meta = MODULE_BY_KEY.routines;
  const nav = useNavigate();
  const routines = useLiveQuery(() => db.routines.toArray(), []);
  const runs = useLiveQuery(() => db.routineRuns.where('date').equals(todayISO()).toArray(), []) ?? [];
  const start = async (r: Routine) => {
    await startRoutine(r);
    nav(`/rutinas/${r.id}?run=1`);
  };
  return (
    <Page wide>
      <PageHeader title="Rutinas" subtitle="Secuencias de pasos que repites" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(routineDef)}>Nueva rutina</Button>} />
      <EntityList<Routine>
        def={routineDef}
        items={routines}
        viewKey="routines"
        onOpen={(r) => nav(`/rutinas/${r.id}`)}
        search={(r) => [r.name, r.description, ...r.steps.map((s) => s.title)]}
        filters={[{ key: 'kind', label: 'Tipo', options: [{ value: 'routine', label: 'Rutinas' }, { value: 'template', label: 'Plantillas' }, { value: 'archived', label: 'Archivadas' }], get: (r) => (r.archived ? 'archived' : r.isTemplate ? 'template' : 'routine') }]}
        sorts={[{ key: 'time', label: 'Hora', fn: (a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') }, { key: 'name', label: 'Nombre', fn: (a, b) => a.name.localeCompare(b.name) }]}
        extraActions={(r) => [
          ...(!r.isTemplate ? [{ label: 'Iniciar', icon: Play, onSelect: () => start(r) }] : [{ label: 'Crear rutina desde la plantilla', icon: Copy, onSelect: () => openForm(routineDef, { ...r, id: undefined, isTemplate: 0, name: r.name, steps: r.steps.map((s) => ({ ...s, id: uuid() })) }) }]),
        ]}
        renderRow={(r) => {
          const done = runs.find((x) => x.routineId === r.id && x.status === 'completed');
          const running = runs.find((x) => x.routineId === r.id && (x.status === 'running' || x.status === 'paused'));
          return (
            <RowContent
              leading={<span className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-xl" style={{ background: `color-mix(in oklab, ${r.color} 18%, transparent)` }}>{r.icon}</span>}
              title={r.name}
              subtitle={`${r.steps.length} pasos${r.estimatedMinutes ? ` · ${r.estimatedMinutes} min` : ''}${r.time ? ` · ${r.time}` : ''}${r.weekdays?.length ? ` · ${[...r.weekdays].sort().map((d) => WEEKDAY_SHORT[d]).join(' ')}` : ''}`}
              meta={<>{r.isTemplate ? <Badge>Plantilla</Badge> : null}{done ? <Badge color="#36A269">Hecha hoy</Badge> : running ? <Badge color="#E5A94D">En curso</Badge> : isRoutineDay(r) ? <Badge color={r.color}>Hoy</Badge> : null}</>}
              trailing={!r.isTemplate && !r.archived ? <Button size="sm" variant="soft" icon={Play} onClick={(e) => { e.stopPropagation(); start(r); }}>{running ? 'Seguir' : 'Iniciar'}</Button> : null}
            />
          );
        }}
        empty={{ icon: ListChecks, title: 'Sin rutinas', description: 'Crea tu rutina de mañana, de noche o de estudio con pasos, temporizadores y hábitos vinculados.', color: meta.color }}
      />
    </Page>
  );
}
