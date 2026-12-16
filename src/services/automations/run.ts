import { addDays, differenceInCalendarDays, format, getISOWeek, getISOWeekYear, parseISO } from 'date-fns';
import { db } from '@/database/db';
import { createRecord, updateRecord } from '@/database/repositories/base';
import { setAutomationListener, type TriggerPayload } from './engine';
import { chargesBetween, isCharging } from '@/services/finance2/subscriptions';
import { getV2, setV2 } from '@/services/system/settings2';
import { logEvent } from '@/services/system/activityLog';
import { recordLink } from '@/services/system/links';
import { formatMoney } from '@/utils/money';
import { formatDate, todayISO } from '@/utils/dates';
import { uuid, nowISO } from '@/utils/id';
import type { Automation, AutomationAction, AutomationCondition, AutomationTrigger } from '@/types/v2';

type Rec = Record<string, unknown>;

export const TRIGGER_LABELS: Record<AutomationTrigger, string> = {
  'record.created': 'Se crea un registro',
  'record.updated': 'Se modifica un registro',
  'task.completed': 'Se completa una tarea',
  'habit.completed': 'Se completa un hábito',
  'plan.done': 'Se realiza un plan',
  'trip.finished': 'Termina un viaje',
  'income.created': 'Se registra un ingreso',
  'expense.created': 'Se registra un gasto',
  'date.reached': 'Llega una fecha importante',
  'amount.reached': 'Una hucha alcanza su objetivo',
  'stock.low': 'Un producto del inventario tiene stock bajo',
  'expiry.soon': 'Un producto o documento caduca pronto',
  'day.start': 'Empieza el día',
  'week.start': 'Empieza la semana',
  'month.start': 'Empieza el mes',
  'year.start': 'Empieza el año',
  'shopping.completed': 'Se completa una lista de la compra',
  'routine.completed': 'Se completa una rutina',
  'subscription.soon': 'Se acerca el cobro de una suscripción',
  'goal.deadline': 'Se acerca la fecha límite de un objetivo',
  'maintenance.soon': 'Se acerca un mantenimiento del hogar',
  'vehicle.itv': 'Se acerca la ITV de un vehículo',
};

export const ACTION_LABELS: Record<AutomationAction['kind'], string> = {
  task: 'Crear una tarea',
  reminder: 'Crear un recordatorio',
  notification: 'Enviar una notificación',
  shopping: 'Añadir a la lista de la compra',
  proposeExpense: 'Proponer un gasto',
  proposeContribution: 'Proponer una aportación a una hucha',
  event: 'Crear un evento',
  status: 'Cambiar un campo del registro',
  note: 'Crear una nota',
  summary: 'Generar un resumen',
  proposeMemory: 'Proponer un recuerdo',
  habitLog: 'Marcar un hábito como hecho',
  budgetPrepare: 'Recordar revisar los presupuestos',
};

export const CONDITION_OPS: { value: AutomationCondition['op']; label: string }[] = [
  { value: 'eq', label: 'es igual a' },
  { value: 'neq', label: 'es distinto de' },
  { value: 'gt', label: 'es mayor que' },
  { value: 'lt', label: 'es menor que' },
  { value: 'contains', label: 'contiene' },
  { value: 'withinDays', label: 'está a menos de (días)' },
];

/** Activadores que se comprueban de forma periódica (no dependen de una acción del usuario). */
export const SCHEDULED_TRIGGERS: AutomationTrigger[] = ['day.start', 'week.start', 'month.start', 'year.start', 'stock.low', 'expiry.soon', 'subscription.soon', 'goal.deadline', 'maintenance.soon', 'vehicle.itv', 'trip.finished', 'plan.done', 'date.reached', 'amount.reached'];

