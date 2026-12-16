import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { Copy, ArrowLeft, ArrowRight, CircleCheck, FolderKanban, Flag, Link2, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, CheckCircle, Segmented, Textarea } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/Progress';
import { toast } from '@/components/ui/Toast';
import { DetailHero, InfoGrid } from '@/components/shared/DetailHero';
import { ChildSection } from '@/components/shared/ChildSection';
import { RowContent } from '@/components/shared/EntityList';
import { LinkedDocuments } from '@/components/shared/LinkedRecords';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, setField } from '@/components/shared/actions';
import { taskDef } from '@/features/tasks/def';
import { expenseDef } from '@/features/finances/def';
import { PROJECT_STATUS, phaseDef, projectDef } from './def';
import { BOARD_COLUMNS, blockedBy, boardOf, projectProgress } from '@/services/life/projects';
import { completeTask, uncompleteTask } from '@/services/recurring';
import { saveProjectTemplate } from '@/services/system/templates';
import { ACTIVITY_VERBS } from '@/features/system/ActivityPage';
import { usePeople } from '@/services/people';
import { optionColor, optionLabel, PRIORITIES } from '@/constants/options';
import { countdownLabel, daysUntil, formatDate, relativeFromNow, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';
import type { Task } from '@/types/entities';
import type { Project, ProjectPhase } from '@/types/v2';

type Tab = 'summary' | 'tasks' | 'board' | 'calendar' | 'timeline' | 'docs' | 'notes' | 'money' | 'activity';
const TABS: { value: Tab; label: string }[] = [
  { value: 'summary', label: 'Resumen' }, { value: 'tasks', label: 'Tareas' }, { value: 'board', label: 'Kanban' }, { value: 'calendar', label: 'Calendario' },
  { value: 'timeline', label: 'Cronograma' }, { value: 'docs', label: 'Documentos' }, { value: 'notes', label: 'Notas' }, { value: 'money', label: 'Economía' }, { value: 'activity', label: 'Actividad' },
];

export default function ProjectDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'summary') as Tab;
  const project = useLiveQuery(async () => (await db.projects.get(id)) ?? null, [id]);
  const tasks = useLiveQuery(() => db.tasks.where('projectId').equals(id).toArray(), [id]) ?? [];
  const phases = useLiveQuery(() => db.projectPhases.where('projectId').equals(id).sortBy('order'), [id]) ?? [];
  if (project === undefined) return <Page><div className="h-60" /></Page>;
  if (!project) return <Page><EmptyState icon={FolderKanban} title="Proyecto no encontrado" action={<Button onClick={() => nav('/proyectos')}>Volver</Button>} /></Page>;
  const p = project;
  const progress = projectProgress(p, tasks, phases);
  const newTask = (extra: Partial<Task> = {}) => openForm(taskDef, { projectId: p.id, priority: 'medium', status: 'pending', ...extra });

  return (
    <Page wide>
      <DetailHero
        back="/proyectos"
        photos={p.photoIds}
        color={p.color}
        icon={<span className="text-2xl">{p.icon}</span>}
        title={p.name}
        subtitle={[p.category, p.deadline && `Fecha límite ${formatDate(p.deadline)}`].filter(Boolean).join(' · ')}
        badges={<Badge variant="solid" color={optionColor(PROJECT_STATUS, p.status)}>{optionLabel(PROJECT_STATUS, p.status)}</Badge>}
        actions={<><IconButton icon={Copy} label="Guardar como plantilla" size="sm" onClick={async () => { await saveProjectTemplate(p.id, p.name); toast.success('Plantilla guardada en Plantillas'); }} /><IconButton icon={Pencil} label="Editar" size="sm" onClick={() => openForm(projectDef, p)} /><IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('projects', [p.id], { onDone: () => nav('/proyectos') })} /></>}
      >
        <div className="mt-3 max-w-md"><ProgressBar value={progress} color="#fff" height={6} /><p className="mt-1 text-xs opacity-80">{progress}% completado</p></div>
      </DetailHero>
      <div className="scrollbar-none -mx-4 mb-4 overflow-x-auto px-4"><Segmented<Tab> value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} layoutId="project-tabs" options={TABS} /></div>
      <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        {tab === 'summary' && <Summary p={p} tasks={tasks} phases={phases} progress={progress} onNewTask={newTask} />}
        {tab === 'tasks' && <TasksTab tasks={tasks} phases={phases} onNew={newTask} />}
        {tab === 'board' && <Board tasks={tasks} onNew={newTask} />}
        {tab === 'calendar' && <CalendarTab tasks={tasks} phases={phases} />}
        {tab === 'timeline' && <Timeline p={p} tasks={tasks} phases={phases} />}
        {tab === 'docs' && <LinkedDocuments type="project" id={p.id} title="Documentos del proyecto" />}
        {tab === 'notes' && <NotesTab p={p} />}
        {tab === 'money' && <MoneyTab p={p} />}
        {tab === 'activity' && <ActivityTab p={p} tasks={tasks} />}
      </motion.div>
    </Page>
  );
}

