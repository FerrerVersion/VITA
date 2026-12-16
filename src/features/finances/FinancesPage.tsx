import { useEffect, useMemo, useState } from 'react';
import { db } from '@/database/db';
import { useNavigate, useSearchParams } from 'react-router';
import { addMonths, format, subMonths } from 'date-fns';
import { motion } from 'motion/react';
import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronLeft, ChevronRight, HandCoins, Plus, PiggyBank, Scale, Users, Wallet,
} from 'lucide-react';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { Menu } from '@/components/ui/Menu';
import { openForm } from '@/components/shared/formStore';
import { expenseDef, incomeDef } from './def';
import { openAccountForm, openMovement, openSharedExpense, openTransferForm } from './dialogs';
import { AccountCard, AnimatedMoney } from './components';
import { MovementList } from './MovementList';
import { SharedTab } from './SharedTab';
import { Analysis } from './Analysis';
import { personalScope, useFinanceData, type FinanceData } from './data';
import { newMovementItems } from './actions';
import { MiniMovements } from './MiniMovements';
import { FinanceHub } from '@/features/finance2/FinanceHub';
import { ScopeFilter, applyScope, type Scope } from '@/features/finance2/ScopeFilter';
import { totalBalance } from '@/services/accounts';
import { summarize, summarizeAccounts } from '@/services/finance';
import { MODULE_BY_KEY } from '@/constants/modules';
import { usePrefs } from '@/hooks/usePrefs';
import { capitalize, fmt } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';

type Tab = 'summary' | 'accounts' | 'movements' | 'shared' | 'analysis';
const TABS: { value: Tab; label: string }[] = [
  { value: 'summary', label: 'Resumen' },
  { value: 'accounts', label: 'Cuentas' },
  { value: 'movements', label: 'Movimientos' },
  { value: 'shared', label: 'Compartidos' },
  { value: 'analysis', label: 'Análisis' },
];

function delta(cur: number, prev: number) {
  if (!prev) return null;
  const d = Math.round(((cur - prev) / Math.abs(prev)) * 100);
  return `${d >= 0 ? '+' : ''}${d}% vs mes anterior`;
}

export default function FinancesPage() {
  const meta = MODULE_BY_KEY.finances;
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'summary') as Tab;
  const setTab = (t: Tab) => setParams((p) => {
    const n = new URLSearchParams(p);
    if (t === 'summary') n.delete('tab');
    else n.set('tab', t);
    return n;
  }, { replace: true });
  const [month, setMonth] = useState(new Date());
  const data = useFinanceData();
  // Abrir un movimiento concreto (enlaces desde Inicio o la búsqueda).
  const openId = params.get('open');
  useEffect(() => {
    if (!openId) return;
    db.transactions.get(openId).then((t) => t && openMovement(t));
    setParams((p) => {
      const n = new URLSearchParams(p);
      n.delete('open');
      return n;
    }, { replace: true });
  }, [openId, setParams]);

  return (
    <Page wide>
      <PageHeader
        title="Economía"
        subtitle="Cuentas, movimientos y gastos compartidos, al día"
        icon={meta.icon}
        color={meta.color}
        actions={
          <>
            <Button variant="secondary" icon={ArrowDownLeft} onClick={() => openForm(incomeDef)} className="hidden sm:inline-flex">Ingreso</Button>
            <Button variant="primary" icon={Plus} onClick={() => openForm(expenseDef)}>Gasto</Button>
            <Menu label="Más movimientos" items={[...newMovementItems(), 'divider', { label: 'Nueva cuenta', icon: Wallet, onSelect: () => openAccountForm() }]} />
          </>
        }
      />

      <Segmented<Tab> value={tab} onChange={setTab} className="mb-5" layoutId="finance-tabs" options={TABS} />

      {data && (
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
          {tab === 'summary' && <Summary data={data} month={month} setMonth={setMonth} onTab={setTab} />}
          {tab === 'accounts' && <AccountsTab data={data} />}
          {tab === 'movements' && <MovementsTab data={data} month={month} setMonth={setMonth} />}
          {tab === 'shared' && <SharedTab data={data} />}
          {tab === 'analysis' && <Analysis data={data} />}
        </motion.div>
      )}
    </Page>
  );
}