/** Plantillas listas para usar. Se crean desactivadas para que el usuario las revise. */
export const AUTOMATION_TEMPLATES: (Omit<Automation, 'id' | 'createdAt' | 'updatedAt' | 'enabled'> & { templateKey: string })[] = [
  { templateKey: 'shopping-expense', name: 'Compra terminada → proponer gasto', description: 'Al marcar como comprados todos los productos de una lista, propone registrar el gasto con el total.', trigger: 'shopping.completed', conditions: [], actions: [{ kind: 'proposeExpense', text: 'Compra: {title}', value: 'Alimentación' }] },
  { templateKey: 'stock-shopping', name: 'Stock bajo → lista de la compra', description: 'Añade a la lista de la compra los productos del inventario que bajan del mínimo.', trigger: 'stock.low', conditions: [], actions: [{ kind: 'shopping', text: '{title}' }] },
  { templateKey: 'expiry-notify', name: 'Caducidad cercana → aviso', description: 'Avisa 3 días antes de que caduque un producto o un documento.', trigger: 'expiry.soon', conditions: [{ field: 'daysLeft', op: 'lt', value: '4' }], actions: [{ kind: 'notification', text: 'Caduca pronto: {title}' }] },
  { templateKey: 'salary-savings', name: 'Nómina → proponer aportación', description: 'Cuando registras un ingreso de categoría Nómina, propone apartar el 10 % a una hucha.', trigger: 'income.created', conditions: [{ field: 'category', op: 'eq', value: 'Nómina' }], actions: [{ kind: 'proposeContribution', text: 'Ahorro de la nómina', value: '10' }] },
  { templateKey: 'month-budgets', name: 'Inicio de mes → revisar presupuestos', description: 'El día 1 crea un aviso para revisar los presupuestos del mes.', trigger: 'month.start', conditions: [], actions: [{ kind: 'budgetPrepare' }] },
  { templateKey: 'week-summary', name: 'Resumen semanal', description: 'Cada lunes genera un resumen de la semana anterior: tareas, hábitos y gastos.', trigger: 'week.start', conditions: [], actions: [{ kind: 'summary', value: 'week' }] },
  { templateKey: 'subscription-notify', name: 'Cobro de suscripción → aviso', description: 'Avisa 2 días antes del cobro de una suscripción.', trigger: 'subscription.soon', conditions: [{ field: 'daysLeft', op: 'lt', value: '3' }], actions: [{ kind: 'notification', text: 'Próximo cobro: {title} ({amount})' }] },
  { templateKey: 'trip-memory', name: 'Viaje terminado → proponer recuerdo', description: 'Al terminar un viaje, propone crear un recuerdo con sus fotos.', trigger: 'trip.finished', conditions: [], actions: [{ kind: 'proposeMemory', text: 'Viaje: {title}' }] },
  { templateKey: 'plan-memory', name: 'Plan realizado → proponer recuerdo', description: 'Cuando marcas un plan como realizado, propone guardarlo como recuerdo.', trigger: 'plan.done', conditions: [], actions: [{ kind: 'proposeMemory', text: '{title}' }] },
  { templateKey: 'goal-review', name: 'Objetivo cerca de su fecha → tarea de revisión', description: 'Una semana antes de la fecha límite de un objetivo crea una tarea para revisarlo.', trigger: 'goal.deadline', conditions: [{ field: 'daysLeft', op: 'lt', value: '8' }], actions: [{ kind: 'task', text: 'Revisar objetivo: {title}' }] },
  { templateKey: 'itv-task', name: 'ITV próxima → pedir cita', description: 'Un mes antes de la ITV crea la tarea de pedir cita.', trigger: 'vehicle.itv', conditions: [{ field: 'daysLeft', op: 'lt', value: '31' }], actions: [{ kind: 'task', text: 'Pedir cita para la ITV: {title}' }] },
  { templateKey: 'maintenance-task', name: 'Mantenimiento del hogar → tarea', description: 'Tres días antes de un mantenimiento del hogar crea una tarea.', trigger: 'maintenance.soon', conditions: [{ field: 'daysLeft', op: 'lt', value: '4' }], actions: [{ kind: 'task', text: '{title}' }] },
  { templateKey: 'savings-goal', name: 'Hucha completada → celebrar', description: 'Cuando una hucha llega a su objetivo, te avisa.', trigger: 'amount.reached', conditions: [], actions: [{ kind: 'notification', text: '¡Has completado la hucha {title}!' }] },
];

