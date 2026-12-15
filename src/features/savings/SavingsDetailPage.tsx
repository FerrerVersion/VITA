import { useNavigate, useParams, Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDownLeft, ArrowUpRight, CircleCheck, Pencil, PiggyBank, Plane, Target, Trash2, History } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { ProgressRing } from '@/components/ui/Progress';
import { EmptyState } from '@/components/ui/EmptyState';
import { ChartCard, TrendChart } from '@/components/ui/Charts';
import { DetailHero, InfoGrid } from '@/components/shared/DetailHero';
import { ChildSection } from '@/components/shared/ChildSection';
import { RowContent, IconTile } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, setField } from '@/components/shared/actions';
import { savingsDef, movementDef } from './def';
import { estimateCompletion, savedAmount, savingsSeries } from './service';
import { SAVINGS_STATUS, optionColor, optionLabel } from '@/constants/options';
import { formatMoney } from '@/utils/money';
import { formatDate, countdownLabel, daysUntil } from '@/utils/dates';
import type { SavingsMovement } from '@/types/entities';

export default function SavingsDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const s = useLiveQuery(async () => (await db.savings.get(id)) ?? null, [id]);
  const movs = useLiveQuery(() => db.savingsMovements.where('savingsId').equals(id).toArray(), [id]);
  const goal = useLiveQuery(async () => (s?.goalId ? db.goals.get(s.goalId) : undefined), [s?.goalId]);
  const trip = useLiveQuery(async () => (s?.tripId ? db.trips.get(s.tripId) : undefined), [s?.tripId]);

  if (s === undefined) return <Page><div className="h-60" /></Page>;
  if (!s) return <Page><EmptyState icon={PiggyBank} title="Hucha no encontrada" action={<Button onClick={() => nav('/huchas')}>Volver</Button>} /></Page>;

  const list = movs ?? [];
  const saved = savedAmount(list);
  const pct = (saved / (s.target || 1)) * 100;
  const eta = estimateCompletion(list, s.target);
  const color = s.color ?? '#E09BA8';
  const sorted = [...list].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <Page>
      <DetailHero
        back="/huchas"
        photos={s.photoIds}
        color={color}
        title={<>{s.icon} {s.name}</>}
        subtitle={s.description}
        badges={<Badge variant="solid" color={optionColor(SAVINGS_STATUS, s.status)}>{optionLabel(SAVINGS_STATUS, s.status)}</Badge>}
        actions={<><IconButton icon={Pencil} label="Editar" size="sm" onClick={() => openForm(savingsDef, s)} /><IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('savings', [s.id], { onDone: () => nav('/huchas') })} /></>}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="card flex flex-col items-center gap-5 p-5 sm:flex-row">
            <ProgressRing value={pct} size={128} stroke={12} color={color}>
              <span className="text-2xl font-bold">{Math.round(pct)}%</span>
            </ProgressRing>
            <div className="w-full flex-1 space-y-4">
              <InfoGrid
                items={[
                  { label: 'Ahorrado', value: formatMoney(saved) },
                  { label: 'Objetivo', value: formatMoney(s.target) },
                  { label: 'Restante', value: formatMoney(Math.max(0, s.target - saved)) },
                  { label: 'Fecha objetivo', value: s.targetDate ? `${formatDate(s.targetDate)} · ${countdownLabel(daysUntil(s.targetDate)).toLowerCase()}` : undefined },
                  { label: 'Estimación de finalización', value: eta ? formatDate(eta) : saved >= s.target ? '¡Completada!' : list.length < 2 ? 'Faltan datos' : undefined },
                ]}
              />
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" icon={ArrowDownLeft} onClick={() => openForm(movementDef, { savingsId: s.id, type: 'deposit' })}>Aportar</Button>
                <Button variant="secondary" icon={ArrowUpRight} onClick={() => openForm(movementDef, { savingsId: s.id, type: 'withdrawal' }, undefined, 'Nueva retirada')}>Retirar</Button>
                {s.status !== 'completed' && saved >= s.target && <Button variant="soft" icon={CircleCheck} onClick={() => setField('savings', s.id, { status: 'completed' })}>Marcar completada</Button>}
              </div>
            </div>
          </section>
          <ChartCard title="Evolución del ahorro" empty={list.length < 2}>
            <TrendChart area money data={savingsSeries(list)} lines={[{ key: 'saved', name: 'Ahorrado', color }]} />
          </ChartCard>
          <ChildSection<SavingsMovement>
            title="Historial de movimientos"
            icon={History}
            def={movementDef}
            items={sorted}
            emptyText="Registra tu primera aportación."
            renderRow={(m) => (
              <RowContent
                leading={<IconTile icon={m.type === 'deposit' ? ArrowDownLeft : ArrowUpRight} color={m.type === 'deposit' ? '#36A269' : '#D65C5C'} size={36} />}
                title={m.type === 'deposit' ? 'Aportación' : 'Retirada'}
                subtitle={`${formatDate(m.date)}${m.notes ? ` · ${m.notes}` : ''}`}
                trailing={<span className={`font-bold tabular ${m.type === 'deposit' ? 'text-success' : 'text-danger'}`}>{m.type === 'deposit' ? '+' : '−'}{formatMoney(m.amount)}</span>}
              />
            )}
          />
        </div>
        <aside className="space-y-4">
          {goal && (
            <Link to={`/objetivos/${goal.id}`} className="card flex items-center gap-3 p-4 hover:shadow-lift">
              <Target size={20} style={{ color: '#D08A5C' }} />
              <span><span className="block text-xs text-muted">Objetivo relacionado</span><span className="font-semibold">{goal.title}</span></span>
            </Link>
          )}
          {trip && (
            <Link to={`/viajes/${trip.id}`} className="card flex items-center gap-3 p-4 hover:shadow-lift">
              <Plane size={20} className="text-sky" />
              <span><span className="block text-xs text-muted">Viaje relacionado</span><span className="font-semibold">{trip.name}</span></span>
            </Link>
          )}
          <p className="px-1 text-xs text-muted">Las huchas de VITA son registros virtuales para seguir tu ahorro. No mueven dinero real.</p>
        </aside>
      </div>
    </Page>
  );
}