function TaskLine({ t, all }: { t: Task; all: Task[] }) {
  const blocked = blockedBy(t, all);
  const done = t.status === 'completed';
  return (
    <RowContent
      leading={<span onClick={(e) => e.stopPropagation()}><CheckCircle checked={done} onChange={() => (done ? uncompleteTask(t) : blocked.length ? toast.info(`Antes: ${blocked.map((b) => b.title).join(', ')}`) : completeTask(t))} color={optionColor(PRIORITIES, t.priority)} /></span>}
      title={t.title}
      strike={done}
      subtitle={[t.dueDate && formatDate(t.dueDate), t.checklist?.length && `${t.checklist.filter((c) => c.done).length}/${t.checklist.length} subtareas`].filter(Boolean).join(' · ')}
      meta={<>{blocked.length ? <Badge color="#D65C5C"><Lock size={10} /> Bloqueada</Badge> : null}{t.dependsOn?.length ? <Badge><Link2 size={10} /> {t.dependsOn.length}</Badge> : null}</>}
    />
  );
}

function Summary({ p, tasks, phases, progress, onNewTask }: { p: Project; tasks: Task[]; phases: ProjectPhase[]; progress: number; onNewTask: () => void }) {
  const people = usePeople();
  const spent = useLiveQuery(() => db.transactions.where('projectId').equals(p.id).filter((t) => t.type === 'expense').toArray(), [p.id]) ?? [];
  const goal = useLiveQuery(async () => (p.goalId ? db.goals.get(p.goalId) : undefined), [p.goalId]);
  const savings = useLiveQuery(async () => (p.savingsId ? db.savings.get(p.savingsId) : undefined), [p.savingsId]);
  const home = useLiveQuery(async () => (p.homeId ? db.homes.get(p.homeId) : undefined), [p.homeId]);
  const total = spent.reduce((a, t) => a + t.amount, 0);
  const next = tasks.filter((t) => t.status !== 'completed').sort((a, b) => (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9')).slice(0, 5);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Progreso" value={`${progress}%`} />
          <Stat label="Tareas" value={`${tasks.filter((t) => t.status === 'completed').length}/${tasks.length}`} />
          <Stat label="Fases e hitos" value={`${phases.filter((x) => x.done).length}/${phases.length}`} />
          <Stat label="Gastado" value={formatMoney(total)} hint={p.budget ? `de ${formatMoney(p.budget)}` : undefined} color={p.budget && total > p.budget ? '#D65C5C' : undefined} />
        </section>
        <ChildSection<ProjectPhase>
          title="Fases e hitos" icon={Flag} def={phaseDef} items={phases} newInitial={{ projectId: p.id, order: phases.length, kind: 'phase' }} addLabel="Añadir"
          extraActions={(x) => [{ label: x.done ? 'Reabrir' : 'Completar', icon: CircleCheck, onSelect: () => setField('projectPhases', x.id, { done: x.done ? 0 : 1 }) },
            ...(x.order > 0 ? [{ label: 'Subir', icon: ArrowLeft, onSelect: () => reorder(phases, x, -1) }] : []), ...(x.order < phases.length - 1 ? [{ label: 'Bajar', icon: ArrowRight, onSelect: () => reorder(phases, x, 1) }] : [])]}
          renderRow={(x) => {
            const pt = tasks.filter((t) => t.phaseId === x.id);
            return <RowContent leading={<span onClick={(e) => e.stopPropagation()}><CheckCircle checked={!!x.done} onChange={() => setField('projectPhases', x.id, { done: x.done ? 0 : 1 })} /></span>} strike={!!x.done} title={<>{x.kind === 'milestone' ? '◆ ' : ''}{x.title}</>} subtitle={[x.startDate && formatDate(x.startDate), x.dueDate && `→ ${formatDate(x.dueDate)}`, pt.length && `${pt.filter((t) => t.status === 'completed').length}/${pt.length} tareas`].filter(Boolean).join(' ')} />;
          }}
          emptyText="Divide el proyecto en fases y marca hitos importantes."
        />
        <section className="card p-4">
          <div className="mb-2 flex items-center justify-between"><h3 className="font-bold">Próximas tareas</h3><Button size="sm" variant="soft" icon={Plus} onClick={() => onNewTask()}>Tarea</Button></div>
          {!next.length ? <p className="text-sm text-muted">Nada pendiente.</p> : <div className="space-y-1">{next.map((t) => <button key={t.id} type="button" onClick={() => openForm(taskDef, t)} className="flex w-full items-center gap-2 rounded-xl px-1 py-1 text-left hover:bg-surface-2"><TaskLine t={t} all={tasks} /></button>)}</div>}
        </section>
      </div>
      <section className="card h-fit p-4">
        <InfoGrid items={[
          { label: 'Inicio', value: p.startDate ? formatDate(p.startDate) : '—' },
          { label: 'Fecha límite', value: p.deadline ? `${formatDate(p.deadline)} · ${countdownLabel(daysUntil(p.deadline))}` : '—' },
          { label: 'Prioridad', value: optionLabel(PRIORITIES, p.priority ?? 'medium') },
          { label: 'Presupuesto', value: p.budget ? formatMoney(p.budget) : '—' },
          { label: 'Personas', value: (p.contactIds ?? []).map((c) => people.name(c)).join(', '), hidden: !p.contactIds?.length },
          { label: 'Objetivo', value: goal ? <Link to={`/objetivos/${goal.id}`} className="underline">{goal.title}</Link> : '', hidden: !goal },
          { label: 'Hucha', value: savings ? <Link to={`/huchas/${savings.id}`} className="underline">{savings.name}</Link> : '', hidden: !savings },
          { label: 'Vivienda', value: home ? <Link to={`/viviendas/${home.id}`} className="underline">{home.name}</Link> : '', hidden: !home },
        ]} />
        {p.description && <p className="mt-3 text-sm whitespace-pre-line text-ink-2">{p.description}</p>}
      </section>
    </div>
  );
}

async function reorder(phases: ProjectPhase[], x: ProjectPhase, d: number) {
  const list = [...phases];
  const i = list.findIndex((y) => y.id === x.id);
  const [it] = list.splice(i, 1);
  list.splice(i + d, 0, it);
  await Promise.all(list.map((y, k) => setField('projectPhases', y.id, { order: k })));
}

function TasksTab({ tasks, phases, onNew }: { tasks: Task[]; phases: ProjectPhase[]; onNew: (e?: Partial<Task>) => void }) {
  const groups = [...phases.filter((x) => x.kind === 'phase').map((x) => ({ id: x.id, title: x.title })), { id: '', title: 'Sin fase' }];
  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const list = tasks.filter((t) => (t.phaseId ?? '') === g.id).sort((a, b) => Number(a.status === 'completed') - Number(b.status === 'completed') || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9'));
        if (!list.length && g.id === '' && groups.length > 1) return null;
        return (
          <section key={g.id || 'none'} className="card p-3">
            <div className="mb-2 flex items-center justify-between px-1"><h3 className="font-bold">{g.title}</h3><Button size="sm" variant="ghost" icon={Plus} onClick={() => onNew({ phaseId: g.id || undefined })}>Tarea</Button></div>
            {!list.length ? <p className="px-1 text-sm text-muted">Sin tareas.</p> : list.map((t) => <button key={t.id} type="button" onClick={() => openForm(taskDef, t)} className="flex w-full items-center rounded-xl px-1 py-1 text-left hover:bg-surface-2"><TaskLine t={t} all={tasks} /></button>)}
          </section>
        );
      })}
      <p className="text-xs text-muted">Las tareas son las mismas que en el módulo Tareas: no se duplican.</p>
    </div>
  );
}