const MAX_RUNS_PER_TICK = 50;
/** Registros creados por automatizaciones: no vuelven a disparar otras reglas (evita bucles). */
const createdByAutomation = new Set<string>();
let busy = Promise.resolve();

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v));

function recordTitle(r: Rec): string {
  return str(r.title ?? r.name ?? (r.brand ? `${r.brand} ${r.model ?? ''}` : '')).trim();
}

/** Sustituye {variables} por los datos del registro. */
export function fillText(text: string | undefined, r: Rec): string {
  return (text ?? '').replace(/\{(\w+)\}/g, (_, k: string) => {
    if (k === 'title') return recordTitle(r);
    if (k === 'amount') return typeof r.amount === 'number' ? formatMoney(r.amount) : '';
    if (k === 'date') return typeof r.date === 'string' ? formatDate(r.date) : formatDate(todayISO());
    return str(r[k]);
  }).trim();
}

export function checkConditions(conds: AutomationCondition[], r: Rec, today = todayISO()): boolean {
  return conds.every((c) => {
    const raw = r[c.field];
    const v = c.value;
    switch (c.op) {
      case 'eq': return str(raw).toLowerCase() === v.toLowerCase();
      case 'neq': return str(raw).toLowerCase() !== v.toLowerCase();
      case 'gt': return Number(raw) > Number(v);
      case 'lt': return Number(raw) < Number(v);
      case 'contains': return str(raw).toLowerCase().includes(v.toLowerCase());
      case 'withinDays': {
        if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(raw)) return false;
        const d = differenceInCalendarDays(parseISO(raw.slice(0, 10)), parseISO(today));
        return d >= 0 && d <= Number(v);
      }
    }
  });
}

async function track<T extends { id: string }>(p: Promise<T>): Promise<T> {
  const r = await p;
  createdByAutomation.add(r.id);
  return r;
}

/** Aviso interno sin duplicados (la clave es única). */
async function notify(key: string, title: string, body: string, link?: string) {
  if (await db.notifications.where('key').equals(key).first()) return;
  await db.notifications.add({ id: uuid(), key, category: 'automations', title, body, link, createdAt: nowISO(), read: 0 });
}

async function weeklySummary(): Promise<string> {
  const to = todayISO();
  const from = format(addDays(parseISO(to), -7), 'yyyy-MM-dd');
  const [tasks, logs, txs] = await Promise.all([
    db.tasks.filter((t) => t.status === 'completed' && !!t.completedAt && t.completedAt.slice(0, 10) >= from && t.completedAt.slice(0, 10) < to).count(),
    db.habitLogs.where('date').between(from, to, true, false).filter((l) => !!l.done).count(),
    db.transactions.where('date').between(from, to, true, false).toArray(),
  ]);
  const spent = txs.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
  const income = txs.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  return `Semana del ${formatDate(from)}: ${tasks} tareas completadas, ${logs} registros de hábitos, ${formatMoney(spent)} en gastos y ${formatMoney(income)} en ingresos.`;
}

