import { addDays, format, getISOWeek, getISOWeekYear, parseISO } from 'date-fns';
import { db } from '@/database/db';
import { usePrefs, type Prefs } from '@/hooks/usePrefs';
import { uuid, nowISO } from '@/utils/id';
import { todayISO, daysUntil, countdownLabel } from '@/utils/dates';
import { getCalendarItems, upcomingAnnual } from './calendar';
import { budgetRange, budgetSpent } from './finance';
import { formatMoney } from '@/utils/money';
import type { AppNotification, NotificationCategory } from '@/types/entities';
import { VEHICLE_RECORD_KINDS, optionLabel } from '@/constants/options';
import { chargesBetween, isCharging } from './finance2/subscriptions';
import { upcomingInstallments } from './finance2/loans';
import { isDue, isPeriodHabit, logDone } from './life/habits';

type Candidate = Omit<AppNotification, 'id' | 'createdAt' | 'read'>;

function inQuietHours(p: Prefs['notif'], now = new Date()): boolean {
  if (!p.quietEnabled) return false;
  const cur = format(now, 'HH:mm');
  return p.quietStart <= p.quietEnd ? cur >= p.quietStart && cur < p.quietEnd : cur >= p.quietStart || cur < p.quietEnd;
}

/** Reglas locales y deterministas que generan avisos. Cada aviso tiene una clave única para no repetirse. */
export async function buildCandidates(now = new Date()): Promise<Candidate[]> {
  const prefs = usePrefs.getState().notif;
  const today = format(now, 'yyyy-MM-dd');
  const ahead = format(addDays(now, prefs.lookaheadDays), 'yyyy-MM-dd');
  const out: Candidate[] = [];
  const push = (c: Candidate) => out.push(c);

  // Tareas
  const tasks = await db.tasks.filter((t) => t.status !== 'completed' && t.status !== 'archived' && !!t.dueDate).toArray();
  for (const t of tasks) {
    const d = t.dueDate!;
    if (d < today) push({ key: `task-overdue:${t.id}:${d}`, category: 'tasks', title: `Tarea atrasada: ${t.title}`, body: `Vencía ${countdownLabel(daysUntil(d)).toLowerCase()}`, link: `/tareas?open=${t.id}` });
    else if (d <= ahead) push({ key: `task-due:${t.id}:${d}`, category: 'tasks', title: `Tarea próxima: ${t.title}`, body: `${countdownLabel(daysUntil(d))}${t.dueTime ? ` a las ${t.dueTime}` : ''}`, link: `/tareas?open=${t.id}` });
  }

  // Calendario (eventos, planes, viajes, mascotas, vehículos, mantenimiento, documentos, objetivos)
  const tripAhead = format(addDays(now, 7), 'yyyy-MM-dd');
  const longAhead = format(addDays(now, 30), 'yyyy-MM-dd');
  const items = await getCalendarItems(today, longAhead);
  for (const it of items) {
    const label = countdownLabel(daysUntil(it.date));
    switch (it.type) {
      case 'event':
        if (it.date <= ahead) push({ key: `event:${it.key}`, category: 'events', title: it.title, body: `${label}${it.time ? ` · ${it.time}` : ''}${it.location ? ` · ${it.location}` : ''}`, link: it.link });
        break;
      case 'plan':
        if (it.date <= ahead && !it.done) push({ key: `plan:${it.key}`, category: 'plans', title: `Plan: ${it.title}`, body: label, link: it.link });
        break;
      case 'trip':
        if (it.date >= today && it.date <= tripAhead) push({ key: `trip:${it.key}:${it.date}`, category: 'trips', title: `Viaje próximo: ${it.title}`, body: label, link: it.link });
        break;
      case 'pet':
        if (it.date <= ahead) push({ key: `pet:${it.key}`, category: 'pets', title: `${it.subtitle ?? 'Mascota'}: ${it.title}`, body: label, link: it.link });
        break;
      case 'vehicle': {
        const important = /ITV|Seguro|Impuestos/.test(it.title);
        if (it.date <= (important ? longAhead : ahead)) push({ key: `veh:${it.key}:${it.date}`, category: 'vehicles', title: `${it.title}`, body: `${it.subtitle ?? ''} · ${label}`, link: it.link });
        break;
      }
      case 'maintenance':
        if (it.date <= ahead) push({ key: `maint:${it.key}:${it.date}`, category: 'maintenance', title: `Mantenimiento: ${it.title}`, body: label, link: it.link });
        break;
      case 'document':
        push({ key: `doc:${it.key}:${it.date}`, category: 'documents', title: it.title, body: label, link: it.link });
        break;
      case 'goal':
        if (it.date <= format(addDays(now, 14), 'yyyy-MM-dd')) push({ key: `goal:${it.key}:${it.date}`, category: 'goals', title: it.title, body: `Fecha límite: ${label.toLowerCase()}`, link: it.link });
        break;
    }
  }
  // Mantenimientos y revisiones vencidas
  for (const m of await db.maintenance.filter((m) => !!m.nextDate && m.nextDate < today).toArray())
    push({ key: `maint-overdue:${m.id}:${m.nextDate}`, category: 'maintenance', title: `Mantenimiento pendiente: ${m.title}`, body: 'La fecha prevista ya ha pasado', link: `/mantenimiento?open=${m.id}` });
  const vehicles = await db.vehicles.toArray();
  const vById = new Map(vehicles.map((v) => [v.id, v]));
  for (const r of await db.vehicleRecords.filter((r) => !!r.nextMileage).toArray()) {
    const v = vById.get(r.vehicleId);
    if (v?.mileage && r.nextMileage! - v.mileage <= 500)
      push({ key: `veh-km:${r.id}:${r.nextMileage}`, category: 'vehicles', title: `${optionLabel(VEHICLE_RECORD_KINDS, r.kind)} por kilometraje`, body: `${v.brand} ${v.model}: a los ${r.nextMileage!.toLocaleString('es-ES')} km`, link: `/vehiculos/${v.id}` });
  }

  // Cumpleaños y aniversarios
  const dates = await db.importantDates.toArray();
  for (const d of dates) {
    if (!d.yearly && d.date < today) continue;
    const { iso, years } = d.yearly ? upcomingAnnual(d.date) : { iso: d.date, years: 0 };
    const days = daysUntil(iso)!;
    if (days <= (d.reminderDays ?? 7))
      push({ key: `date:${d.id}:${iso}`, category: 'dates', title: d.title, body: `${countdownLabel(days)}${years > 0 && d.yearly ? ` · ${years} años` : ''}`, link: `/fechas?open=${d.id}` });
  }
  for (const c of await db.contacts.filter((c) => !!c.birthday).toArray()) {
    const { iso, years } = upcomingAnnual(c.birthday!);
    const days = daysUntil(iso)!;
    if (days <= 7) push({ key: `bday:${c.id}:${iso}`, category: 'dates', title: `Cumpleaños de ${c.name}`, body: `${countdownLabel(days)} · ${years} años`, link: `/personas?open=${c.id}` });
  }

  // Presupuestos
  const budgets = await db.budgets.toArray();
  if (budgets.length) {
    const txs = await db.transactions.where('type').equals('expense').toArray();
    for (const b of budgets) {
      const spent = budgetSpent(b, txs, now);
      const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0;
      const { key } = budgetRange(b, now);
      if (pct >= 100) push({ key: `budget:${b.id}:${key}:100`, category: 'budgets', title: `Presupuesto superado: ${b.name}`, body: `${formatMoney(spent)} de ${formatMoney(b.amount)}`, link: '/presupuestos' });
      else if (pct >= (b.alertAt ?? 80)) push({ key: `budget:${b.id}:${key}:${b.alertAt ?? 80}`, category: 'budgets', title: `Presupuesto al ${Math.round(pct)} %: ${b.name}`, body: `Quedan ${formatMoney(b.amount - spent)}`, link: '/presupuestos' });
    }
  }

  // Inventario
  const week = `${getISOWeekYear(now)}-${getISOWeek(now)}`;
  for (const i of await db.inventory.toArray()) {
    if (i.minQuantity !== undefined && i.minQuantity !== null && i.quantity <= i.minQuantity)
      push({ key: `stock:${i.id}:${week}`, category: 'inventory', title: `Stock bajo: ${i.name}`, body: `Quedan ${i.quantity} ${i.unit ?? ''}`.trim(), link: `/inventario?open=${i.id}` });
    if (i.expiryDate && i.expiryDate <= format(addDays(now, 3), 'yyyy-MM-dd'))
      push({ key: `expiry:${i.id}:${i.expiryDate}`, category: 'inventory', title: i.expiryDate < today ? `Caducado: ${i.name}` : `Caduca pronto: ${i.name}`, body: countdownLabel(daysUntil(i.expiryDate)), link: `/inventario?open=${i.id}` });
  }

  // VITA 2.0 — Suscripciones, cuotas y facturas (3 días antes) y facturas atrasadas
  const soon3 = format(addDays(now, 3), 'yyyy-MM-dd');
  const [subs, loans, loanPays, bills, homeItems, habits, habitLogs] = await Promise.all([
    db.subscriptions.toArray(), db.loans.where('status').equals('active').toArray(), db.loanPayments.toArray(), db.homeBills.where('status').equals('pending').toArray(),
    db.homeItems.where('warrantyUntil').between(today, format(addDays(now, 30), 'yyyy-MM-dd'), true, true).toArray(),
    db.habits.where('status').equals('active').toArray(), db.habitLogs.where('date').equals(today).toArray(),
  ]);
  for (const s of subs.filter(isCharging)) {
    const d = chargesBetween(s, today, soon3)[0];
    if (d) push({ key: `sub:${s.id}:${d}`, category: 'finance', title: `Cobro de ${s.name}`, body: `${countdownLabel(daysUntil(d))} · ${formatMoney(s.amount, s.currency)}`, link: '/economia/suscripciones' });
  }
  for (const l of loans) {
    const next = upcomingInstallments(l, loanPays.filter((p) => p.loanId === l.id), soon3)[0];
    if (next && next.date >= today) push({ key: `loan:${l.id}:${next.date}`, category: 'finance', title: `Cuota de ${l.name}`, body: `${countdownLabel(daysUntil(next.date))} · ${formatMoney(next.amount)}`, link: `/economia/prestamos/${l.id}` });
  }
  for (const b of bills) {
    if (b.date <= soon3) push({ key: `bill:${b.id}:${b.date}`, category: 'finance', title: b.date < today ? 'Factura atrasada' : 'Factura próxima', body: `${formatMoney(b.amount)} · ${countdownLabel(daysUntil(b.date))}`, link: `/viviendas/${b.homeId}?tab=bills` });
  }
  for (const i of homeItems) push({ key: `warranty:${i.id}:${i.warrantyUntil}`, category: 'homes', title: `Garantía a punto de vencer: ${i.name}`, body: countdownLabel(daysUntil(i.warrantyUntil!)), link: `/viviendas/${i.homeId}?tab=items` });
  // Hábitos pendientes por la tarde (una vez al día)
  if (now.getHours() >= 19) {
    const pending = habits.filter((h) => !isPeriodHabit(h) && isDue(h, today) && !logDone(h, habitLogs.find((l) => l.habitId === h.id)));
    if (pending.length) push({ key: `habits:${today}`, category: 'habits', title: `${pending.length} ${pending.length === 1 ? 'hábito pendiente' : 'hábitos pendientes'} hoy`, body: pending.slice(0, 3).map((h) => h.name).join(', '), link: '/habitos' });
  }

  // Resúmenes
  if (now.getHours() >= prefs.dailySummaryHour) {
    const todayTasks = tasks.filter((t) => t.dueDate === today).length;
    const todayItems = items.filter((i) => i.date === today && i.type !== 'task').length;
    push({ key: `daily:${today}`, category: 'summary', title: 'Tu resumen de hoy', body: `${todayTasks} tareas y ${todayItems} elementos en el calendario`, link: '/' });
    if (now.getDay() === prefs.weeklySummaryDay) {
      const weekEnd = format(addDays(now, 6), 'yyyy-MM-dd');
      const weekItems = items.filter((i) => i.date <= weekEnd).length;
      const weekTasks = tasks.filter((t) => t.dueDate! >= today && t.dueDate! <= weekEnd).length;
      push({ key: `weekly:${week}`, category: 'summary', title: 'Tu semana en VITA', body: `${weekTasks} tareas y ${weekItems} elementos programados en los próximos 7 días`, link: '/calendario' });
    }
  }
  return out;
}

