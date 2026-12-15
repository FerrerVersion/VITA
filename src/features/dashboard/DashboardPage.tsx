import { Link, useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { addDays, format } from 'date-fns';
import {
  CalendarDays, CircleCheck, Gift, Plus, ShoppingBasket, Sparkles, Target, TrendingDown, TrendingUp, Wallet, Activity as ActivityIcon,
} from 'lucide-react';
import { db } from '@/database/db';
import { Page, Stagger, staggerItem } from '@/components/layout/Page';
import { SectionTitle } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Avatar } from '@/components/ui/Media';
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
import { goalProgress } from '@/features/goals/service';
import { useProfile } from '@/hooks/useData';
import { getCalendarItems, upcomingAnnual } from '@/services/calendar';
import { inRange, summarize } from '@/services/finance';
import { MODULES, MODULE_BY_KEY } from '@/constants/modules';
import { capitalize, countdownLabel, daysUntil, fmt, formatDate, formatTime, greeting, relativeFromNow, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { PRIORITY_RANK } from '@/constants/options';
import { cn } from '@/utils/cn';

function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.section variants={staggerItem} className={cn('card p-4 sm:p-5', className)}>
      {children}
    </motion.section>
  );
}

export default function DashboardPage() {
  const profile = useProfile();
  const nav = useNavigate();
  const today = todayISO();
  const now = new Date();

  const tasks = useLiveQuery(async () => {
    const list = await db.tasks.filter((t) => t.status !== 'archived' && (t.dueDate === today || (!!t.dueDate && t.dueDate < today && t.status !== 'completed') || (t.status === 'completed' && t.completedAt?.slice(0, 10) === today && !!t.dueDate && t.dueDate <= today))).toArray();
    return list.sort((a, b) => Number(a.status === 'completed') - Number(b.status === 'completed') || PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
  }, [today]);
  const contacts = useLiveQuery(() => db.contacts.toArray(), []) ?? [];
  const upcoming = useLiveQuery(() => getCalendarItems(today, format(addDays(now, 14), 'yyyy-MM-dd')), [today]);
  const shopping = useLiveQuery(async () => {
    const items = await db.shoppingItems.where('bought').equals(0).toArray();
    const lists = await db.shoppingLists.where('status').equals('active').toArray();
    const ids = new Set(lists.map((l) => l.id));
    return { items: items.filter((i) => ids.has(i.listId)), lists };
  }, []);
  const plans = useLiveQuery(() => db.plans.filter((p) => ['pending', 'planned', 'idea'].includes(p.status)).toArray(), []);
  const dates = useLiveQuery(async () => {
    const [d, c] = await Promise.all([db.importantDates.toArray(), db.contacts.filter((x) => !!x.birthday).toArray()]);
    const all = [
      ...d.filter((x) => x.yearly || x.date >= today).map((x) => ({ id: x.id, title: x.title, ...(x.yearly ? upcomingAnnual(x.date) : { iso: x.date, years: 0 }), link: `/fechas?open=${x.id}` })),
      ...c.map((x) => ({ id: x.id, title: `Cumpleaños de ${x.name}`, ...upcomingAnnual(x.birthday!), link: `/personas?open=${x.id}` })),
    ];
    return all.sort((a, b) => a.iso.localeCompare(b.iso)).slice(0, 4);
  }, [today]);
  const goals = useLiveQuery(async () => {
    const [g, m] = await Promise.all([db.goals.where('status').equals('active').toArray(), db.goalMilestones.toArray()]);
    return g.map((x) => ({ ...x, pct: goalProgress(x, m) })).slice(0, 4);
  }, []);
  const money = useLiveQuery(async () => {
    const from = format(now, 'yyyy-MM-01');
    const txs = await db.transactions.where('date').between(from, '9999', true, true).toArray();
    return { ...summarize(inRange(txs, from, format(now, 'yyyy-MM-31'))), count: txs.length };
  }, [today]);
  const activity = useLiveQuery(() => db.activity.orderBy('createdAt').reverse().limit(6).toArray(), []);

  const name = profile?.name;
  const events = upcoming?.filter((i) => i.type !== 'task').slice(0, 5);
  const plannedPlans = plans?.filter((p) => p.date && p.date >= today).sort((a, b) => a.date!.localeCompare(b.date!)).slice(0, 3);
  const otherPlans = plans?.filter((p) => !p.date).slice(0, 3 - (plannedPlans?.length ?? 0));
  const shortcuts = ['tasks', 'shopping', 'calendar', 'notes', 'finances', 'recipes', 'travel', 'memories'].map((k) => MODULE_BY_KEY[k]);
  const doneToday = tasks?.filter((t) => t.status === 'completed').length ?? 0;

  return (
    <Page wide>
      {/* Cabecera */}
      <motion.header initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="relative mb-6 overflow-hidden rounded-3xl p-5 sm:p-7" style={{ background: 'linear-gradient(135deg, color-mix(in oklab, var(--accent) 22%, var(--surface)), color-mix(in oklab, var(--sky) 14%, var(--surface)))' }}>
        <div aria-hidden className="absolute -top-16 -right-10 size-56 rounded-full opacity-30 blur-2xl" style={{ background: 'var(--accent)' }} />
        <div className="relative flex items-center gap-4">
          <Link to="/perfil" aria-label="Perfil" className="hidden sm:block">
            <Avatar photoId={profile?.photoId} name={name || 'Tú'} lastName={profile?.lastName} emoji={profile?.avatar} color={profile?.color} size={64} className="ring-4 ring-white/50" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-accent-ink">{capitalize(fmt(now, "EEEE, d 'de' MMMM"))}</p>
            <h1 className="mt-0.5 font-serif text-[28px] leading-tight font-semibold tracking-tight text-ink sm:text-[34px]">
              {greeting(now)}
              {name ? `, ${name}` : ''}
            </h1>
            <p className="mt-1 text-sm text-ink-2">
              {tasks === undefined
                ? ' '
                : tasks.length === 0
                  ? 'No tienes tareas para hoy. Disfruta del día.'
                  : `${tasks.length - doneToday} ${tasks.length - doneToday === 1 ? 'tarea pendiente' : 'tareas pendientes'} hoy${doneToday ? ` · ${doneToday} completada${doneToday > 1 ? 's' : ''}` : ''}`}
            </p>
          </div>
        </div>
        {/* Accesos rápidos */}
        <div className="scrollbar-none relative -mx-5 mt-5 flex gap-2 overflow-x-auto px-5 sm:-mx-7 sm:px-7">
          {shortcuts.map((m) => (
            <Link key={m.key} to={m.path} className="flex shrink-0 items-center gap-2 rounded-full bg-surface/80 py-1.5 pr-3.5 pl-1.5 text-[13px] font-semibold text-ink shadow-soft backdrop-blur transition-transform hover:-translate-y-0.5">
              <span className="flex size-7 items-center justify-center rounded-full" style={{ background: `color-mix(in oklab, ${m.color} 18%, transparent)`, color: m.color }}>
                <m.icon size={15} />
              </span>
              {m.short ?? m.label}
            </Link>
          ))}
          <Link to="/mas" className="flex shrink-0 items-center rounded-full bg-surface/60 px-3.5 text-[13px] font-semibold text-ink-2">
            Ver todo
          </Link>
        </div>
      </motion.header>

      <Stagger className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* Tareas de hoy */}
        <Panel className="xl:row-span-2">
          <SectionTitle title={<><CircleCheck size={17} className="text-accent-ink" /> Tareas de hoy</>} count={tasks?.filter((t) => t.status !== 'completed').length} action={<Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(taskDef, { dueDate: today })}>Tarea</Button>} />
          {tasks && tasks.length > 0 && <ProgressBar value={(doneToday / tasks.length) * 100} color="var(--success)" height={6} className="mb-3" />}
          {tasks?.length === 0 ? (
            <EmptyState compact icon={CircleCheck} title="Día despejado" description="Añade lo que quieras hacer hoy." />
          ) : (
            <div className="flex flex-col gap-1.5">
              {tasks?.slice(0, 8).map((t) => (
                <ItemShell key={t.id} variant="row" onOpen={() => openForm(taskDef, t)} actions={[{ label: 'Editar', onSelect: () => openForm(taskDef, t) }, { label: 'Eliminar', danger: true, onSelect: () => deleteWithUndo('tasks', [t.id]) }]}>
                  <TaskRowContent task={t} contact={contacts.find((c) => c.id === t.assigneeId)} />
                </ItemShell>
              ))}
              {(tasks?.length ?? 0) > 8 && (
                <Link to="/tareas" className="pt-1 text-center text-sm font-semibold text-accent-ink">
                  Ver las {tasks!.length} tareas
                </Link>
              )}
            </div>
          )}
        </Panel>

        {/* Próximos eventos */}
        <Panel>
          <SectionTitle title={<><CalendarDays size={17} className="text-sky" /> Próximos días</>} to="/calendario" />
          {events?.length === 0 ? (
            <EmptyState compact icon={CalendarDays} color="var(--sky)" title="Agenda libre" description="Nada en los próximos 14 días." action={<Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(eventDef, { startDate: today })}>Evento</Button>} />
          ) : (
            <ul className="space-y-1">
              {events?.map((e) => (
                <li key={e.key}>
                  <Link to={e.link} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
                    <span className="flex w-11 shrink-0 flex-col items-center rounded-xl py-1" style={{ background: `color-mix(in oklab, ${e.color} 14%, transparent)` }}>
                      <span className="text-[10px] font-bold uppercase" style={{ color: e.color }}>{fmt(e.date, 'MMM')}</span>
                      <span className="text-lg leading-none font-bold">{fmt(e.date, 'd')}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{e.title}</span>
                      <span className="block truncate text-xs text-muted">
                        {formatDate(e.date, 'relative')}
                        {e.time ? ` · ${formatTime(e.time)}` : ''}
                        {e.subtitle ? ` · ${e.subtitle}` : e.location ? ` · ${e.location}` : ''}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Lista de compra */}
        <Panel>
          <SectionTitle title={<><ShoppingBasket size={17} style={{ color: '#6E9E7A' }} /> Por comprar</>} count={shopping?.items.length} to="/compra" />
          {shopping?.items.length === 0 ? (
            <EmptyState compact icon={ShoppingBasket} color="#6E9E7A" title="Nada pendiente" description="Tu lista de la compra está al día." action={<Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(shoppingItemDef)}>Producto</Button>} />
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {shopping?.items.slice(0, 12).map((i) => (
                  <span key={i.id} className="rounded-full bg-surface-2 px-3 py-1 text-[13px] font-medium">
                    {i.name}
                    {i.quantity && i.quantity !== 1 ? <span className="text-muted"> ×{i.quantity}</span> : null}
                  </span>
                ))}
                {(shopping?.items.length ?? 0) > 12 && <span className="px-2 py-1 text-[13px] text-muted">+{shopping!.items.length - 12}</span>}
              </div>
              {shopping && shopping.lists.length > 0 && (
                <Button size="sm" variant="secondary" className="mt-4 w-full" onClick={() => nav(shopping.lists.length === 1 ? `/compra/${shopping.lists[0].id}` : '/compra')}>
                  Ir a la compra
                </Button>
              )}
            </>
          )}
        </Panel>

        {/* Resumen económico */}
        <Panel>
          <SectionTitle title={<><Wallet size={17} className="text-forest" /> Este mes</>} to="/economia" />
          {money && money.count === 0 ? (
            <EmptyState compact icon={Wallet} title="Sin movimientos este mes" description="Registra ingresos y gastos para ver tu balance." action={<Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(expenseDef)}>Gasto</Button>} />
          ) : (
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-muted">Balance</p>
                <p className={cn('text-3xl font-bold tracking-tight tabular', (money?.balance ?? 0) < 0 ? 'text-danger' : 'text-ink')}>{formatMoney(money?.balance ?? 0)}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-surface-2 p-3">
                  <p className="flex items-center gap-1 text-xs font-semibold text-muted"><TrendingUp size={13} className="text-success" /> Ingresos</p>
                  <p className="mt-0.5 font-bold tabular">{formatMoney(money?.income ?? 0)}</p>
                </div>
                <div className="rounded-xl bg-surface-2 p-3">
                  <p className="flex items-center gap-1 text-xs font-semibold text-muted"><TrendingDown size={13} className="text-danger" /> Gastos</p>
                  <p className="mt-0.5 font-bold tabular">{formatMoney(money?.expense ?? 0)}</p>
                </div>
              </div>
            </div>
          )}
        </Panel>

        {/* Fechas importantes */}
        <Panel>
          <SectionTitle title={<><Gift size={17} style={{ color: '#D07A8C' }} /> Fechas cercanas</>} to="/fechas" />
          {dates?.length === 0 ? (
            <EmptyState compact icon={Gift} color="#D07A8C" title="Sin fechas guardadas" description="Cumpleaños, aniversarios y momentos especiales." action={<Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(importantDateDef)}>Fecha</Button>} />
          ) : (
            <ul className="space-y-1">
              {dates?.map((d) => {
                const days = daysUntil(d.iso);
                return (
                  <li key={d.id}>
                    <Link to={d.link} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{d.title}</span>
                        <span className="block text-xs text-muted">
                          {formatDate(d.iso)}
                          {d.years > 0 ? ` · ${d.years} años` : ''}
                        </span>
                      </span>
                      <span className={cn('rounded-full px-2.5 py-1 text-xs font-bold', days !== null && days <= 7 ? 'bg-[color-mix(in_oklab,#D07A8C_18%,transparent)] text-[#B5566B]' : 'bg-surface-2 text-ink-2')}>{countdownLabel(days)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        {/* Planes */}
        <Panel>
          <SectionTitle title={<><Sparkles size={17} style={{ color: '#9A86C5' }} /> Próximos planes</>} to="/planes" />
          {plans?.length === 0 ? (
            <EmptyState compact icon={Sparkles} color="#9A86C5" title="Sin planes a la vista" description="Guarda ideas para hacer solo o en compañía." action={<Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(planDef)}>Plan</Button>} />
          ) : (
            <ul className="space-y-1">
              {[...(plannedPlans ?? []), ...(otherPlans ?? [])].map((p) => (
                <li key={p.id}>
                  <Link to={`/planes?open=${p.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{p.title}</span>
                      <span className="block text-xs text-muted">{p.date ? `${formatDate(p.date, 'relative')}${p.time ? ` · ${p.time}` : ''}` : `Idea · ${p.category}`}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Objetivos */}
        <Panel>
          <SectionTitle title={<><Target size={17} style={{ color: '#D08A5C' }} /> Objetivos activos</>} to="/objetivos" />
          {goals?.length === 0 ? (
            <EmptyState compact icon={Target} color="#D08A5C" title="Sin objetivos activos" description="Define metas y sigue tu progreso." action={<Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(goalDef)}>Objetivo</Button>} />
          ) : (
            <ul className="space-y-3">
              {goals?.map((g) => (
                <li key={g.id}>
                  <Link to={`/objetivos/${g.id}`} className="block rounded-xl p-1 hover:bg-surface-2">
                    <div className="mb-1.5 flex justify-between gap-2 text-sm">
                      <span className="truncate font-semibold">{g.title}</span>
                      <span className="font-bold text-muted tabular">{g.pct}%</span>
                    </div>
                    <ProgressBar value={g.pct} color="#D08A5C" height={6} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {/* Actividad reciente */}
        <Panel>
          <SectionTitle title={<><ActivityIcon size={17} className="text-muted" /> Actividad reciente</>} />
          {activity?.length === 0 ? (
            <EmptyState compact icon={ActivityIcon} color="var(--muted)" title="Aún no hay actividad" description="Aquí verás lo último que hayas creado o completado." />
          ) : (
            <ul className="space-y-0.5">
              {activity?.map((a) => {
                const m = MODULES.find((x) => x.key === a.module);
                const verb = a.action === 'created' ? 'Creado' : a.action === 'completed' ? 'Completado' : a.action === 'deleted' ? 'Eliminado' : 'Actualizado';
                return (
                  <li key={a.id}>
                    <Link to={a.link ?? '/'} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface-2">
                      {m && (
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `color-mix(in oklab, ${m.color} 15%, transparent)`, color: m.color }}>
                          <m.icon size={15} />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{a.title}</span>
                        <span className="block text-xs text-muted">
                          {verb} · {relativeFromNow(a.createdAt)}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </Stagger>
    </Page>
  );
}