/** Ejecuta las acciones de una regla. Devuelve un resumen legible. */
async function runActions(a: Automation, r: Rec, table?: string): Promise<string[]> {
  const done: string[] = [];
  const today = todayISO();
  for (const act of a.actions) {
    const text = fillText(act.text, r) || recordTitle(r) || a.name;
    switch (act.kind) {
      case 'task':
      case 'reminder': {
        const days = Number(act.value ?? 0) || 0;
        await track(createRecord('tasks', { title: text, status: 'pending', priority: 'medium', dueDate: format(addDays(new Date(), days), 'yyyy-MM-dd'), notes: `Creada por la automatización «${a.name}»` }, { log: false }));
        done.push(`Tarea «${text}»`);
        break;
      }
      case 'notification': {
        await notify(`auto:${a.id}:${str(r.id)}:${today}`, text, a.name, table && r.id ? recordLink(table, str(r.id), r) : '/automatizaciones');
        done.push(`Aviso «${text}»`);
        break;
      }
      case 'shopping': {
        const { ensureDefaultList, addToList } = await import('@/features/shopping/service');
        const listId = await ensureDefaultList();
        const exists = await db.shoppingItems.where('listId').equals(listId).filter((i) => !i.bought && i.name.toLowerCase() === text.toLowerCase()).first();
        if (!exists) {
          const id = await addToList(listId, { name: text, unit: str(r.unit) || undefined });
          createdByAutomation.add(id);
          done.push(`«${text}» a la compra`);
        }
        break;
      }
      case 'proposeExpense':
      case 'proposeContribution':
      case 'proposeMemory':
      case 'summary': {
        const kind = act.kind === 'proposeExpense' ? 'expense' : act.kind === 'proposeContribution' ? 'contribution' : act.kind === 'proposeMemory' ? 'memory' : 'summary';
        const pct = Number(act.value ?? 0);
        const amount = typeof r.amount === 'number' ? (kind === 'contribution' && pct ? Math.round((r.amount * pct) / 100) : r.amount) : undefined;
        const body = kind === 'summary' ? await weeklySummary() : amount ? formatMoney(amount) : undefined;
        await track(createRecord('proposals', { kind, title: kind === 'summary' ? 'Resumen semanal' : text, body, status: 'pending', automationId: a.id, data: { amount, category: kind === 'expense' ? act.value : undefined, sourceTable: table, sourceId: r.id, photoIds: r.photoIds, tripId: table === 'trips' ? r.id : r.tripId, planId: table === 'plans' ? r.id : undefined, date: r.date ?? today, location: r.destination ?? r.location }, link: table && r.id ? recordLink(table, str(r.id), r) : undefined }, { log: false }));
        done.push(kind === 'summary' ? 'Resumen' : `Propuesta «${text}»`);
        break;
      }
      case 'event': {
        await track(createRecord('events', { title: text, startDate: str(r.date) || today, allDay: true, color: '#8298C5' }, { log: false }));
        done.push(`Evento «${text}»`);
        break;
      }
      case 'note': {
        await track(createRecord('notes', { title: text, content: fillText(act.value, r), type: 'text' }, { log: false }));
        done.push(`Nota «${text}»`);
        break;
      }
      case 'status': {
        const [field, value] = (act.value ?? '').split('=');
        if (table && r.id && field) {
          await updateRecord(table, str(r.id), { [field.trim()]: value?.trim() });
          done.push(`${field.trim()} = ${value?.trim()}`);
        }
        break;
      }
      case 'habitLog': {
        const h = act.value ? await db.habits.get(act.value) : undefined;
        if (h) {
          const { setHabitLog } = await import('@/services/life/habits');
          await setHabitLog(h, today, { done: true });
          done.push(`Hábito «${h.name}»`);
        }
        break;
      }
      case 'budgetPrepare': {
        await notify(`auto:${a.id}:${today}`, 'Revisa tus presupuestos del mes', a.name, '/presupuestos');
        done.push('Aviso de presupuestos');
        break;
      }
    }
  }
  return done;
}

/** Ejecuta una regla para un registro si no se ha ejecutado ya con esa clave (deduplicación). */
async function execute(a: Automation, key: string, r: Rec, table?: string): Promise<boolean> {
  if (await db.automationRuns.where('key').equals(key).first()) return false;
  if (!checkConditions(a.conditions ?? [], r)) return false;
  // Se reserva la clave antes de actuar para que dos evaluaciones simultáneas no dupliquen nada.
  const runId = uuid();
  try {
    await db.automationRuns.add({ id: runId, automationId: a.id, key, createdAt: nowISO(), summary: 'En curso', ok: true });
  } catch {
    return false;
  }
  try {
    const done = await runActions(a, r, table);
    await db.automationRuns.update(runId, { summary: done.join(' · ') || 'Sin cambios' });
    await db.automations.update(a.id, { lastRunAt: nowISO() });
    if (done.length) await logEvent({ action: 'automation', title: `${a.name}: ${done.join(', ')}`, module: 'automations', link: '/automatizaciones' });
    return true;
  } catch (e) {
    await db.automationRuns.update(runId, { ok: false, summary: `Error: ${e instanceof Error ? e.message : String(e)}` });
    return false;
  }
}