function MonthNav({ month, setMonth }: { month: Date; setMonth: (fn: (d: Date) => Date) => void }) {
  const key = format(month, 'yyyy-MM');
  return (
    <div className="flex min-w-0 items-center gap-1">
      <IconButton icon={ChevronLeft} label="Mes anterior" onClick={() => setMonth((m) => subMonths(m, 1))} />
      <h2 className="min-w-0 flex-1 truncate text-center text-base font-bold sm:min-w-[150px] sm:text-lg">{capitalize(fmt(month, 'MMMM yyyy'))}</h2>
      <IconButton icon={ChevronRight} label="Mes siguiente" onClick={() => setMonth((m) => addMonths(m, 1))} />
      {key !== format(new Date(), 'yyyy-MM') && <Button size="sm" variant="ghost" onClick={() => setMonth(() => new Date())}>Hoy</Button>}
    </div>
  );
}

// ——— Resumen ———

function Summary({ data, month, setMonth, onTab }: { data: FinanceData; month: Date; setMonth: (fn: (d: Date) => Date) => void; onTab: (t: Tab) => void }) {
  const nav = useNavigate();
  const currency = usePrefs((s) => s.currency);
  const [filter, setFilter] = useState<Scope>({ kind: 'all' });
  const scope = filter.kind === 'all' ? personalScope(data) : applyScope(data, filter);
  const sum = filter.kind === 'all' ? summarize : summarizeAccounts;
  const key = format(month, 'yyyy-MM');
  const prevKey = format(subMonths(month, 1), 'yyyy-MM');
  const s = sum(scope.filter((t) => t.date.startsWith(key)));
  const p = sum(scope.filter((t) => t.date.startsWith(prevKey)));
  const active = data.accounts.filter((a) => !a.archived);
  const { total, excludedOtherCurrency } = totalBalance(active, data.balances, currency);
  const included = active.filter((a) => a.includeInTotal && a.currency === currency).length;
  const savingsAccounts = active.filter((a) => a.type === 'savings');
  const saved = savingsAccounts.reduce((acc, a) => acc + (a.currency === currency ? (data.balances.get(a.id) ?? 0) : 0), 0);
  const recent = [...data.txs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 7);

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl bg-ink p-5 text-bg shadow-lift sm:p-6">
        <span aria-hidden className="absolute -top-24 -right-16 size-64 rounded-full bg-accent/30 blur-2xl" />
        <span aria-hidden className="absolute -bottom-24 left-10 size-52 rounded-full bg-sky/20 blur-2xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wider uppercase opacity-70">Saldo total</p>
            <AnimatedMoney value={total} currency={currency} className="block truncate text-[38px] leading-tight font-bold tracking-tight sm:text-[46px]" />
            <p className="text-sm opacity-70">
              {included} {included === 1 ? 'cuenta incluida' : 'cuentas incluidas'}
              {excludedOtherCurrency ? ` · ${excludedOtherCurrency} en otra moneda` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <QuickAction icon={ArrowUpRight} label="Gasto" onClick={() => openForm(expenseDef)} />
            <QuickAction icon={ArrowDownLeft} label="Ingreso" onClick={() => openForm(incomeDef)} />
            <QuickAction icon={ArrowLeftRight} label="Transferir" onClick={() => openTransferForm()} />
            <QuickAction icon={Users} label="Compartido" onClick={() => openSharedExpense()} />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <MonthNav month={month} setMonth={setMonth} />
        <ScopeFilter data={data} value={filter} onChange={setFilter} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Stat label="Ingresos" icon={ArrowDownLeft} color="var(--success)" value={formatMoney(s.income)} hint={delta(s.income, p.income) ?? undefined} />
        <Stat label="Gastos" icon={ArrowUpRight} color="var(--danger)" value={formatMoney(s.expense)} hint={delta(s.expense, p.expense) ?? undefined} />
        <Stat label="Balance mensual" icon={Scale} color="var(--sky)" value={<span className={s.balance < 0 ? 'text-danger' : ''}>{formatMoney(s.balance)}</span>} hint={`Mes anterior: ${formatMoney(p.balance)}`} />
        <Stat label="Ahorro" icon={PiggyBank} color="var(--accent)" value={`${s.savingsRate}%`} hint={savingsAccounts.length ? `${formatMoney(saved)} en cuentas de ahorro` : s.income ? 'de los ingresos del mes' : 'Sin ingresos este mes'} />
        <Stat label="Debes" icon={HandCoins} color="var(--danger)" value={formatMoney(data.position.iOwe)} hint="Deudas pendientes" />
        <Stat label="Te deben" icon={HandCoins} color="var(--success)" value={formatMoney(data.position.owedToMe)} hint="Pendiente de recibir" />
      </div>

      <FinanceHub />

      <div className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
        <section className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">Tus cuentas</h3>
            <Button size="sm" variant="ghost" onClick={() => onTab('accounts')}>Ver todas</Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {active.slice(0, 4).map((a) => (
              <AccountCard key={a.id} account={a} balance={data.balances.get(a.id) ?? 0} compact onClick={() => nav(`/economia/cuentas/${a.id}`)} />
            ))}
            <NewAccountTile compact />
          </div>
        </section>
        <section className="card min-w-0 p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-bold">Últimos movimientos</h3>
            <Button size="sm" variant="ghost" onClick={() => onTab('movements')}>Ver todos</Button>
          </div>
          {recent.length ? <MiniMovements items={recent} data={data} /> : <p className="py-8 text-center text-sm text-muted">Aún no hay movimientos.</p>}
        </section>
      </div>
    </div>
  );
}

