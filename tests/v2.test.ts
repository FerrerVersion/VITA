import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Dexie from 'dexie';
import { db, VitaDB } from '@/database/db';
import { SCHEMA_V1, SCHEMA_V2 } from '@/database/schema';
import { createRecord, removeRecords } from '@/database/repositories/base';
import { DB_VERSION } from '@/database/migrations';
import { saveAccount, saveTransfer, balancesByAccount } from '@/services/accounts';
import { ME, summarize } from '@/services/finance';
import { moveToTrash, restoreFromTrash, purgeTrash, autoPurgeTrash } from '@/services/system/trash';
import { setV2 } from '@/services/system/settings2';
import { amortization, frenchPayment, loanStatus, registerLoanPayment, scheduleTotals } from '@/services/finance2/loans';
import { chargesBetween, monthlyEquivalent, registerSubscriptionPayment } from '@/services/finance2/subscriptions';
import { computeMonth } from '@/services/finance2/closes';
import { forecastEvents } from '@/services/finance2/forecast';
import { habitStats, logDone } from '@/services/life/habits';
import { personalRecords, sessionVolume } from '@/services/life/training';
import { projectProgress, blockedBy } from '@/services/life/projects';
import { addTripExpense, tripBudget } from '@/services/life/travel';
import { nextLimit, ownershipCost, consumptionSeries } from '@/features/vehicles/stats';
import { checkConditions, fillText, installTemplate, runScheduledAutomations, _internal } from '@/services/automations/run';
import { IMPORT_TARGETS, autoMap, commitImport, parseAmount, parseCSV, parseDateCell, prepareImport, toCSV } from '@/services/csv';
import { applyTemplate, saveProjectTemplate } from '@/services/system/templates';
import { globalSearch, parseAmountQuery } from '@/services/search';
import type { Account, Task, Transaction, Trip, VehicleRecord } from '@/types/entities';
import type { Habit, HabitLog, Loan, Project, ProjectPhase, Subscription, WorkoutSession } from '@/types/v2';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(() => {
  vi.useRealTimers();
});