/** Activadores por evento (crear registro, completar tarea…). */
async function onEvent(trigger: AutomationTrigger, payload: TriggerPayload) {
  const r = payload.record ?? {};
  const id = str(r.id);
  if (id && createdByAutomation.has(id)) return; // evita bucles
  const rules = (await db.automations.where('enabled').equals(1).toArray()).filter((a) => a.trigger === trigger && (!a.table || a.table === payload.table));
  for (const a of rules) await execute(a, `${a.id}:${trigger}:${id || nowISO()}`, r, payload.table);
}

const periodKey = (t: AutomationTrigger, now: Date) =>
  t === 'day.start' ? format(now, 'yyyy-MM-dd') : t === 'week.start' ? `${getISOWeekYear(now)}-W${getISOWeek(now)}` : t === 'month.start' ? format(now, 'yyyy-MM') : format(now, 'yyyy');

/** Registros candidatos para los activadores periódicos (con días restantes en `daysLeft`). */
async function scheduledCandidates(trigger: AutomationTrigger, today: string): Promise<{ table?: string; rec: Rec; key: string }[]> {
  const days = (d: string) => differenceInCalendarDays(parseISO(d), parseISO(today));
  const horizon = format(addDays(parseISO(today), 45), 'yyyy-MM-dd');
  switch (trigger) {
    case 'stock.low':
      return (await db.inventory.toArray()).filter((i) => i.minQuantity !== undefined && i.minQuantity !== null && i.quantity <= i.minQuantity).map((i) => ({ table: 'inventory', rec: i as unknown as Rec, key: `${i.id}:${i.quantity}` }));
    case 'expiry.soon': {
      const inv = (await db.inventory.toArray()).filter((i) => i.expiryDate && i.expiryDate >= today && i.expiryDate <= horizon).map((i) => ({ table: 'inventory', rec: { ...i, daysLeft: days(i.expiryDate!) } as Rec, key: `${i.id}:${i.expiryDate}` }));
      const docs = (await db.documents.where('expiryDate').between(today, horizon, true, true).toArray()).map((d) => ({ table: 'documents', rec: { ...d, title: d.name, daysLeft: days(d.expiryDate!) } as Rec, key: `${d.id}:${d.expiryDate}` }));
      return [...inv, ...docs];
    }
    case 'subscription.soon':
      return (await db.subscriptions.toArray()).filter(isCharging).flatMap((s) => chargesBetween(s, today, horizon).slice(0, 1).map((d) => ({ table: 'subscriptions', rec: { ...s, date: d, daysLeft: days(d) } as Rec, key: `${s.id}:${d}` })));
    case 'goal.deadline':
      return (await db.goals.where('deadline').between(today, horizon, true, true).toArray()).filter((g) => g.status === 'active').map((g) => ({ table: 'goals', rec: { ...g, date: g.deadline, daysLeft: days(g.deadline!) } as Rec, key: `${g.id}:${g.deadline}` }));
    case 'maintenance.soon':
      return (await db.maintenance.where('nextDate').between(today, horizon, true, true).toArray()).filter((m) => m.status !== 'done').map((m) => ({ table: 'maintenance', rec: { ...m, date: m.nextDate, daysLeft: days(m.nextDate!) } as Rec, key: `${m.id}:${m.nextDate}` }));
    case 'vehicle.itv': {
      const vehicles = new Map((await db.vehicles.toArray()).map((v) => [v.id, v]));
      return (await db.vehicleRecords.where('nextDate').between(today, horizon, true, true).toArray()).filter((r) => r.kind === 'itv').map((r) => {
        const v = vehicles.get(r.vehicleId);
        return { table: 'vehicles', rec: { ...(v ?? {}), id: r.vehicleId, title: v ? `${v.brand} ${v.model}` : 'Vehículo', date: r.nextDate, daysLeft: days(r.nextDate!) } as Rec, key: `${r.id}:${r.nextDate}` };
      });
    }
    case 'trip.finished': {
      const weekAgo = format(addDays(parseISO(today), -7), 'yyyy-MM-dd');
      return (await db.trips.toArray()).filter((t) => t.status !== 'cancelled' && (t.status === 'finished' || (t.endDate && t.endDate < today)) && (t.endDate ?? t.startDate ?? '') >= weekAgo).map((t) => ({ table: 'trips', rec: t as unknown as Rec, key: t.id }));
    }
    case 'plan.done': {
      const weekAgo = format(addDays(parseISO(today), -7), 'yyyy-MM-dd');
      return (await db.plans.where('status').equals('done').toArray()).filter((p) => p.updatedAt.slice(0, 10) >= weekAgo).map((p) => ({ table: 'plans', rec: p as unknown as Rec, key: p.id }));
    }
    case 'date.reached': {
      const md = today.slice(5);
      return (await db.importantDates.toArray()).filter((d) => (d.yearly ? d.date.slice(5) === md : d.date === today)).map((d) => ({ table: 'importantDates', rec: d as unknown as Rec, key: `${d.id}:${today}` }));
    }
    case 'amount.reached': {
      const { savedAmount } = await import('@/features/savings/service');
      const [savings, moves] = await Promise.all([db.savings.toArray(), db.savingsMovements.toArray()]);
      return savings.filter((s) => s.target > 0 && savedAmount(moves, s.id) >= s.target).map((s) => ({ table: 'savings', rec: { ...s, title: s.name, amount: s.target } as Rec, key: s.id }));
    }
    default:
      return [];
  }
}