function QuickAction({ icon: Icon, label, onClick }: { icon: typeof Plus; label: string; onClick: () => void }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={onClick} className="flex flex-col items-center gap-1 text-[11px] font-semibold">
      <span className="flex size-11 items-center justify-center rounded-2xl bg-bg/15 backdrop-blur transition-colors hover:bg-bg/25"><Icon size={19} /></span>
      {label}
    </motion.button>
  );
}

function NewAccountTile({ compact }: { compact?: boolean }) {
  return (
    <motion.button
      type="button"
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      onClick={() => openAccountForm()}
      className={cn('flex w-full flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-line-strong p-4 text-sm font-semibold text-muted transition-colors hover:border-accent hover:text-accent-ink', compact ? 'min-h-[150px]' : 'min-h-[188px]')}
    >
      <span className="flex size-11 items-center justify-center rounded-2xl bg-surface-2"><Plus size={20} /></span>
      Nueva cuenta
    </motion.button>
  );
}

// ——— Cuentas ———

function AccountsTab({ data }: { data: FinanceData }) {
  const nav = useNavigate();
  const [showArchived, setShowArchived] = useState(false);
  const key = format(new Date(), 'yyyy-MM');
  const monthly = useMemo(() => {
    const m = new Map<string, { income: number; expense: number }>();
    for (const a of data.accounts) m.set(a.id, summarizeAccounts(data.txs.filter((t) => t.accountId === a.id && t.date.startsWith(key))));
    return m;
  }, [data, key]);
  const archived = data.accounts.filter((a) => a.archived);
  const list = data.accounts.filter((a) => showArchived || !a.archived);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">{data.accounts.length - archived.length === 1 ? '1 cuenta activa' : `${data.accounts.length - archived.length} cuentas activas`} · ingresos y gastos de este mes</p>
        <div className="flex gap-2">
          {archived.length > 0 && <Button size="sm" variant={showArchived ? 'soft' : 'ghost'} onClick={() => setShowArchived((v) => !v)}>{showArchived ? 'Ocultar archivadas' : `Archivadas (${archived.length})`}</Button>}
          <Button size="sm" variant="primary" icon={Plus} onClick={() => openAccountForm()}>Nueva cuenta</Button>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((a, i) => (
          <motion.div key={a.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.04, 0.3) }}>
            <AccountCard account={a} balance={data.balances.get(a.id) ?? 0} income={monthly.get(a.id)?.income} expense={monthly.get(a.id)?.expense} onClick={() => nav(`/economia/cuentas/${a.id}`)} />
          </motion.div>
        ))}
        <NewAccountTile />
      </div>
    </div>
  );
}

// ——— Movimientos ———

function MovementsTab({ data, month, setMonth }: { data: FinanceData; month: Date; setMonth: (fn: (d: Date) => Date) => void }) {
  const [allTime, setAllTime] = useState(false);
  const key = format(month, 'yyyy-MM');
  const items = useMemo(() => (allTime ? data.txs : data.txs.filter((t) => t.date.startsWith(key))), [data.txs, allTime, key]);
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {!allTime ? <MonthNav month={month} setMonth={setMonth} /> : <h2 className="text-lg font-bold">Todo el historial</h2>}
        <Button size="sm" variant={allTime ? 'soft' : 'ghost'} onClick={() => setAllTime((a) => !a)}>{allTime ? 'Ver por meses' : 'Ver todo el historial'}</Button>
      </div>
      <MovementList items={items} data={data} empty={{ title: allTime ? 'Sin movimientos' : 'Sin movimientos este mes', description: 'Registra gastos, ingresos, transferencias o aportaciones.' }} />
    </>
  );
}