/** Kanban: columnas en escritorio; en móvil se elige una columna cada vez (sin desplazamiento horizontal). */
function Board({ tasks, onNew }: { tasks: Task[]; onNew: (e?: Partial<Task>) => void }) {
  const [col, setCol] = useState<Task['board']>('todo');
  const move = async (t: Task, to: NonNullable<Task['board']>) => {
    if (to === 'done') return completeTask({ ...t, board: 'done' });
    if (t.status === 'completed') await uncompleteTask(t);
    await setField('tasks', t.id, { board: to, status: to === 'doing' || to === 'review' ? 'in_progress' : 'pending' });
  };
  const column = (c: (typeof BOARD_COLUMNS)[number], mobile?: boolean) => {
    const list = tasks.filter((t) => boardOf(t) === c.value);
    const i = BOARD_COLUMNS.findIndex((x) => x.value === c.value);
    return (
      <section key={c.value} className={cn('min-w-0 rounded-2xl bg-surface-2/60 p-2', mobile && 'w-full')}>
        <div className="mb-2 flex items-center gap-2 px-1"><span className="size-2 rounded-full" style={{ background: c.color }} /><h3 className="text-sm font-bold">{c.label}</h3><span className="text-xs text-muted">{list.length}</span>
          {c.value !== 'done' && <IconButton icon={Plus} label="Añadir" size="sm" className="ml-auto" onClick={() => onNew({ board: c.value, status: c.value === 'todo' ? 'pending' : 'in_progress' })} />}</div>
        <motion.div layout className="space-y-2">
          {list.map((t) => (
            <motion.div layout key={t.id} className="card p-2.5">
              <button type="button" onClick={() => openForm(taskDef, t)} className="block w-full text-left text-sm font-semibold">{t.title}</button>
              <div className="mt-1.5 flex items-center gap-1">
                {t.dueDate && <span className="text-[11px] text-muted">{formatDate(t.dueDate)}</span>}
                {blockedBy(t, tasks).length > 0 && <Lock size={11} className="text-danger" />}
                <span className="flex-1" />
                {i > 0 && <IconButton icon={ArrowLeft} label={`Mover a ${BOARD_COLUMNS[i - 1].label}`} size="sm" onClick={() => move(t, BOARD_COLUMNS[i - 1].value)} />}
                {i < BOARD_COLUMNS.length - 1 && <IconButton icon={ArrowRight} label={`Mover a ${BOARD_COLUMNS[i + 1].label}`} size="sm" onClick={() => move(t, BOARD_COLUMNS[i + 1].value)} />}
              </div>
            </motion.div>
          ))}
        </motion.div>
      </section>
    );
  };
  return (
    <>
      <div className="md:hidden">
        <Segmented className="mb-3 w-full" value={col ?? 'todo'} onChange={(v) => setCol(v as Task['board'])} options={BOARD_COLUMNS.map((c) => ({ value: c.value, label: `${c.label} ${tasks.filter((t) => boardOf(t) === c.value).length}` }))} />
        {column(BOARD_COLUMNS.find((c) => c.value === col)!, true)}
      </div>
      <div className="hidden gap-3 md:grid md:grid-cols-4">{BOARD_COLUMNS.map((c) => column(c))}</div>
    </>
  );
}