/** Comprueba los activadores periódicos. Se llama al abrir la app y cada pocos minutos. */
export async function runScheduledAutomations(now = new Date()): Promise<number> {
  const rules = (await db.automations.where('enabled').equals(1).toArray()).filter((a) => SCHEDULED_TRIGGERS.includes(a.trigger));
  if (!rules.length) return 0;
  const today = format(now, 'yyyy-MM-dd');
  let n = 0;
  for (const a of rules) {
    if (n >= MAX_RUNS_PER_TICK) break;
    if (['day.start', 'week.start', 'month.start', 'year.start'].includes(a.trigger)) {
      const isStart = a.trigger === 'day.start' || (a.trigger === 'week.start' && now.getDay() === 1) || (a.trigger === 'month.start' && now.getDate() === 1) || (a.trigger === 'year.start' && now.getMonth() === 0 && now.getDate() === 1);
      if (isStart && (await execute(a, `${a.id}:${periodKey(a.trigger, now)}`, { date: today, title: a.name }))) n++;
      continue;
    }
    for (const c of await scheduledCandidates(a.trigger, today)) {
      if (n >= MAX_RUNS_PER_TICK) break;
      if (await execute(a, `${a.id}:${a.trigger}:${c.key}`, c.rec, c.table)) n++;
    }
  }
  await setV2({ automationsLastTick: nowISO() });
  return n;
}

/** Ejecuta una regla ahora mismo para probarla (activadores periódicos). */
export async function testAutomation(a: Automation): Promise<number> {
  const today = todayISO();
  if (['day.start', 'week.start', 'month.start', 'year.start'].includes(a.trigger)) return (await execute(a, `${a.id}:test:${nowISO()}`, { date: today, title: a.name })) ? 1 : 0;
  let n = 0;
  for (const c of await scheduledCandidates(a.trigger, today)) if (await execute(a, `${a.id}:${a.trigger}:${c.key}`, c.rec, c.table)) n++;
  return n;
}

export async function installTemplate(key: string) {
  const t = AUTOMATION_TEMPLATES.find((x) => x.templateKey === key);
  if (!t) return;
  return createRecord('automations', { ...t, enabled: 0 }, { log: false });
}

/** Registra el motor como receptor de eventos. Las acciones se encolan para no solaparse. */
export function startAutomationEngine() {
  setAutomationListener((trigger, payload) => {
    busy = busy.then(() => onEvent(trigger, payload)).catch((e) => console.warn('VITA: automatización fallida', e));
    return busy;
  });
}

/** Para pruebas. */
export const _internal = { onEvent, execute, createdByAutomation, getV2 };
