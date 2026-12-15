import { useNavigate, useParams, Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { CircleCheck, Flag, Pencil, PiggyBank, Plane, Plus, Target, Trash2, RotateCcw } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, CheckCircle } from '@/components/ui/Field';
import { ProgressBar, ProgressRing } from '@/components/ui/Progress';
import { EmptyState } from '@/components/ui/EmptyState';
import { DetailHero, InfoGrid } from '@/components/shared/DetailHero';
import { ChildSection } from '@/components/shared/ChildSection';
import { ChecklistEditor, ContactChips } from '@/components/shared/Pickers';
import { LinkedDocuments } from '@/components/shared/LinkedRecords';
import { RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, setField } from '@/components/shared/actions';
import { goalDef, milestoneDef } from './def';
import { goalProgress } from './service';
import { savingsDef } from '@/features/savings/def';
import { savedAmount } from '@/features/savings/service';
import { GOAL_STATUS, PRIORITIES, optionColor, optionLabel } from '@/constants/options';
import { countdownLabel, daysUntil, formatDate, relativeFromNow } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { updateRecord } from '@/database/repositories/base';
import { toast } from '@/components/ui/Toast';
import type { GoalMilestone } from '@/types/entities';

export default function GoalDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const goal = useLiveQuery(async () => (await db.goals.get(id)) ?? null, [id]);
  const milestones = useLiveQuery(() => db.goalMilestones.where('goalId').equals(id).sortBy('date'), [id]);
  const savings = useLiveQuery(() => db.savings.where('goalId').equals(id).toArray(), [id]) ?? [];
  const movements = useLiveQuery(() => db.savingsMovements.toArray(), []) ?? [];
  const trip = useLiveQuery(async () => (goal?.tripId ? db.trips.get(goal.tripId) : undefined), [goal?.tripId]);
  const wishes = useLiveQuery(() => db.wishes.where('goalId').equals(id).toArray(), [id]) ?? [];

  if (goal === undefined) return <Page><div className="h-60" /></Page>;
  if (!goal) return <Page><EmptyState icon={Target} title="Objetivo no encontrado" action={<Button onClick={() => nav('/objetivos')}>Volver</Button>} /></Page>;

  const pct = goalProgress(goal, milestones);
  const completed = goal.status === 'completed';

  return (
    <Page>
      <DetailHero
        back="/objetivos"
        photos={goal.photoIds}
        color="#D08A5C"
        title={goal.title}
        subtitle={goal.category}
        badges={<><Badge variant="solid" color={optionColor(GOAL_STATUS, goal.status)}>{optionLabel(GOAL_STATUS, goal.status)}</Badge>{goal.priority && <Badge variant="solid" color={optionColor(PRIORITIES, goal.priority)}>Prioridad {optionLabel(PRIORITIES, goal.priority).toLowerCase()}</Badge>}</>}
        actions={<><IconButton icon={Pencil} label="Editar" onClick={() => openForm(goalDef, goal)} size="sm" /><IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('goals', [goal.id], { onDone: () => nav('/objetivos') })} /></>}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="card flex flex-col items-center gap-5 p-5 sm:flex-row">
            <ProgressRing value={pct} size={120} stroke={11} color={completed ? 'var(--success)' : '#D08A5C'}>
              <span className="text-2xl font-bold">{pct}%</span>
            </ProgressRing>
            <div className="w-full flex-1 space-y-3">
              <InfoGrid
                items={[
                  { label: 'Fecha objetivo', value: goal.deadline ? `${formatDate(goal.deadline)} (${countdownLabel(daysUntil(goal.deadline)).toLowerCase()})` : 'Sin fecha' },
                  { label: 'Creado', value: relativeFromNow(goal.createdAt) },
                  { label: 'Completado', value: goal.completedAt ? formatDate(goal.completedAt.slice(0, 10)) : undefined },
                ]}
              />
              {!goal.autoProgress && !completed && (
                <div>
                  <label className="text-xs font-semibold text-muted" htmlFor="progress">Actualizar progreso</label>
                  <input id="progress" type="range" min={0} max={100} step={5} value={goal.progress} onChange={(e) => updateRecord('goals', goal.id, { progress: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
                </div>
              )}
              {goal.autoProgress && <p className="text-xs text-muted">Progreso calculado con hitos y subobjetivos completados.</p>}
              <div className="flex flex-wrap gap-2">
                {completed ? (
                  <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => setField('goals', goal.id, { status: 'active', completedAt: undefined })}>Reabrir</Button>
                ) : (
                  <Button size="sm" variant="primary" icon={CircleCheck} onClick={async () => { await setField('goals', goal.id, { status: 'completed', completedAt: new Date().toISOString() }); toast.success('¡Objetivo cumplido! 🎉'); }}>Marcar como completado</Button>
                )}
              </div>
            </div>
          </section>

          <ChildSection<GoalMilestone>
            title="Hitos"
            icon={Flag}
            def={milestoneDef}
            items={milestones}
            newInitial={{ goalId: goal.id, done: 0 }}
            addLabel="Hito"
            emptyText="Divide el objetivo en hitos con fecha."
            renderRow={(m) => (
              <>
                <CheckCircle checked={!!m.done} onChange={(v) => updateRecord('goalMilestones', m.id, { done: v ? 1 : 0 })} />
                <RowContent title={m.title} strike={!!m.done} subtitle={m.date ? formatDate(m.date) : undefined} />
              </>
            )}
          />

          <section className="card p-4">
            <h3 className="mb-3 font-bold">Subobjetivos</h3>
            <ChecklistEditor value={goal.checklist} onChange={(checklist) => updateRecord('goals', goal.id, { checklist })} placeholder="Añadir subobjetivo o subtarea" />
          </section>

          {(goal.description || goal.notes) && (
            <section className="card space-y-2 p-4">
              {goal.description && <p className="whitespace-pre-wrap">{goal.description}</p>}
              {goal.notes && <p className="rounded-xl bg-surface-2 p-3 text-sm whitespace-pre-wrap">{goal.notes}</p>}
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <section className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-bold"><PiggyBank size={17} className="text-muted" /> Huchas</h3>
              <Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(savingsDef, { name: goal.title, goalId: goal.id, tripId: goal.tripId })}>Hucha</Button>
            </div>
            {savings.length === 0 ? (
              <p className="text-sm text-muted">Relaciona una hucha para seguir el ahorro de este objetivo.</p>
            ) : (
              <ul className="space-y-3">
                {savings.map((s) => {
                  const saved = savedAmount(movements, s.id);
                  return (
                    <li key={s.id}>
                      <Link to={`/huchas/${s.id}`} className="block rounded-xl p-1 hover:bg-surface-2">
                        <div className="mb-1 flex justify-between text-sm">
                          <span className="font-semibold">{s.icon} {s.name}</span>
                          <span className="font-bold tabular">{formatMoney(saved)} / {formatMoney(s.target)}</span>
                        </div>
                        <ProgressBar value={(saved / (s.target || 1)) * 100} color={s.color ?? '#E09BA8'} height={6} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          {trip && (
            <Link to={`/viajes/${trip.id}`} className="card flex items-center gap-3 p-4 hover:shadow-lift">
              <Plane size={20} className="text-sky" />
              <span><span className="block text-xs text-muted">Viaje relacionado</span><span className="font-semibold">{trip.name}</span></span>
            </Link>
          )}
          {wishes.length > 0 && (
            <section className="card p-4">
              <h3 className="mb-2 font-bold">Deseos vinculados</h3>
              {wishes.map((w) => <Link key={w.id} to={`/deseos?open=${w.id}`} className="block rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2">{w.title}</Link>)}
            </section>
          )}
          {!!goal.contactIds?.length && (
            <section className="card p-4">
              <h3 className="mb-2 font-bold">Personas</h3>
              <ContactChips ids={goal.contactIds} size={32} />
            </section>
          )}
          <LinkedDocuments type="goal" id={goal.id} />
        </aside>
      </div>
    </Page>
  );
}