function CalendarTab({ tasks, phases }: { tasks: Task[]; phases: ProjectPhase[] }) {
  const items = [
    ...tasks.filter((t) => t.dueDate).map((t) => ({ date: t.dueDate!, title: t.title, kind: 'Tarea', done: t.status === 'completed', open: () => openForm(taskDef, t) })),
    ...phases.filter((x) => x.dueDate).map((x) => ({ date: x.dueDate!, title: x.title, kind: x.kind === 'milestone' ? 'Hito' : 'Fin de fase', done: !!x.done, open: () => openForm(phaseDef, x) })),
    ...phases.filter((x) => x.startDate).map((x) => ({ date: x.startDate!, title: x.title, kind: 'Inicio de fase', done: !!x.done, open: () => openForm(phaseDef, x) })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const days = [...new Set(items.map((i) => i.date))];
  if (!items.length) return <p className="card p-6 text-center text-sm text-muted">Pon fechas a tareas, fases e hitos para verlas aquí (y en el Calendario general).</p>;
  return (
    <div className="space-y-3">
      {days.map((d) => (
        <section key={d} className="card p-3">
          <h3 className={cn('mb-1 text-sm font-bold', d < todayISO() && 'text-muted')}>{formatDate(d, 'long')} · {countdownLabel(daysUntil(d))}</h3>
          {items.filter((i) => i.date === d).map((i, k) => <button key={k} type="button" onClick={i.open} className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-sm hover:bg-surface-2"><span className={cn(i.done && 'text-muted line-through')}>{i.title}</span><Badge>{i.kind}</Badge></button>)}
        </section>
      ))}
    </div>
  );
}

/** Cronograma: barras proporcionales dentro de la tarjeta (sin ensanchar la página). */
function Timeline({ p, tasks, phases }: { p: Project; tasks: Task[]; phases: ProjectPhase[] }) {
  const rows = [
    ...phases.map((x) => ({ id: x.id, title: x.title, from: x.startDate ?? x.dueDate, to: x.dueDate ?? x.startDate, milestone: x.kind === 'milestone', done: !!x.done })),
    ...tasks.filter((t) => t.dueDate).map((t) => ({ id: t.id, title: t.title, from: t.dueDate, to: t.dueDate, milestone: false, done: t.status === 'completed', task: true })),
  ].filter((r) => r.from && r.to) as { id: string; title: string; from: string; to: string; milestone: boolean; done: boolean; task?: boolean }[];
  if (!rows.length) return <p className="card p-6 text-center text-sm text-muted">Añade fechas a fases, hitos o tareas para ver el cronograma.</p>;
  const min = [p.startDate, ...rows.map((r) => r.from)].filter(Boolean).sort()[0]!;
  const max = [p.deadline, ...rows.map((r) => r.to)].filter(Boolean).sort().at(-1)!;
  const span = Math.max(1, (new Date(max).getTime() - new Date(min).getTime()) / 86_400_000);
  const pos = (d: string) => ((new Date(d).getTime() - new Date(min).getTime()) / 86_400_000 / span) * 100;
  const today = todayISO();
  return (
    <section className="card p-4">
      <div className="mb-2 flex justify-between text-xs text-muted"><span>{formatDate(min)}</span><span>{formatDate(max)}</span></div>
      <div className="relative space-y-1.5">
        {today >= min && today <= max && <span className="absolute inset-y-0 w-px bg-danger/60" style={{ left: `${pos(today)}%` }} title="Hoy" />}
        {rows.sort((a, b) => a.from.localeCompare(b.from)).map((r) => (
          <div key={r.id} className="grid grid-cols-[minmax(0,38%)_1fr] items-center gap-2">
            <span className={cn('truncate text-xs', r.done && 'text-muted line-through', r.task && 'pl-2 text-ink-2')}>{r.milestone ? '◆ ' : ''}{r.title}</span>
            <div className="relative h-4">
              <span className={cn('absolute top-0.5 h-3 rounded-full', r.milestone && 'size-3 rotate-45 rounded-none')} style={{ left: `${pos(r.from)}%`, width: r.milestone ? undefined : `max(6px, ${pos(r.to) - pos(r.from)}%)`, background: r.done ? '#36A269' : p.color, opacity: r.task ? 0.6 : 1 }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function NotesTab({ p }: { p: Project }) {
  const [text, setText] = useState(p.notes ?? '');
  return (
    <section className="card p-4">
      <Textarea rows={12} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text !== (p.notes ?? '') && setField('projects', p.id, { notes: text })} placeholder="Ideas, decisiones, enlaces…" />
      <p className="mt-2 text-xs text-muted">Se guarda al salir del campo.</p>
    </section>
  );
}

function MoneyTab({ p }: { p: Project }) {
  const txs = useLiveQuery(() => db.transactions.where('projectId').equals(p.id).reverse().sortBy('date'), [p.id]) ?? [];
  const budget = useLiveQuery(async () => (p.budgetId ? db.budgets.get(p.budgetId) : undefined), [p.budgetId]);
  const savings = useLiveQuery(async () => (p.savingsId ? db.savings.get(p.savingsId) : undefined), [p.savingsId]);
  const spent = txs.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label="Gastado" value={formatMoney(spent)} />
        <Stat label="Presupuesto" value={p.budget ? formatMoney(p.budget) : '—'} hint={p.budget ? `queda ${formatMoney(p.budget - spent)}` : undefined} />
        <Stat label="Hucha" value={savings ? savings.name : '—'} />
      </section>
      {p.budget ? <ProgressBar value={(spent / p.budget) * 100} color={spent > p.budget ? '#D65C5C' : p.color} showOver /> : null}
      {budget && <p className="text-sm text-muted">Vinculado al presupuesto «{budget.name}» de Economía.</p>}
      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between"><h3 className="font-bold">Movimientos del proyecto</h3><Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(expenseDef, { projectId: p.id, homeId: p.homeId })}>Gasto</Button></div>
        {!txs.length ? <p className="text-sm text-muted">Los gastos con este proyecto asignado aparecen aquí y en Economía.</p> : (
          <ul className="divide-y divide-line text-sm">{txs.map((t) => <li key={t.id}><Link to={`/economia?open=${t.id}`} className="flex justify-between py-2"><span>{t.title} <span className="text-xs text-muted">· {formatDate(t.date)}</span></span><b className="tabular">{formatMoney(t.amount)}</b></Link></li>)}</ul>
        )}
      </section>
    </div>
  );
}

function ActivityTab({ p, tasks }: { p: Project; tasks: Task[] }) {
  const ids = [p.id, ...tasks.map((t) => t.id)];
  const rows = useLiveQuery(() => db.activity.where('recordId').anyOf(ids).reverse().sortBy('createdAt'), [ids.join()]) ?? [];
  if (!rows.length) return <p className="card p-6 text-center text-sm text-muted">Aún no hay actividad registrada.</p>;
  return (
    <ul className="card divide-y divide-line">
      {rows.slice(0, 100).map((a) => <li key={a.id} className="flex justify-between gap-2 px-4 py-2.5 text-sm"><span className="truncate"><b>{ACTIVITY_VERBS[a.action]}</b> · {a.title}</span><span className="shrink-0 text-xs text-muted">{relativeFromNow(a.createdAt)}</span></li>)}
    </ul>
  );
}
