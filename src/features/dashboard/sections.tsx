import type { ComponentType, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { addDays, endOfMonth, format, startOfMonth, startOfWeek } from 'date-fns';
import { Plus, TrendingDown, TrendingUp } from 'lucide-react';
import { db } from '@/database/db';
import { staggerItem } from '@/components/layout/Page';
import { SectionTitle } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { BlobImage } from '@/components/ui/Media';
import { ProgressBar } from '@/components/ui/Progress';
import { Button } from '@/components/ui/Button';
import { openForm } from '@/components/shared/formStore';
import { ItemShell } from '@/components/shared/EntityList';
import { deleteWithUndo } from '@/components/shared/actions';
import { taskDef } from '@/features/tasks/def';
import { TaskRowContent } from '@/features/tasks/TaskRow';
import { eventDef } from '@/features/calendar/def';
import { planDef } from '@/features/plans/def';
import { importantDateDef } from '@/features/important-dates/def';
import { goalDef } from '@/features/goals/def';
import { expenseDef } from '@/features/finances/def';
import { shoppingItemDef } from '@/features/shopping/def';
import { noteDef } from '@/features/notes/def';
import { memoryDef } from '@/features/memories/def';
import { wishDef } from '@/features/wishlist/def';
import { budgetDef } from '@/features/budgets/def';
import { savingsDef } from '@/features/savings/def';
import { mealDef } from '@/features/meals/def';
import { inventoryDef } from '@/features/inventory/def';
import { maintenanceDef } from '@/features/maintenance/def';
import { documentDef } from '@/features/documents/def';
import { goalProgress } from '@/features/goals/service';
import { savedAmount } from '@/features/savings/service';
import { expiryState, isLow } from '@/features/inventory/InventoryPage';
import { tripDates } from '@/features/travel/TripsPage';
import { petAge } from '@/features/pets/PetsPage';
import { vehicleName } from '@/features/vehicles/VehiclesPage';
import { getCalendarItems, upcomingAnnual } from '@/services/calendar';
import { budgetSpent, inRange, myAmount, signedAmount, summarize } from '@/services/finance';
import { incomeDef } from '@/features/finances/def';
import { personalScope, useFinanceData } from '@/features/finances/data';
import { AccountCard, AnimatedMoney } from '@/features/finances/components';
import { MiniMovements } from '@/features/finances/MiniMovements';
import { AccountIcon } from '@/components/shared/AccountPicker';
import { contributionsByPerson, totalBalance } from '@/services/accounts';
import { usePeople } from '@/services/people';
import { useUiLayout } from '@/services/uiLayout';
import { usePrefs } from '@/hooks/usePrefs';
import { HOME_SECTION_BY_KEY } from '@/constants/homeSections';
import { MODULES } from '@/constants/modules';
import { MEAL_SLOTS, PRIORITY_RANK } from '@/constants/options';
import { countdownLabel, daysUntil, fmt, formatDate, formatTime, relativeFromNow, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';

// ——— Piezas comunes ———

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.section variants={staggerItem} className={cn('card min-w-0 p-4 sm:p-5', className)}>
      {children}
    </motion.section>
  );
}

/** Cabecera de sección con el icono y el color de su módulo. */
export function Title({ k, title, count, action, to }: { k: string; title?: string; count?: number; action?: ReactNode; to?: string }) {
  const s = HOME_SECTION_BY_KEY[k];
  return (
    <SectionTitle
      title={<><s.icon size={17} className="shrink-0" style={{ color: s.color }} /> <span className="truncate">{title ?? s.label}</span></>}
      count={count}
      action={action}
      to={action ? undefined : (to ?? s.path)}
    />
  );
}

export function Empty({ k, title, description, action }: { k: string; title: string; description?: string; action?: ReactNode }) {
  const s = HOME_SECTION_BY_KEY[k];
  return <EmptyState compact icon={s.icon} color={s.color} title={title} description={description} action={action} />;
}

export function RowLink({ to, children, aside }: { to: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <li>
      <Link to={to} className="flex min-w-0 items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
        <span className="min-w-0 flex-1">{children}</span>
        {aside}
      </Link>
    </li>
  );
}

export function Primary({ children }: { children: ReactNode }) {
  return <span className="block truncate text-sm font-semibold">{children}</span>;
}
export function Secondary({ children }: { children: ReactNode }) {
  return <span className="block truncate text-xs text-muted">{children}</span>;
}

export function Chip({ children, tone }: { children: ReactNode; tone?: 'danger' | 'warning' | 'accent' }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap',
        tone === 'danger' ? 'bg-[color-mix(in_oklab,var(--danger)_15%,transparent)] text-danger' : tone === 'warning' ? 'bg-[color-mix(in_oklab,var(--warning)_18%,transparent)] text-[color-mix(in_oklab,var(--warning)_70%,var(--text))]' : tone === 'accent' ? 'bg-accent-soft text-accent-ink' : 'bg-surface-2 text-ink-2',
      )}
    >
      {children}
    </span>
  );
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button size="sm" variant="soft" icon={Plus} onClick={onClick}>{label}</Button>;
}

export const Loading = () => <div className="h-16 animate-pulse rounded-xl bg-surface-2" />;

// ——— Secciones ———