let running = false;

/** Evalúa las reglas y guarda los avisos nuevos. Devuelve los creados. */
export async function evaluateNotifications(): Promise<AppNotification[]> {
  if (running) return [];
  running = true;
  try {
    const prefs = usePrefs.getState().notif;
    // Las pospuestas vuelven como no leídas al llegar su hora.
    const nowIso = nowISO();
    const woke = await db.notifications.filter((n) => !!n.snoozedUntil && n.snoozedUntil <= nowIso && !n.dismissed).toArray();
    for (const n of woke) await db.notifications.update(n.id, { read: 0, snoozedUntil: undefined, createdAt: nowIso });
    const candidates = (await buildCandidates()).filter((c) => prefs.enabled[c.category as NotificationCategory] !== false);
    const keys = candidates.map((c) => c.key);
    const existing = new Set((await db.notifications.where('key').anyOf(keys).toArray()).map((n) => n.key));
    const fresh: AppNotification[] = candidates
      .filter((c, i) => !existing.has(c.key) && keys.indexOf(c.key) === i)
      .map((c) => ({ ...c, id: uuid(), createdAt: nowISO(), read: 0 }));
    if (fresh.length) await db.notifications.bulkAdd(fresh).catch(() => undefined);
    if (fresh.length && prefs.native && !inQuietHours(prefs) && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const show = fresh.slice(0, 3);
      for (const n of show) {
        try {
          const reg = await navigator.serviceWorker?.getRegistration();
          if (reg) await reg.showNotification(n.title, { body: n.body, icon: `${import.meta.env.BASE_URL}icons/icon-192.png`, badge: `${import.meta.env.BASE_URL}icons/icon-192.png`, tag: n.key, data: { link: n.link } });
          else new Notification(n.title, { body: n.body, icon: `${import.meta.env.BASE_URL}icons/icon-192.png`, tag: n.key });
        } catch {
          /* El navegador puede bloquear avisos nativos: el centro interno sigue funcionando. */
        }
      }
    }
    return fresh;
  } finally {
    running = false;
  }
}

export async function requestNativePermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export { todayISO, parseISO };