const today = (iso: string) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${iso}T12:00:00`) });
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const account = (p: Partial<Account> = {}) =>
  saveAccount({ name: 'Cuenta', color: '#4F7063', initialBalance: 0, openedAt: '2026-01-01', type: 'personal', holders: [{ personId: ME, share: 100 }], currency: 'EUR', includeInTotal: 1, ...p } as Parameters<typeof saveAccount>[0]);

describe('migración v2 → v3', () => {
  it('abre una base v2 existente, conserva los datos y crea las tablas nuevas vacías', async () => {
    const name = 'vita-v3-migration-test';
    await Dexie.delete(name);
    const old = new Dexie(name);
    old.version(1).stores(SCHEMA_V1);
    old.version(2).stores(SCHEMA_V2);
    await old.open();
    await old.table('tasks').add({ id: 't1', title: 'Tarea antigua', status: 'pending', priority: 'medium', createdAt: '', updatedAt: '' });
    await old.table('accounts').add({ id: 'acc', name: 'Banco', initialBalance: 1000, includeInTotal: 1, holders: [], type: 'personal', color: '#000', currency: 'EUR', createdAt: '', updatedAt: '' });
    await old.table('transactions').add({ id: 'x', type: 'expense', title: 'Café', amount: 150, date: '2026-01-02', category: 'Ocio', accountId: 'acc', createdAt: '', updatedAt: '' });
    old.close();

    const migrated = new VitaDB(name);
    await migrated.open();
    expect(migrated.verno).toBe(DB_VERSION);
    expect(DB_VERSION).toBe(3);
    expect(await migrated.tasks.get('t1')).toMatchObject({ title: 'Tarea antigua' });
    expect(await migrated.transactions.get('x')).toMatchObject({ amount: 150, accountId: 'acc' });
    expect(await migrated.habits.count()).toBe(0);
    expect(await migrated.trash.count()).toBe(0);
    // Los índices nuevos funcionan sobre datos antiguos.
    expect(await migrated.tasks.where('projectId').equals('nada').count()).toBe(0);
    migrated.close();
    await Dexie.delete(name);
  });
});

describe('papelera', () => {
  it('una transferencia va entera a la papelera y se restaura sin descuadrar saldos', async () => {
    const a = await account({ name: 'A', initialBalance: 10000 });
    const b = await account({ name: 'B' });
    await saveTransfer({ fromAccountId: a, toAccountId: b, amount: 2500, date: '2026-03-01' });
    const before = balancesByAccount(await db.accounts.toArray(), await db.transactions.toArray());
    const legs = await db.transactions.where('accountId').equals(a).toArray();
    const snapshot = await removeRecords('transactions', [legs[0].id]);
    const ids = await moveToTrash('transactions', snapshot);
    // Ninguna pata queda suelta y nada cuenta como gasto o ingreso.
    expect(await db.transactions.count()).toBe(0);
    expect(await db.trash.count()).toBe(ids.length);
    await restoreFromTrash(ids);
    expect(await db.transactions.count()).toBe(2);
    expect(await db.trash.count()).toBe(0);
    const after = balancesByAccount(await db.accounts.toArray(), await db.transactions.toArray());
    expect(after.get(a)).toBe(before.get(a));
    expect(after.get(b)).toBe(before.get(b));
    expect(summarize(await db.transactions.toArray())).toMatchObject({ income: 0, expense: 0 });
  });

  it('restaura los hijos en cascada (hábito con sus registros) y purga definitivamente', async () => {
    const h = await createRecord('habits', { name: 'Leer', color: '#000', startDate: '2026-01-01', type: 'check', frequency: 'daily', status: 'active' });
    await db.habitLogs.add({ id: 'l1', habitId: h.id, date: '2026-01-02', value: 1, done: 1, createdAt: '', updatedAt: '' });
    const ids = await moveToTrash('habits', await removeRecords('habits', [h.id]));
    expect(await db.habitLogs.count()).toBe(0);
    await restoreFromTrash(ids);
    expect(await db.habitLogs.get('l1')).toBeTruthy();
    const ids2 = await moveToTrash('habits', await removeRecords('habits', [h.id]));
    await purgeTrash(ids2);
    expect(await db.trash.count()).toBe(0);
    expect(await db.habits.count()).toBe(0);
  });

  it('vacía automáticamente lo que supera el plazo configurado', async () => {
    await setV2({ trashDays: 7 });
    const n = await createRecord('notes', { title: 'Vieja', content: '', type: 'text' });
    const [id] = await moveToTrash('notes', await removeRecords('notes', [n.id]));
    await db.trash.update(id, { deletedAt: '2026-01-01T00:00:00.000Z' });
    await autoPurgeTrash(new Date('2026-01-20T00:00:00Z'));
    expect(await db.trash.count()).toBe(0);
  });
});

describe('préstamos', () => {
  it('cuota francesa y cuadro de amortización que liquida exactamente el capital', () => {
    const pay = frenchPayment(1_000_000, 5, 12);
    expect(pay).toBe(85_607); // 856,07 €
    const rows = amortization({ principal: 1_000_000, rate: 5, months: 12, startDate: '2026-01-01' });
    expect(rows).toHaveLength(12);
    const t = scheduleTotals(rows);
    expect(rows.reduce((a, r) => a + r.principal, 0)).toBe(1_000_000);
    expect(t.paid - t.interest).toBe(1_000_000);
    expect(rows.at(-1)!.balance).toBe(0);
    expect(rows[0].interest).toBe(4_167);
  });

  it('una amortización anticipada para reducir plazo acorta el cuadro y ahorra intereses', () => {
    const base = amortization({ principal: 1_000_000, rate: 5, months: 24, startDate: '2026-01-01' });
    const extra = amortization({ principal: 1_000_000, rate: 5, months: 24, startDate: '2026-01-01', extras: [{ after: 5, amount: 300_000, strategy: 'term' }] });
    expect(extra.length).toBeLessThan(base.length);
    expect(scheduleTotals(extra).interest).toBeLessThan(scheduleTotals(base).interest);
  });

  it('el pago separa capital (no es gasto) e intereses (sí es gasto)', async () => {
    today('2026-02-01');
    const acc = await account({ initialBalance: 500_000 });
    const loan = (await createRecord('loans', { name: 'Coche', kind: 'vehicle', principal: 1_000_000, rate: 5, rateType: 'fixed', startDate: '2026-01-01', months: 12, accountId: acc, status: 'active' })) as Loan;
    await registerLoanPayment(loan, { kind: 'installment', principal: 81_440, interest: 4_167, date: '2026-02-01' });
    const txs = await db.transactions.toArray();
    expect(txs.find((t) => t.type === 'withdrawal')?.amount).toBe(81_440);
    expect(txs.find((t) => t.type === 'expense')?.amount).toBe(4_167);
    expect(summarize(txs).expense).toBe(4_167);
    const st = loanStatus(loan, await db.loanPayments.toArray());
    expect(st.outstanding).toBe(1_000_000 - 81_440);
    expect(st.installments).toBe(1);
  });
});

describe('suscripciones', () => {
  const sub = (p: Partial<Subscription> = {}) => ({ id: 's', name: 'Música', category: 'Música', amount: 1099, period: 'monthly', status: 'active', nextCharge: '2026-01-15', createdAt: '', updatedAt: '', ...p }) as Subscription;
  it('equivalente mensual y cobros en un rango (respeta prueba y cancelación)', () => {
    expect(monthlyEquivalent(sub({ period: 'yearly', amount: 12_000 }))).toBe(1000);
    expect(chargesBetween(sub(), '2026-01-01', '2026-04-30')).toEqual(['2026-01-15', '2026-02-15', '2026-03-15', '2026-04-15']);
    expect(chargesBetween(sub({ status: 'trial', trialUntil: '2026-02-20' }), '2026-01-01', '2026-04-30')).toEqual(['2026-03-15', '2026-04-15']);
    expect(chargesBetween(sub({ cancelDate: '2026-02-28' }), '2026-01-01', '2026-04-30')).toEqual(['2026-01-15', '2026-02-15']);
    expect(chargesBetween(sub({ status: 'paused' }), '2026-01-01', '2026-04-30')).toEqual([]);
  });
  it('registrar un pago crea un único gasto vinculado y avanza el próximo cobro', async () => {
    await account();
    const { id: _id, ...data } = sub();
    void _id;
    const s = (await createRecord('subscriptions', data)) as Subscription;
    await registerSubscriptionPayment(s);
    const txs = await db.transactions.where('subscriptionId').equals(s.id).toArray();
    expect(txs).toHaveLength(1);
    expect(txs[0]).toMatchObject({ type: 'expense', amount: 1099, date: '2026-01-15' });
    expect((await db.subscriptions.get(s.id))?.nextCharge).toBe('2026-02-15');
  });
});

describe('hábitos', () => {
  const habit = (p: Partial<Habit> = {}) => ({ id: 'h', name: 'Agua', color: '#000', startDate: '2026-01-01', type: 'check', frequency: 'daily', status: 'active', createdAt: '', updatedAt: '', ...p }) as Habit;
  const log = (date: string, value = 1, done: 0 | 1 = 1): HabitLog => ({ id: date, habitId: 'h', date, value, done, createdAt: '', updatedAt: '' });
  it('racha actual y mejor racha; hoy sin hacer no rompe la racha', () => {
    const logs = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08'].map((d) => log(d));
    const st = habitStats(habit(), logs, '2026-01-09');
    expect(st.current).toBe(4);
    expect(st.best).toBe(4);
    expect(st.doneToday).toBe(false);
  });
  it('los días no programados no rompen la racha (lunes, miércoles y viernes)', () => {
    const h = habit({ frequency: 'weekdays', weekdays: [1, 3, 5] });
    // 5, 7 y 9 de enero de 2026 son lunes, miércoles y viernes.
    const st = habitStats(h, [log('2026-01-05'), log('2026-01-07'), log('2026-01-09')], '2026-01-10');
    expect(st.current).toBe(3);
  });
  it('los hábitos de cantidad solo cuentan al alcanzar el objetivo', () => {
    const h = habit({ type: 'quantity', target: 8, unit: 'vasos' });
    expect(logDone(h, { value: 5, done: 0 })).toBe(false);
    expect(logDone(h, { value: 8, done: 1 })).toBe(true);
  });
});

describe('cierre mensual y previsión', () => {
  it('el cierre no cuenta las transferencias internas como gasto ni ingreso', async () => {
    const a = await account({ initialBalance: 100_000 });
    const b = await account({ name: 'Ahorro' });
    await createRecord('transactions', { type: 'income', title: 'Nómina', amount: 200_000, date: '2026-03-01', category: 'Nómina', accountId: a, payerId: ME, personId: ME });
    await createRecord('transactions', { type: 'expense', title: 'Super', amount: 30_000, date: '2026-03-05', category: 'Alimentación', accountId: a, payerId: ME, personId: ME });
    await saveTransfer({ fromAccountId: a, toAccountId: b, amount: 50_000, date: '2026-03-10' });
    const m = computeMonth('2026-03', await db.transactions.toArray(), await db.accounts.toArray(), []);
    expect(m.income).toBe(200_000);
    expect(m.expenses).toBe(30_000);
    expect(m.internal).toBe(50_000);
    expect(m.opening).toBe(100_000);
    expect(m.closing).toBe(270_000); // las dos cuentas incluidas: la transferencia no cambia el total
    expect(m.savingsRate).toBe(85);
  });
  it('la previsión incluye suscripciones y recurrentes futuros, sin guardar nada', async () => {
    today('2026-03-10');
    const acc = await account();
    await createRecord('subscriptions', { name: 'Vídeo', category: 'Vídeo', amount: 1299, period: 'monthly', status: 'active', nextCharge: '2026-03-20', accountId: acc });
    await createRecord('transactions', { type: 'expense', title: 'Alquiler', amount: 70_000, date: '2026-01-01', category: 'Vivienda', accountId: acc, payerId: ME, personId: ME, recurrence: { freq: 'monthly', interval: 1 } });
    const before = await db.transactions.count();
    const ev = await forecastEvents('2026-03-10', '2026-04-30');
    expect(ev.filter((e) => e.source === 'subscription').map((e) => e.date)).toEqual(['2026-03-20', '2026-04-20']);
    expect(ev.filter((e) => e.source === 'recurring').map((e) => e.date)).toEqual(['2026-04-01']);
    expect(ev.every((e) => e.estimated)).toBe(true);
    expect(await db.transactions.count()).toBe(before);
  });
});

describe('entrenamiento y proyectos', () => {
  it('volumen solo de series hechas y récords personales', () => {
    const s = { id: 'w', name: 'A', date: '2026-01-01', status: 'finished', startedAt: '2026-01-01T10:00:00', exercises: [{ id: 'e', exerciseId: 'press', sets: [{ id: '1', reps: 10, weight: 50, done: true }, { id: '2', reps: 8, weight: 60, done: true }, { id: '3', reps: 8, weight: 100, done: false }] }], createdAt: '', updatedAt: '' } as WorkoutSession;
    expect(sessionVolume(s)).toBe(10 * 50 + 8 * 60);
    expect(personalRecords([s]).get('press')).toMatchObject({ maxWeight: 60, maxReps: 10, bestSet: 500 });
  });
  it('progreso del proyecto y tareas bloqueadas por dependencias', () => {
    const p = { id: 'p', name: 'Reforma', status: 'in_progress' } as Project;
    const tasks = [{ id: 'a', title: 'A', status: 'completed' }, { id: 'b', title: 'B', status: 'pending', dependsOn: ['c'] }, { id: 'c', title: 'C', status: 'pending' }] as Task[];
    const phases = [{ id: 'f', projectId: 'p', title: 'F', kind: 'phase', done: 1, order: 0 }] as ProjectPhase[];
    expect(projectProgress(p, tasks, phases)).toBe(50);
    expect(projectProgress({ ...p, progress: 80 }, tasks, phases)).toBe(80);
    expect(blockedBy(tasks[1], tasks).map((t) => t.id)).toEqual(['c']);
  });
});

describe('viajes y vehículos', () => {
  it('gasto en moneda extranjera con cambio manual y presupuesto diario', async () => {
    await account();
    const trip = (await createRecord('trips', { name: 'Japón', status: 'planning', startDate: '2026-05-01', endDate: '2026-05-10', budget: 200_000, currencies: [{ code: 'JPY', rate: 0.0062 }] })) as Trip;
    await addTripExpense(trip, { title: 'Ramen', amount: 150_000, currency: 'JPY', date: '2026-05-02' }); // 1.500 ¥
    const [tx] = await db.transactions.where('tripId').equals(trip.id).toArray();
    expect(tx).toMatchObject({ amount: 930, originalCurrency: 'JPY', originalAmount: 150_000, fxRate: 0.0062 });
    const b = tripBudget(trip, [tx as Transaction], '2026-05-02');
    expect(b.days).toBe(10);
    expect(b.dailyBudget).toBe(20_000);
    expect(b.spentToday).toBe(930);
    expect(b.elapsed).toBe(2);
  });
  it('mantenimiento por fecha o km: gana lo que llegue antes', () => {
    const now = new Date('2026-01-01T00:00:00');
    // 50 km/día: faltan 1.000 km → 20 días, antes que la fecha (60 días).
    expect(nextLimit({ nextDate: '2026-03-02', nextMileage: 31_000 }, 30_000, 50, now)).toMatchObject({ by: 'km', kmLeft: 1000 });
    // 10 km/día: 100 días por km → gana la fecha.
    expect(nextLimit({ nextDate: '2026-03-02', nextMileage: 31_000 }, 30_000, 10, now)?.by).toBe('date');
  });
  it('consumo con repostajes parciales y coste de propiedad', () => {
    const r = (p: Partial<VehicleRecord>) => ({ id: Math.random().toString(), vehicleId: 'v', kind: 'fuel', date: '2026-01-01', createdAt: '', updatedAt: '', ...p }) as VehicleRecord;
    const recs = [r({ mileage: 1000, liters: 40, fullTank: true }), r({ mileage: 1300, liters: 10, fullTank: false }), r({ mileage: 1500, liters: 25, fullTank: true, cost: 5000 })];
    expect(consumptionSeries(recs)[0].l100).toBe(7); // (10 + 25) / 500 km
    const own = ownershipCost({ purchasePrice: 2_000_000, currentValue: 1_500_000 }, [...recs, r({ kind: 'modification', cost: 90_000, planned: true })]);
    expect(own.depreciation).toBe(500_000);
    expect(own.running).toBe(5000); // la modificación planificada no cuenta
  });
});

describe('automatizaciones', () => {
  it('condiciones y variables de texto', () => {
    expect(checkConditions([{ field: 'category', op: 'eq', value: 'nómina' }], { category: 'Nómina' })).toBe(true);
    expect(checkConditions([{ field: 'amount', op: 'gt', value: '1000' }], { amount: 500 })).toBe(false);
    expect(checkConditions([{ field: 'date', op: 'withinDays', value: '3' }], { date: '2026-01-03' }, '2026-01-01')).toBe(true);
    expect(fillText('Pagar {title}', { title: 'Luz' })).toBe('Pagar Luz');
  });
  it('stock bajo → lista de la compra, sin duplicar en ejecuciones repetidas', async () => {
    const a = await installTemplate('stock-shopping');
    await db.automations.update(a!.id, { enabled: 1 });
    await createRecord('inventory', { name: 'Leche', quantity: 1, minQuantity: 2, category: 'Despensa' });
    expect(await runScheduledAutomations()).toBe(1);
    expect(await runScheduledAutomations()).toBe(0);
    const items = await db.shoppingItems.toArray();
    expect(items.map((i) => i.name)).toEqual(['Leche']);
    expect(await db.automationRuns.count()).toBe(1);
  });
  it('nómina → propuesta de aportación (nunca mueve dinero) y no reacciona a sus propios registros', async () => {
    const a = await installTemplate('salary-savings');
    await db.automations.update(a!.id, { enabled: 1 });
    const acc = await account();
    const tx = await createRecord('transactions', { type: 'income', title: 'Nómina', amount: 200_000, date: '2026-01-31', category: 'Nómina', accountId: acc, payerId: ME, personId: ME });
    await _internal.onEvent('income.created', { table: 'transactions', record: tx as unknown as Record<string, unknown> });
    const [p] = await db.proposals.toArray();
    expect(p).toMatchObject({ kind: 'contribution', status: 'pending' });
    expect(p.data.amount).toBe(20_000);
    expect(await db.savingsMovements.count()).toBe(0);
    // Mismo evento otra vez: no se duplica.
    await _internal.onEvent('income.created', { table: 'transactions', record: tx as unknown as Record<string, unknown> });
    expect(await db.proposals.count()).toBe(1);
    // Un registro creado por la propia automatización no vuelve a disparar reglas.
    await _internal.onEvent('record.created', { table: 'proposals', record: p as unknown as Record<string, unknown> });
    expect(await db.automationRuns.count()).toBe(1);
  });
  it('los eventos reales llegan al motor sin bloquear la transacción de quien los emite', async () => {
    const { startAutomationEngine } = await import('@/services/automations/run');
    startAutomationEngine();
    await db.automations.add({ id: 'r', name: 'Tarea → nota', trigger: 'task.completed', conditions: [], actions: [{ kind: 'note', text: 'Hecho: {title}' }], enabled: 1, createdAt: '', updatedAt: '' });
    const t = (await createRecord('tasks', { title: 'Regar', status: 'pending', priority: 'medium' })) as Task;
    const { completeTask } = await import('@/services/recurring');
    await completeTask(t);
    await wait(80);
    expect((await db.notes.toArray()).map((n) => n.title)).toEqual(['Hecho: Regar']);
  });
});

describe('CSV', () => {
  it('lee comillas, separador «;» e importes en formato español', () => {
    const rows = parseCSV('Fecha;Concepto;Importe\n31/12/2026;"Cena; con ""amigos""";-1.234,56\n');
    expect(rows).toEqual([['Fecha', 'Concepto', 'Importe'], ['31/12/2026', 'Cena; con "amigos"', '-1.234,56']]);
    expect(parseAmount('-1.234,56 €')).toBe(-123_456);
    expect(parseAmount('1,234.56')).toBe(123_456);
    expect(parseDateCell('31/12/26')).toBe('2026-12-31');
    expect(parseDateCell('2026-13-01')).toBeNull();
    expect(parseDateCell('31/02/2026')).toBeNull();
    expect(toCSV([{ title: 'a;b', amount: 1250 }])).toContain('"a;b";12.50');
  });
  it('importa movimientos con validación y detección de duplicados', async () => {
    await account();
    await createRecord('transactions', { type: 'expense', title: 'Super', amount: 4550, date: '2026-01-02', category: 'Alimentación', payerId: ME, personId: ME });
    const target = IMPORT_TARGETS.find((t) => t.table === 'transactions')!;
    const rows = parseCSV('fecha,concepto,importe\n02/01/2026,Super,-45.50\n03/01/2026,Nómina,2000\nmal,Algo,10\n');
    const map = autoMap(target, rows[0]);
    expect(map).toEqual({ date: 0, title: 1, amount: 2 });
    const prepared = await prepareImport(target, rows, map);
    expect(prepared.map((r) => [r.duplicate, r.errors.length])).toEqual([[true, 0], [false, 0], [false, 1]]);
    expect(await commitImport(target, prepared, { skipDuplicates: true })).toBe(1);
    const income = await db.transactions.where('type').equals('income').toArray();
    expect(income).toHaveLength(1);
    expect(income[0]).toMatchObject({ amount: 200_000, title: 'Nómina' });
  });
});

describe('plantillas y buscador', () => {
  it('un proyecto guardado como plantilla se recrea con fases y tareas', async () => {
    const p = await createRecord('projects', { name: 'Mudanza', status: 'in_progress', icon: '📦' });
    const f = await createRecord('projectPhases', { projectId: p.id, title: 'Embalar', kind: 'phase', done: 1, order: 0 });
    await createRecord('tasks', { title: 'Cajas', status: 'completed', priority: 'medium', projectId: p.id, phaseId: f.id });
    const tpl = await saveProjectTemplate(p.id, 'Mudanza tipo');
    const r = await applyTemplate(tpl!, { name: 'Mudanza 2' });
    expect(r.count).toBe(1);
    const copy = (await db.projects.toArray()).find((x) => x.name === 'Mudanza 2')!;
    expect(copy.status).toBe('planning');
    const tasks = await db.tasks.where('projectId').equals(copy.id).toArray();
    expect(tasks.map((t) => [t.title, t.status])).toEqual([['Cajas', 'pending']]);
  });
  it('busca por importe, en módulos nuevos y por etiqueta; lo de la papelera no aparece', async () => {
    expect(parseAmountQuery('45,90 €')).toBe(4590);
    expect(parseAmountQuery('hola')).toBeNull();
    await createRecord('transactions', { type: 'expense', title: 'Zapatillas', amount: 4590, date: '2026-01-02', category: 'Ropa', payerId: ME, personId: ME });
    const h = await createRecord('habits', { name: 'Meditar', color: '#000', startDate: '2026-01-01', type: 'check', frequency: 'daily', status: 'active' });
    const tag = await createRecord('tags', { name: 'Calma', nameKey: 'calma', color: '#000' });
    await db.tagLinks.add({ id: 'tl', tagId: tag.id, table: 'habits', recordId: h.id, createdAt: '' });
    expect((await globalSearch('45,90')).find((g) => g.key === 'amount')?.hits[0].title).toBe('Zapatillas');
    expect((await globalSearch('medit')).find((g) => g.key === 'habits')?.hits).toHaveLength(1);
    expect((await globalSearch('#calma')).find((g) => g.key === 'tags')?.hits[0].title).toContain('Meditar');
    await moveToTrash('habits', await removeRecords('habits', [h.id]));
    expect((await globalSearch('medit')).find((g) => g.key === 'habits')).toBeUndefined();
  });
});