function TasksSection() {
  const today = todayISO();
  const tasks = useLiveQuery(async () => {
    const list = await db.tasks.filter((t) => t.status !== 'archived' && (t.dueDate === today || (!!t.dueDate && t.dueDate < today && t.status !== 'completed') || (t.status === 'completed' && t.completedAt?.slice(0, 10) === today && !!t.dueDate && t.dueDate <= today))).toArray();
    return list.sort((a, b) => Number(a.status === 'completed') - Number(b.status === 'completed') || PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
  }, [today]);
  const contacts = useLiveQuery(() => db.contacts.toArray(), []) ?? [];
  const done = tasks?.filter((t) => t.status === 'completed').length ?? 0;
  return (
    <Panel>
      <Title k="tasks" title="Tareas de hoy" count={tasks?.filter((t) => t.status !== 'completed').length} action={<AddButton label="Tarea" onClick={() => openForm(taskDef, { dueDate: today })} />} />
      {tasks && tasks.length > 0 && <ProgressBar value={(done / tasks.length) * 100} color="var(--success)" height={6} className="mb-3" />}
      {!tasks ? <Loading /> : tasks.length === 0 ? (
        <Empty k="tasks" title="Día despejado" description="Añade lo que quieras hacer hoy." />
      ) : (
        <div className="flex flex-col gap-1.5">
          {tasks.slice(0, 8).map((t) => (
            <ItemShell key={t.id} variant="row" onOpen={() => openForm(taskDef, t)} actions={[{ label: 'Editar', onSelect: () => openForm(taskDef, t) }, { label: 'Eliminar', danger: true, onSelect: () => deleteWithUndo('tasks', [t.id]) }]}>
              <TaskRowContent task={t} contact={contacts.find((c) => c.id === t.assigneeId)} />
            </ItemShell>
          ))}
          {tasks.length > 8 && <Link to="/tareas" className="pt-1 text-center text-sm font-semibold text-accent-ink">Ver las {tasks.length} tareas</Link>}
        </div>
      )}
    </Panel>
  );
}

function CalendarSection() {
  const today = todayISO();
  const upcoming = useLiveQuery(() => getCalendarItems(today, format(addDays(new Date(), 14), 'yyyy-MM-dd')), [today]);
  const events = upcoming?.filter((i) => i.type !== 'task').slice(0, 5);
  return (
    <Panel>
      <Title k="calendar" title="Próximos días" />
      {!events ? <Loading /> : events.length === 0 ? (
        <Empty k="calendar" title="Agenda libre" description="Nada en los próximos 14 días." action={<AddButton label="Evento" onClick={() => openForm(eventDef, { startDate: today })} />} />
      ) : (
        <ul className="space-y-1">
          {events.map((e) => (
            <li key={e.key}>
              <Link to={e.link} className="flex min-w-0 items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
                <span className="flex w-11 shrink-0 flex-col items-center rounded-xl py-1" style={{ background: `color-mix(in oklab, ${e.color} 14%, transparent)` }}>
                  <span className="text-[10px] font-bold uppercase" style={{ color: e.color }}>{fmt(e.date, 'MMM')}</span>
                  <span className="text-lg leading-none font-bold">{fmt(e.date, 'd')}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <Primary>{e.title}</Primary>
                  <Secondary>
                    {formatDate(e.date, 'relative')}
                    {e.time ? ` · ${formatTime(e.time)}` : ''}
                    {e.subtitle ? ` · ${e.subtitle}` : e.location ? ` · ${e.location}` : ''}
                  </Secondary>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ShoppingSection() {
  const nav = useNavigate();
  const shopping = useLiveQuery(async () => {
    const items = await db.shoppingItems.where('bought').equals(0).toArray();
    const lists = await db.shoppingLists.where('status').equals('active').toArray();
    const ids = new Set(lists.map((l) => l.id));
    return { items: items.filter((i) => ids.has(i.listId)), lists };
  }, []);
  return (
    <Panel>
      <Title k="shopping" title="Por comprar" count={shopping?.items.length} />
      {!shopping ? <Loading /> : shopping.items.length === 0 ? (
        <Empty k="shopping" title="Nada pendiente" description="Tu lista de la compra está al día." action={<AddButton label="Producto" onClick={() => openForm(shoppingItemDef)} />} />
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {shopping.items.slice(0, 12).map((i) => (
              <span key={i.id} className="max-w-full truncate rounded-full bg-surface-2 px-3 py-1 text-[13px] font-medium">
                {i.name}
                {i.quantity && i.quantity !== 1 ? <span className="text-muted"> ×{i.quantity}</span> : null}
              </span>
            ))}
            {shopping.items.length > 12 && <span className="px-2 py-1 text-[13px] text-muted">+{shopping.items.length - 12}</span>}
          </div>
          {shopping.lists.length > 0 && (
            <Button size="sm" variant="secondary" className="mt-4 w-full" onClick={() => nav(shopping.lists.length === 1 ? `/compra/${shopping.lists[0].id}` : '/compra')}>Ir a la compra</Button>
          )}
        </>
      )}
    </Panel>
  );
}

function NotesSection() {
  const notes = useLiveQuery(async () => {
    const list = await db.notes.filter((n) => !n.archived).toArray();
    return list.sort((a, b) => b.pinned - a.pinned || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  }, []);
  return (
    <Panel>
      <Title k="notes" />
      {!notes ? <Loading /> : notes.length === 0 ? (
        <Empty k="notes" title="Sin notas" description="Apunta ideas, listas o recordatorios." action={<AddButton label="Nota" onClick={() => openForm(noteDef)} />} />
      ) : (
        <ul className="space-y-1">
          {notes.map((n) => (
            <RowLink key={n.id} to={`/notas?open=${n.id}`} aside={n.pinned ? <Chip tone="accent">Fijada</Chip> : undefined}>
              <Primary>{n.title || 'Sin título'}</Primary>
              <Secondary>{n.content?.replace(/\s+/g, ' ').slice(0, 90) || relativeFromNow(n.updatedAt)}</Secondary>
            </RowLink>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ImportantDatesSection() {
  const today = todayISO();
  const dates = useLiveQuery(async () => {
    const [d, c] = await Promise.all([db.importantDates.toArray(), db.contacts.filter((x) => !!x.birthday).toArray()]);
    const all = [
      ...d.filter((x) => x.yearly || x.date >= today).map((x) => ({ id: x.id, title: x.title, ...(x.yearly ? upcomingAnnual(x.date) : { iso: x.date, years: 0 }), link: `/fechas?open=${x.id}` })),
      ...c.map((x) => ({ id: x.id, title: `Cumpleaños de ${x.name}`, ...upcomingAnnual(x.birthday!), link: `/personas?open=${x.id}` })),
    ];
    return all.sort((a, b) => a.iso.localeCompare(b.iso)).slice(0, 4);
  }, [today]);
  return (
    <Panel>
      <Title k="importantDates" title="Fechas cercanas" />
      {!dates ? <Loading /> : dates.length === 0 ? (
        <Empty k="importantDates" title="Sin fechas guardadas" description="Cumpleaños, aniversarios y momentos especiales." action={<AddButton label="Fecha" onClick={() => openForm(importantDateDef)} />} />
      ) : (
        <ul className="space-y-1">
          {dates.map((d) => {
            const days = daysUntil(d.iso);
            return (
              <RowLink key={d.id} to={d.link} aside={<Chip tone={days !== null && days <= 7 ? 'accent' : undefined}>{countdownLabel(days)}</Chip>}>
                <Primary>{d.title}</Primary>
                <Secondary>{formatDate(d.iso)}{d.years > 0 ? ` · ${d.years} años` : ''}</Secondary>
              </RowLink>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function PlansSection() {
  const today = todayISO();
  const plans = useLiveQuery(() => db.plans.filter((p) => ['pending', 'planned', 'idea'].includes(p.status)).toArray(), []);
  const planned = plans?.filter((p) => p.date && p.date >= today).sort((a, b) => a.date!.localeCompare(b.date!)).slice(0, 3) ?? [];
  const ideas = plans?.filter((p) => !p.date).slice(0, 3 - planned.length) ?? [];
  return (
    <Panel>
      <Title k="plans" title="Próximos planes" />
      {!plans ? <Loading /> : plans.length === 0 ? (
        <Empty k="plans" title="Sin planes a la vista" description="Guarda ideas para hacer solo o en compañía." action={<AddButton label="Plan" onClick={() => openForm(planDef)} />} />
      ) : (
        <ul className="space-y-1">
          {[...planned, ...ideas].map((p) => (
            <RowLink key={p.id} to={`/planes?open=${p.id}`}>
              <Primary>{p.title}</Primary>
              <Secondary>{p.date ? `${formatDate(p.date, 'relative')}${p.time ? ` · ${p.time}` : ''}` : `Idea · ${p.category}`}</Secondary>
            </RowLink>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function MemoriesSection() {
  const memories = useLiveQuery(() => db.memories.orderBy('date').reverse().limit(6).toArray(), []);
  return (
    <Panel>
      <Title k="memories" title="Últimos recuerdos" />
      {!memories ? <Loading /> : memories.length === 0 ? (
        <Empty k="memories" title="Aún no hay recuerdos" description="Guarda fotos y momentos que no quieras olvidar." action={<AddButton label="Recuerdo" onClick={() => openForm(memoryDef)} />} />
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {memories.map((m) => (
            <Link key={m.id} to={`/recuerdos?open=${m.id}`} className="group relative block aspect-square min-w-0 overflow-hidden rounded-xl bg-surface-2" title={m.title}>
              {m.photoIds?.[0] ? (
                <BlobImage id={m.photoIds[0]} className="size-full transition-transform group-hover:scale-105" />
              ) : (
                <span className="flex size-full items-center justify-center p-2 text-center text-xs font-semibold text-ink-2">{m.title}</span>
              )}
              <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/60 to-transparent px-2 pt-4 pb-1 text-[11px] font-semibold text-white">{formatDate(m.date)}</span>
            </Link>
          ))}
        </div>
      )}
    </Panel>
  );
}

function WishlistSection() {
  const wishes = useLiveQuery(async () => {
    const list = await db.wishes.filter((w) => w.status === 'pending' || w.status === 'in_progress').toArray();
    return list.sort((a, b) => (b.favorite ?? 0) - (a.favorite ?? 0) || PRIORITY_RANK[b.priority ?? 'medium'] - PRIORITY_RANK[a.priority ?? 'medium']).slice(0, 4);
  }, []);
  return (
    <Panel>
      <Title k="wishlist" />
      {!wishes ? <Loading /> : wishes.length === 0 ? (
        <Empty k="wishlist" title="Sin deseos pendientes" description="Anota lo que te gustaría tener o hacer." action={<AddButton label="Deseo" onClick={() => openForm(wishDef)} />} />
      ) : (
        <ul className="space-y-1">
          {wishes.map((w) => (
            <RowLink key={w.id} to={`/deseos?open=${w.id}`} aside={w.price ? <span className="shrink-0 text-sm font-bold tabular">{formatMoney(w.price)}</span> : undefined}>
              <Primary>{w.title}</Primary>
              <Secondary>{w.category}</Secondary>
            </RowLink>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function EconomySection() {
  const today = todayISO();
  const money = useLiveQuery(async () => {
    const now = new Date();
    const from = format(startOfMonth(now), 'yyyy-MM-dd');
    const to = format(endOfMonth(now), 'yyyy-MM-dd');
    const txs = await db.transactions.where('date').between(from, to, true, true).toArray();
    return { ...summarize(inRange(txs, from, to)), count: txs.length };
  }, [today]);
  return (
    <Panel>
      <Title k="economy" title="Este mes" />
      {!money ? <Loading /> : money.count === 0 ? (
        <Empty k="economy" title="Sin movimientos este mes" description="Registra ingresos y gastos para ver tu balance." action={<AddButton label="Gasto" onClick={() => openForm(expenseDef)} />} />
      ) : (
        <div className="space-y-3">
          <div>
            <p className="text-xs font-semibold text-muted">Balance</p>
            <p className={cn('truncate text-3xl font-bold tracking-tight tabular', money.balance < 0 ? 'text-danger' : 'text-ink')}>{formatMoney(money.balance)}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0 rounded-xl bg-surface-2 p-3">
              <p className="flex items-center gap-1 text-xs font-semibold text-muted"><TrendingUp size={13} className="text-success" /> Ingresos</p>
              <p className="mt-0.5 truncate font-bold tabular">{formatMoney(money.income)}</p>
            </div>
            <div className="min-w-0 rounded-xl bg-surface-2 p-3">
              <p className="flex items-center gap-1 text-xs font-semibold text-muted"><TrendingDown size={13} className="text-danger" /> Gastos</p>
              <p className="mt-0.5 truncate font-bold tabular">{formatMoney(money.expense)}</p>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}

function FinancesSection() {
  const txs = useLiveQuery(() => db.transactions.orderBy('date').reverse().limit(5).toArray(), []);
  return (
    <Panel>
      <Title k="finances" title="Últimos movimientos" />
      {!txs ? <Loading /> : txs.length === 0 ? (
        <Empty k="finances" title="Sin movimientos" description="Tus ingresos y gastos aparecerán aquí." action={<AddButton label="Gasto" onClick={() => openForm(expenseDef)} />} />
      ) : (
        <ul className="space-y-1">
          {txs.map((t) => (
            <RowLink key={t.id} to={`/economia?open=${t.id}`} aside={<span className={cn('shrink-0 text-sm font-bold tabular', signedAmount(t) > 0 ? 'text-success' : 'text-ink')}>{signedAmount(t) > 0 ? '+' : '−'}{formatMoney(t.shared ? myAmount(t) : t.amount)}</span>}>
              <Primary>{t.title}</Primary>
              <Secondary>{formatDate(t.date, 'relative')} · {t.category}</Secondary>
            </RowLink>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function BudgetsSection() {
  const today = todayISO();
  const rows = useLiveQuery(async () => {
    const [budgets, txs] = await Promise.all([db.budgets.toArray(), db.transactions.where('type').equals('expense').toArray()]);
    return budgets.map((b) => ({ b, spent: budgetSpent(b, txs) })).sort((a, b) => b.spent / (b.b.amount || 1) - a.spent / (a.b.amount || 1)).slice(0, 4);
  }, [today]);
  return (
    <Panel>
      <Title k="budgets" />
      {!rows ? <Loading /> : rows.length === 0 ? (
        <Empty k="budgets" title="Sin presupuestos" description="Pon límites a tus gastos y controla cómo vas." action={<AddButton label="Presupuesto" onClick={() => openForm(budgetDef)} />} />
      ) : (
        <ul className="space-y-3">
          {rows.map(({ b, spent }) => {
            const pct = b.amount ? Math.round((spent / b.amount) * 100) : 0;
            return (
              <li key={b.id}>
                <Link to={`/presupuestos?open=${b.id}`} className="block rounded-xl p-1 hover:bg-surface-2">
                  <div className="mb-1.5 flex min-w-0 justify-between gap-2 text-sm">
                    <span className="truncate font-semibold">{b.name}</span>
                    <span className={cn('shrink-0 font-bold tabular', pct >= 100 ? 'text-danger' : 'text-muted')}>{formatMoney(spent)} / {formatMoney(b.amount)}</span>
                  </div>
                  <ProgressBar value={Math.min(100, pct)} color={pct >= 100 ? 'var(--danger)' : pct >= (b.alertAt ?? 80) ? 'var(--warning)' : HOME_SECTION_BY_KEY.budgets.color} height={6} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function GoalsSection() {
  const goals = useLiveQuery(async () => {
    const [g, m] = await Promise.all([db.goals.where('status').equals('active').toArray(), db.goalMilestones.toArray()]);
    return g.map((x) => ({ ...x, pct: goalProgress(x, m) })).slice(0, 4);
  }, []);
  return (
    <Panel>
      <Title k="goals" title="Objetivos activos" />
      {!goals ? <Loading /> : goals.length === 0 ? (
        <Empty k="goals" title="Sin objetivos activos" description="Define metas y sigue tu progreso." action={<AddButton label="Objetivo" onClick={() => openForm(goalDef)} />} />
      ) : (
        <ul className="space-y-3">
          {goals.map((g) => (
            <li key={g.id}>
              <Link to={`/objetivos/${g.id}`} className="block rounded-xl p-1 hover:bg-surface-2">
                <div className="mb-1.5 flex min-w-0 justify-between gap-2 text-sm">
                  <span className="truncate font-semibold">{g.title}</span>
                  <span className="shrink-0 font-bold text-muted tabular">{g.pct}%</span>
                </div>
                <ProgressBar value={g.pct} color={HOME_SECTION_BY_KEY.goals.color} height={6} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function SavingsSection() {
  const rows = useLiveQuery(async () => {
    const [s, movs] = await Promise.all([db.savings.where('status').equals('active').toArray(), db.savingsMovements.toArray()]);
    return s.map((x) => ({ s: x, saved: savedAmount(movs, x.id) })).slice(0, 4);
  }, []);
  return (
    <Panel>
      <Title k="savings" />
      {!rows ? <Loading /> : rows.length === 0 ? (
        <Empty k="savings" title="Sin huchas activas" description="Ahorra poco a poco para lo que quieras." action={<AddButton label="Hucha" onClick={() => openForm(savingsDef)} />} />
      ) : (
        <ul className="space-y-3">
          {rows.map(({ s, saved }) => {
            const pct = s.target ? Math.min(100, Math.round((saved / s.target) * 100)) : 0;
            return (
              <li key={s.id}>
                <Link to={`/huchas/${s.id}`} className="block rounded-xl p-1 hover:bg-surface-2">
                  <div className="mb-1.5 flex min-w-0 justify-between gap-2 text-sm">
                    <span className="truncate font-semibold">{s.icon ? `${s.icon} ` : ''}{s.name}</span>
                    <span className="shrink-0 font-bold text-muted tabular">{formatMoney(saved)} · {pct}%</span>
                  </div>
                  <ProgressBar value={pct} color={s.color ?? HOME_SECTION_BY_KEY.savings.color} height={6} />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function TravelSection() {
  const today = todayISO();
  const trips = useLiveQuery(async () => {
    const list = await db.trips.filter((t) => !['finished', 'cancelled'].includes(t.status) && (!t.endDate || t.endDate >= today)).toArray();
    return list.sort((a, b) => (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999')).slice(0, 3);
  }, [today]);
  const next = trips?.[0];
  const days = next?.startDate ? daysUntil(next.startDate) : null;
  return (
    <Panel>
      <Title k="travel" title="Próximo viaje" />
      {!trips ? <Loading /> : !next ? (
        <Empty k="travel" title="Ningún viaje en marcha" description="Planifica tu próxima escapada." action={<Link to="/viajes" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent-soft px-3 text-[13px] font-semibold text-accent-ink"><Plus size={14} /> Nuevo viaje</Link>} />
      ) : (
        <div className="space-y-3">
          <Link to={`/viajes/${next.id}`} className="block rounded-2xl p-3 hover:brightness-[0.98]" style={{ background: `color-mix(in oklab, ${HOME_SECTION_BY_KEY.travel.color} 14%, transparent)` }}>
            <p className="truncate text-lg font-bold">{next.name}</p>
            <p className="truncate text-sm text-ink-2">{[next.destination, tripDates(next)].filter(Boolean).join(' · ')}</p>
            {days !== null && <p className="mt-2 text-2xl font-bold tracking-tight tabular" style={{ color: HOME_SECTION_BY_KEY.travel.color }}>{days > 0 ? `Faltan ${days} ${days === 1 ? 'día' : 'días'}` : days === 0 ? '¡Es hoy!' : 'En curso'}</p>}
          </Link>
          {trips.length > 1 && (
            <ul className="space-y-1">
              {trips.slice(1).map((t) => (
                <RowLink key={t.id} to={`/viajes/${t.id}`}>
                  <Primary>{t.name}</Primary>
                  <Secondary>{tripDates(t)}</Secondary>
                </RowLink>
              ))}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}

function DestinationsSection() {
  const list = useLiveQuery(async () => {
    const d = await db.destinations.where('status').equals('wish').toArray();
    return d.sort((a, b) => PRIORITY_RANK[b.priority ?? 'medium'] - PRIORITY_RANK[a.priority ?? 'medium']).slice(0, 4);
  }, []);
  return (
    <Panel>
      <Title k="destinations" />
      {!list ? <Loading /> : list.length === 0 ? (
        <Empty k="destinations" title="Sin destinos pendientes" description="Guarda los lugares que sueñas visitar." />
      ) : (
        <ul className="space-y-1">
          {list.map((d) => (
            <RowLink key={d.id} to={`/destinos?open=${d.id}`} aside={d.season ? <Chip>{d.season}</Chip> : undefined}>
              <Primary>{d.name}</Primary>
              <Secondary>{[d.city, d.country].filter(Boolean).join(', ') || 'Destino'}</Secondary>
            </RowLink>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function MealsSection() {
  const today = todayISO();
  const meals = useLiveQuery(async () => {
    const list = await db.meals.where('date').equals(today).toArray();
    const recipes = await db.recipes.bulkGet(list.map((m) => m.recipeId).filter((x): x is string => !!x));
    const byId = new Map(recipes.filter(Boolean).map((r) => [r!.id, r!]));
    const order = (s: string) => MEAL_SLOTS.findIndex((o) => o.value === s);
    return list.sort((a, b) => order(a.slot) - order(b.slot)).map((m) => ({ m, recipe: m.recipeId ? byId.get(m.recipeId) : undefined }));
  }, [today]);
  return (
    <Panel>
      <Title k="meals" title="Menú de hoy" />
      {!meals ? <Loading /> : meals.length === 0 ? (
        <Empty k="meals" title="Sin menú para hoy" description="Planifica qué vas a comer." action={<AddButton label="Comida" onClick={() => openForm(mealDef, { date: today })} />} />
      ) : (
        <ul className="space-y-1">
          {meals.map(({ m, recipe }) => (
            <RowLink key={m.id} to={recipe ? `/recetas/${recipe.id}` : '/alimentacion'}>
              <Secondary>{MEAL_SLOTS.find((o) => o.value === m.slot)?.label}</Secondary>
              <Primary>{recipe?.title ?? m.title ?? 'Sin título'}</Primary>
            </RowLink>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function RecipesSection() {
  const recipes = useLiveQuery(async () => {
    const list = await db.recipes.toArray();
    return list.sort((a, b) => (b.favorite ?? 0) - (a.favorite ?? 0) || (b.rating ?? 0) - (a.rating ?? 0) || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  }, []);
  return (
    <Panel>
      <Title k="recipes" />
      {!recipes ? <Loading /> : recipes.length === 0 ? (
        <Empty k="recipes" title="Sin recetas" description="Guarda tus platos favoritos." />
      ) : (
        <ul className="space-y-1">
          {recipes.map((r) => (
            <RowLink key={r.id} to={`/recetas/${r.id}`} aside={r.rating ? <Chip>{'★'.repeat(r.rating)}</Chip> : undefined}>
              <Primary>{r.title}</Primary>
              <Secondary>{[r.category, `${r.servings} raciones`].filter(Boolean).join(' · ')}</Secondary>
            </RowLink>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function InventorySection() {
  const items = useLiveQuery(async () => {
    const list = await db.inventory.toArray();
    return list.filter((i) => isLow(i) || expiryState(i)).sort((a, b) => (a.expiryDate ?? '9999').localeCompare(b.expiryDate ?? '9999'));
  }, [todayISO()]);
  return (
    <Panel>
      <Title k="inventory" title="Inventario" count={items?.length} />
      {!items ? <Loading /> : items.length === 0 ? (
        <Empty k="inventory" title="Todo en orden" description="Nada con poco stock ni a punto de caducar." action={<AddButton label="Producto" onClick={() => openForm(inventoryDef)} />} />
      ) : (
        <ul className="space-y-1">
          {items.slice(0, 5).map((i) => {
            const exp = expiryState(i);
            return (
              <RowLink key={i.id} to={`/inventario?open=${i.id}`} aside={exp === 'expired' ? <Chip tone="danger">Caducado</Chip> : exp === 'soon' ? <Chip tone="warning">Caduca pronto</Chip> : <Chip tone="warning">Poco stock</Chip>}>
                <Primary>{i.name}</Primary>
                <Secondary>{i.quantity}{i.unit ? ` ${i.unit}` : ''}{i.location ? ` · ${i.location}` : ''}</Secondary>
              </RowLink>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function MaintenanceSection() {
  const items = useLiveQuery(async () => {
    const list = await db.maintenance.filter((m) => !!m.nextDate).toArray();
    return list.sort((a, b) => a.nextDate!.localeCompare(b.nextDate!)).slice(0, 4);
  }, []);
  return (
    <Panel>
      <Title k="maintenance" title="Mantenimiento del hogar" />
      {!items ? <Loading /> : items.length === 0 ? (
        <Empty k="maintenance" title="Nada programado" description="Revisiones, limpiezas y cambios periódicos." action={<AddButton label="Tarea" onClick={() => openForm(maintenanceDef)} />} />
      ) : (
        <ul className="space-y-1">
          {items.map((m) => {
            const d = daysUntil(m.nextDate);
            return (
              <RowLink key={m.id} to={`/mantenimiento?open=${m.id}`} aside={<Chip tone={d !== null && d < 0 ? 'danger' : d !== null && d <= 7 ? 'warning' : undefined}>{countdownLabel(d)}</Chip>}>
                <Primary>{m.title}</Primary>
                <Secondary>{m.category} · {formatDate(m.nextDate)}</Secondary>
              </RowLink>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function PetsSection() {
  const pets = useLiveQuery(() => db.pets.toArray(), []);
  return (
    <Panel>
      <Title k="pets" />
      {!pets ? <Loading /> : pets.length === 0 ? (
        <Empty k="pets" title="Sin mascotas" description="Lleva al día su salud, comidas y paseos." />
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {pets.slice(0, 4).map((p) => (
            <li key={p.id} className="min-w-0">
              <Link to={`/mascotas/${p.id}`} className="flex min-w-0 items-center gap-2.5 rounded-xl bg-surface-2 p-2 hover:brightness-[0.98]">
                <span className="size-10 shrink-0 overflow-hidden rounded-full bg-surface-3">
                  {p.photoIds?.[0] ? <BlobImage id={p.photoIds[0]} className="size-full" /> : <span className="flex size-full items-center justify-center text-lg">🐾</span>}
                </span>
                <span className="min-w-0">
                  <Primary>{p.name}</Primary>
                  <Secondary>{[p.species, petAge(p)].filter(Boolean).join(' · ')}</Secondary>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function VehiclesSection() {
  const vehicles = useLiveQuery(() => db.vehicles.toArray(), []);
  return (
    <Panel>
      <Title k="vehicles" />
      {!vehicles ? <Loading /> : vehicles.length === 0 ? (
        <Empty k="vehicles" title="Sin vehículos" description="Repostajes, consumo y mantenimiento." />
      ) : (
        <ul className="space-y-1">
          {vehicles.slice(0, 4).map((v) => (
            <RowLink key={v.id} to={`/vehiculos/${v.id}`} aside={v.mileage ? <span className="shrink-0 text-sm font-bold tabular">{v.mileage.toLocaleString('es-ES')} km</span> : undefined}>
              <Primary>{vehicleName(v)}</Primary>
              <Secondary>{[v.plate, v.year].filter(Boolean).join(' · ') || 'Vehículo'}</Secondary>
            </RowLink>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function DocumentsSection() {
  const docs = useLiveQuery(async () => {
    const limit = format(addDays(new Date(), 60), 'yyyy-MM-dd');
    const list = await db.documents.filter((d) => !!d.expiryDate && d.expiryDate <= limit).toArray();
    return list.sort((a, b) => a.expiryDate!.localeCompare(b.expiryDate!)).slice(0, 4);
  }, [todayISO()]);
  return (
    <Panel>
      <Title k="documents" title="Documentos por caducar" />
      {!docs ? <Loading /> : docs.length === 0 ? (
        <Empty k="documents" title="Nada caduca pronto" description="Te avisaremos 60 días antes de cada vencimiento." action={<AddButton label="Documento" onClick={() => openForm(documentDef)} />} />
      ) : (
        <ul className="space-y-1">
          {docs.map((d) => {
            const days = daysUntil(d.expiryDate);
            return (
              <RowLink key={d.id} to={`/documentos?open=${d.id}`} aside={<Chip tone={days !== null && days < 0 ? 'danger' : 'warning'}>{days !== null && days < 0 ? 'Caducado' : countdownLabel(days)}</Chip>}>
                <Primary>{d.name}</Primary>
                <Secondary>{d.category} · {formatDate(d.expiryDate)}</Secondary>
              </RowLink>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function StatisticsSection() {
  const today = todayISO();
  const stats = useLiveQuery(async () => {
    const now = new Date();
    const weekStart = format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const monthStart = format(startOfMonth(now), 'yyyy-MM-dd');
    const monthEnd = format(endOfMonth(now), 'yyyy-MM-dd');
    const [done, txs, meals, memories] = await Promise.all([
      db.tasks.filter((t) => t.status === 'completed' && !!t.completedAt && t.completedAt.slice(0, 10) >= weekStart).count(),
      db.transactions.where('date').between(monthStart, monthEnd, true, true).toArray(),
      db.meals.where('date').between(weekStart, format(addDays(parseWeek(weekStart), 6), 'yyyy-MM-dd'), true, true).count(),
      db.memories.where('date').between(monthStart, monthEnd, true, true).count(),
    ]);
    return { done, expense: summarize(txs).expense, meals, memories };
  }, [today]);
  const tiles: { label: string; value: ReactNode }[] = stats
    ? [
        { label: 'Tareas hechas esta semana', value: stats.done },
        { label: 'Gastado este mes', value: formatMoney(stats.expense) },
        { label: 'Comidas planificadas', value: stats.meals },
        { label: 'Recuerdos este mes', value: stats.memories },
      ]
    : [];
  return (
    <Panel>
      <Title k="statistics" title="Tu resumen" />
      {!stats ? <Loading /> : (
        <div className="grid grid-cols-2 gap-2">
          {tiles.map((t) => (
            <div key={t.label} className="min-w-0 rounded-xl bg-surface-2 p-3">
              <p className="truncate text-xl font-bold tracking-tight tabular">{t.value}</p>
              <p className="line-clamp-2 text-xs text-muted">{t.label}</p>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
const parseWeek = (iso: string) => new Date(`${iso}T00:00:00`);

function NotificationsSection() {
  const list = useLiveQuery(async () => {
    const all = await db.notifications.filter((n) => !n.read && !n.dismissed).toArray();
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, []);
  return (
    <Panel>
      <Title k="notifications" title="Avisos sin leer" count={list?.length} />
      {!list ? <Loading /> : list.length === 0 ? (
        <Empty k="notifications" title="Todo al día" description="No tienes avisos pendientes." />
      ) : (
        <ul className="space-y-1">
          {list.slice(0, 4).map((n) => (
            <RowLink key={n.id} to={n.link ?? '/notificaciones'}>
              <Primary>{n.title}</Primary>
              <Secondary>{n.body ?? relativeFromNow(n.createdAt)}</Secondary>
            </RowLink>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ActivitySection() {
  const activity = useLiveQuery(() => db.activity.orderBy('createdAt').reverse().limit(6).toArray(), []);
  return (
    <Panel>
      <Title k="activity" />
      {!activity ? <Loading /> : activity.length === 0 ? (
        <Empty k="activity" title="Aún no hay actividad" description="Aquí verás lo último que hayas creado o completado." />
      ) : (
        <ul className="space-y-0.5">
          {activity.map((a) => {
            const m = MODULES.find((x) => x.key === a.module);
            const verb = a.action === 'created' ? 'Creado' : a.action === 'completed' ? 'Completado' : a.action === 'deleted' ? 'Eliminado' : 'Actualizado';
            return (
              <li key={a.id}>
                <Link to={a.link ?? '/'} className="flex min-w-0 items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
                  {m && (
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `color-mix(in oklab, ${m.color} 15%, transparent)`, color: m.color }}>
                      <m.icon size={15} />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{a.title}</span>
                    <Secondary>{verb} · {relativeFromNow(a.createdAt)}</Secondary>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/** Componente de cada sección de Inicio. Las claves coinciden con `HOME_SECTIONS`. */
// ——— Economía: cuentas, deudas y aportaciones ———

function useHomeFinance() {
  return useFinanceData();
}

function TotalBalanceSection() {
  const data = useHomeFinance();
  const currency = usePrefs((s) => s.currency);
  const nav = useNavigate();
  if (!data) return <Panel><Loading /></Panel>;
  const active = data.accounts.filter((a) => !a.archived);
  const { total } = totalBalance(active, data.balances, currency);
  const key = format(new Date(), 'yyyy-MM');
  const s = summarize(personalScope(data).filter((t) => t.date.startsWith(key)));
  return (
    <motion.section variants={staggerItem} className="relative min-w-0 overflow-hidden rounded-3xl bg-ink p-5 text-bg shadow-lift">
      <span aria-hidden className="absolute -top-20 -right-10 size-52 rounded-full bg-accent/30 blur-2xl" />
      <button type="button" onClick={() => nav('/economia')} className="relative block w-full text-left">
        <p className="text-xs font-semibold tracking-wider uppercase opacity-70">Saldo total</p>
        <AnimatedMoney value={total} currency={currency} className="block truncate text-[34px] leading-tight font-bold tracking-tight" />
        <p className="mt-1 truncate text-sm opacity-75">Este mes: +{formatMoney(s.income)} · −{formatMoney(s.expense)}</p>
      </button>
    </motion.section>
  );
}

function AccountsSummarySection() {
  const data = useHomeFinance();
  const nav = useNavigate();
  const active = data?.accounts.filter((a) => !a.archived) ?? [];
  return (
    <Panel>
      <Title k="accountsSummary" count={active.length || undefined} />
      {!data ? <Loading /> : (
        <ul className="space-y-1">
          {active.slice(0, 6).map((a) => (
            <li key={a.id}>
              <button type="button" onClick={() => nav(`/economia/cuentas/${a.id}`)} className="flex w-full min-w-0 items-center gap-3 rounded-xl p-2 text-left hover:bg-surface-2">
                <AccountIcon account={a} size={34} />
                <span className="min-w-0 flex-1"><Primary>{a.name}</Primary><Secondary>{a.holders.length > 1 ? `${a.holders.length} titulares` : a.includeInTotal ? 'Incluida en el total' : 'Fuera del total'}</Secondary></span>
                <span className="shrink-0 text-sm font-bold tabular">{formatMoney(data.balances.get(a.id) ?? 0, a.currency)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function AccountCardsSection() {
  const data = useHomeFinance();
  const layout = useUiLayout();
  const nav = useNavigate();
  if (!data) return <Panel><Loading /></Panel>;
  const chosen = (layout?.homeAccounts ?? []).map((id) => data.accMap.get(id)).filter((a): a is NonNullable<typeof a> => !!a && !a.archived);
  const list = chosen.length ? chosen : data.accounts.filter((a) => a.isDefault && !a.archived);
  return (
    <motion.section variants={staggerItem} className="grid min-w-0 gap-3 sm:grid-cols-2">
      {list.map((a) => <AccountCard key={a.id} account={a} balance={data.balances.get(a.id) ?? 0} compact onClick={() => nav(`/economia/cuentas/${a.id}`)} />)}
      {!list.length && <Panel><Empty k="accountCards" title="Sin cuentas elegidas" description="Elige qué cuentas mostrar en Ajustes → Personalizar inicio." /></Panel>}
    </motion.section>
  );
}

function RecentByType({ k, type }: { k: string; type: 'expense' | 'income' }) {
  const data = useHomeFinance();
  const items = data ? data.txs.filter((t) => t.type === type).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 5) : [];
  return (
    <Panel>
      <Title k={k} />
      {!data ? <Loading /> : items.length === 0 ? (
        <Empty k={k} title={type === 'expense' ? 'Sin gastos' : 'Sin ingresos'} action={<AddButton label={type === 'expense' ? 'Gasto' : 'Ingreso'} onClick={() => openForm(type === 'expense' ? expenseDef : incomeDef)} />} />
      ) : (
        <MiniMovements items={items} data={data} />
      )}
    </Panel>
  );
}
const RecentExpensesSection = () => <RecentByType k="recentExpenses" type="expense" />;
const RecentIncomeSection = () => <RecentByType k="recentIncome" type="income" />;

function DebtsSection() {
  const data = useHomeFinance();
  const { name } = usePeople();
  const pending = data?.debts.filter((d) => d.amount > 0) ?? [];
  return (
    <Panel>
      <Title k="debts" count={pending.length || undefined} />
      {!data ? <Loading /> : pending.length === 0 ? (
        <Empty k="debts" title="Todo en orden" description="Nadie debe nada a nadie." />
      ) : (
        <ul className="space-y-1">
          {pending.slice(0, 5).map((d) => (
            <RowLink key={`${d.fromId}>${d.toId}`} to="/economia?tab=shared" aside={<span className="shrink-0 text-sm font-bold text-accent-ink tabular">{formatMoney(d.amount)}</span>}>
              <Primary>{name(d.fromId)} debe a {name(d.toId)}</Primary>
              <Secondary>Liquidado {formatMoney(d.settled)} de {formatMoney(d.generated)}</Secondary>
            </RowLink>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ContributionsSection() {
  const data = useHomeFinance();
  const { name } = usePeople();
  const shared = data?.accounts.filter((a) => !a.archived && a.holders.length > 1) ?? [];
  return (
    <Panel>
      <Title k="contributions" />
      {!data ? <Loading /> : shared.length === 0 ? (
        <Empty k="contributions" title="Sin cuentas compartidas" description="Crea una cuenta con varios titulares para seguir sus aportaciones." />
      ) : (
        <div className="space-y-4">
          {shared.slice(0, 3).map((a) => {
            const c = contributionsByPerson(a, data.txs);
            return (
              <div key={a.id}>
                <p className="mb-1.5 flex justify-between gap-2 text-sm"><span className="truncate font-semibold">{a.name}</span><span className="shrink-0 font-bold tabular">{formatMoney(c.total, a.currency)}</span></p>
                {c.people.map((p) => (
                  <div key={p.personId} className="mb-1">
                    <p className="flex justify-between gap-2 text-xs text-muted"><span className="truncate">{name(p.personId)}</span><span className="shrink-0 tabular">{formatMoney(p.contributed, a.currency)} · {p.pct} %</span></p>
                    <ProgressBar value={p.pct} color={a.color} height={5} />
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

export const HOME_WIDGETS: Record<string, ComponentType> = {
  tasks: TasksSection,
  shopping: ShoppingSection,
  calendar: CalendarSection,
  notes: NotesSection,
  importantDates: ImportantDatesSection,
  plans: PlansSection,
  memories: MemoriesSection,
  wishlist: WishlistSection,
  economy: EconomySection,
  finances: FinancesSection,
  totalBalance: TotalBalanceSection,
  accountsSummary: AccountsSummarySection,
  accountCards: AccountCardsSection,
  recentExpenses: RecentExpensesSection,
  recentIncome: RecentIncomeSection,
  debts: DebtsSection,
  contributions: ContributionsSection,
  budgets: BudgetsSection,
  goals: GoalsSection,
  savings: SavingsSection,
  travel: TravelSection,
  destinations: DestinationsSection,
  meals: MealsSection,
  recipes: RecipesSection,
  inventory: InventorySection,
  maintenance: MaintenanceSection,
  pets: PetsSection,
  vehicles: VehiclesSection,
  documents: DocumentsSection,
  statistics: StatisticsSection,
  notifications: NotificationsSection,
  activity: ActivitySection,
};

