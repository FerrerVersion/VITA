import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, startOfYear, subMonths } from 'date-fns';
import { Archive, ArchiveRestore, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, HandCoins, Pencil, PiggyBank, Plus, Star, Target, Trash2, Wallet } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Field, Segmented, Select } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { Menu } from '@/components/ui/Menu';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/Progress';
import { ChartCard, DonutChart, TrendChart } from '@/components/ui/Charts';
import { toast } from '@/components/ui/Toast';
import { openForm } from '@/components/shared/formStore';
import { AccountCard, holderNames } from './components';
import { openAccountForm, openContributionForm, openTransferForm } from './dialogs';
import { MovementList } from './MovementList';
import { ContributionBars } from './SharedTab';
import { newMovementItems } from './actions';
import { expenseDef, incomeDef } from './def';
import { useFinanceData } from './data';
import { ACCOUNT_TYPE_BY_VALUE, balanceSeries, contributionsByPerson, deleteAccount, setAccountArchived, setDefaultAccount } from '@/services/accounts';
import { budgetSpent, byCategory, summarizeAccounts } from '@/services/finance';
import { usePeople } from '@/services/people';
import { formatDate, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import type { Account } from '@/types/entities';

type Period = 'month' | '3m' | 'year' | 'all';

export default function AccountDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const data = useFinanceData();
  const { name } = usePeople();
  const [period, setPeriod] = useState<Period>('month');
  const [deleting, setDeleting] = useState(false);
  const related = useLiveQuery(async () => ({
    budgets: await db.budgets.where('accountId').equals(id).toArray(),
    goals: await db.goals.where('accountId').equals(id).toArray(),
    savings: await db.savings.where('accountId').equals(id).toArray(),
    savingsMoves: await db.savingsMovements.toArray(),
  }), [id]);

  const account = data?.accMap.get(id);
  const own = useMemo(() => (data ? data.txs.filter((t) => t.accountId === id) : []), [data, id]);
  const from = useMemo(() => {
    const now = new Date();
    if (period === 'month') return format(now, 'yyyy-MM-01');
    if (period === '3m') return format(subMonths(now, 2), 'yyyy-MM-01');
    if (period === 'year') return format(startOfYear(now), 'yyyy-MM-dd');
    return '0000-01-01';
  }, [period]);
  const inPeriod = useMemo(() => own.filter((t) => t.date >= from && t.date <= todayISO().slice(0, 4) + '-12-31'), [own, from]);

  if (!data) return null;
  if (!account) {
    return (
      <Page>
        <PageHeader title="Cuenta" back="/economia?tab=accounts" />
        <EmptyState icon={Wallet} title="Esta cuenta ya no existe" description="Puede que se haya eliminado." action={<Link to="/economia?tab=accounts"><Button variant="primary">Ver cuentas</Button></Link>} />
      </Page>
    );
  }

  const balance = data.balances.get(account.id) ?? 0;
  const s = summarizeAccounts(inPeriod);
  const contributions = inPeriod.filter((t) => t.type === 'contribution').reduce((a, t) => a + t.amount, 0);
  const cats = byCategory(inPeriod, 'expense', true);
  const series = balanceSeries([account], data.txs, period === 'all' || period === 'year' ? 12 : 6);
  const contrib = contributionsByPerson(account, data.txs);
  const T = ACCOUNT_TYPE_BY_VALUE[account.type];
  const cur = account.currency;
  const holderIds = account.holders.map((h) => h.personId);

  return (
    <Page wide>
      <PageHeader
        title={account.name}
        subtitle={account.description || `${T.label} · ${holderNames(holderIds, name)}`}
        back="/economia?tab=accounts"
        actions={
          <>
            <Button variant="secondary" icon={Pencil} onClick={() => openAccountForm(account)} className="hidden sm:inline-flex">Editar cuenta</Button>
            <Menu
              items={[
                { label: 'Editar cuenta', icon: Pencil, onSelect: () => openAccountForm(account) },
                { label: 'Usar por defecto', icon: Star, hidden: !!account.isDefault || !!account.archived, onSelect: () => setDefaultAccount(account.id).then(() => toast.success('Cuenta por defecto actualizada')) },
                account.archived
                  ? { label: 'Desarchivar', icon: ArchiveRestore, onSelect: () => setAccountArchived(account.id, false) }
                  : { label: 'Archivar', icon: Archive, onSelect: () => setAccountArchived(account.id, true).then(() => toast.success('Cuenta archivada: su historial se conserva')) },
                'divider',
                { label: 'Eliminar cuenta', icon: Trash2, danger: true, onSelect: () => setDeleting(true) },
              ]}
            />
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,400px)_1fr]">
        <div className="space-y-4">
          <AccountCard account={account} balance={balance} income={s.income} expense={s.expense} />
          <div className="grid grid-cols-5 gap-1.5">
            <Quick icon={ArrowDownLeft} label="Ingreso" color="#36A269" onClick={() => openForm(incomeDef, { accountId: account.id })} />
            <Quick icon={ArrowUpRight} label="Gasto" color="#D65C5C" onClick={() => openForm(expenseDef, { accountId: account.id })} />
            <Quick icon={ArrowLeftRight} label="Transferir" color="#8298C5" onClick={() => openTransferForm({ fromAccountId: account.id })} />
            <Quick icon={HandCoins} label="Aportación" color="#6E9E7A" onClick={() => openContributionForm({ toAccountId: account.id })} />
            <Quick icon={Pencil} label="Editar" color="#7D877F" onClick={() => openAccountForm(account)} />
          </div>
          <div className="card p-4 text-sm">
            <h3 className="mb-2 font-bold">Datos de la cuenta</h3>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
              <dt className="text-muted">Tipo</dt><dd className="text-right font-semibold">{T.label}</dd>
              <dt className="text-muted">Moneda</dt><dd className="text-right font-semibold">{cur}</dd>
              <dt className="text-muted">Saldo inicial</dt><dd className="text-right font-semibold tabular">{formatMoney(account.initialBalance, cur)}</dd>
              <dt className="text-muted">Creada</dt><dd className="text-right font-semibold">{formatDate(account.openedAt)}</dd>
              <dt className="text-muted">Balance general</dt><dd className="text-right font-semibold">{account.includeInTotal ? 'Incluida' : 'Excluida'}</dd>
              <dt className="text-muted">Titulares</dt><dd className="text-right font-semibold">{account.holders.map((h) => `${name(h.personId)}${account.holders.length > 1 ? ` ${h.share} %` : ''}`).join(' · ')}</dd>
            </dl>
          </div>
          {(account.holders.length > 1 || contrib.total > 0) && (
            <div className="card p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-bold">Aportaciones por titular</h3>
                <span className="text-sm font-bold tabular">{formatMoney(contrib.total, cur)}</span>
              </div>
              <ContributionBars account={account} data={contrib} />
              <dl className="mt-3 grid grid-cols-2 gap-y-1 border-t border-line pt-3 text-sm">
                <dt className="text-muted">Gastos de la cuenta</dt><dd className="text-right font-semibold tabular">{formatMoney(own.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0), cur)}</dd>
                <dt className="text-muted">Retiradas</dt><dd className="text-right font-semibold tabular">{formatMoney(own.filter((t) => t.type === 'withdrawal').reduce((a, t) => a + t.amount, 0), cur)}</dd>
                <dt className="text-muted">Saldo disponible</dt><dd className="text-right font-bold tabular">{formatMoney(balance, cur)}</dd>
              </dl>
            </div>
          )}
          <RelatedCard account={account} related={related} txs={data.txs} />
        </div>

        <div className="min-w-0 space-y-4">
          <Segmented<Period> value={period} onChange={setPeriod} layoutId="acc-period" options={[{ value: 'month', label: 'Este mes' }, { value: '3m', label: '3 meses' }, { value: 'year', label: 'Este año' }, { value: 'all', label: 'Todo' }]} />
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat label="Ingresos" icon={ArrowDownLeft} color="var(--success)" value={formatMoney(s.income, cur)} />
            <Stat label="Gastos" icon={ArrowUpRight} color="var(--danger)" value={formatMoney(s.expense, cur)} />
            <Stat label="Balance" icon={Wallet} color="var(--sky)" value={<span className={s.balance < 0 ? 'text-danger' : ''}>{formatMoney(s.balance, cur)}</span>} />
            <Stat label="Aportaciones" icon={HandCoins} color="var(--accent)" value={formatMoney(contributions, cur)} />
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <ChartCard title="Evolución del saldo">
              <TrendChart money area data={series} lines={[{ key: 'balance', name: 'Saldo', color: account.color }]} />
            </ChartCard>
            <ChartCard title="Gastos por categoría" empty={!cats.length}>
              <DonutChart money data={cats} />
            </ChartCard>
          </div>
          <div className="flex items-center justify-between">
            <h3 className="font-bold">Movimientos</h3>
            <Menu label="Añadir movimiento" items={newMovementItems(account.id)} trigger={(open) => <Button size="sm" variant="soft" icon={Plus} onClick={open}>Añadir</Button>} />
          </div>
          <MovementList items={inPeriod} data={data} accountScope={account.id} empty={{ title: 'Sin movimientos en este periodo', description: 'Añade ingresos, gastos, transferencias o aportaciones a esta cuenta.' }} />
        </div>
      </div>

      <DeleteAccountDialog account={deleting ? account : null} others={data.accounts.filter((a) => a.id !== account.id && !a.archived)} movements={own.length} onClose={() => setDeleting(false)} onDeleted={() => nav('/economia?tab=accounts', { replace: true })} />
    </Page>
  );
}

function Quick({ icon: Icon, label, color, onClick }: { icon: typeof Plus; label: string; color: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-w-0 flex-col items-center gap-1 rounded-2xl p-1.5 text-[11px] font-semibold text-ink-2 transition-colors hover:bg-surface-2">
      <span className="flex size-11 items-center justify-center rounded-2xl" style={{ background: `color-mix(in oklab, ${color} 16%, transparent)`, color }}><Icon size={19} /></span>
      <span className="w-full truncate text-center">{label}</span>
    </button>
  );
}

function RelatedCard({ account, related, txs }: { account: Account; related: { budgets: import('@/types/entities').Budget[]; goals: import('@/types/entities').Goal[]; savings: import('@/types/entities').Savings[]; savingsMoves: import('@/types/entities').SavingsMovement[] } | undefined; txs: import('@/types/entities').Transaction[] }) {
  if (!related) return null;
  const { budgets, goals, savings, savingsMoves } = related;
  if (!budgets.length && !goals.length && !savings.length)
    return <p className="px-1 text-xs text-muted">Puedes vincular presupuestos, objetivos y huchas a esta cuenta desde sus formularios.</p>;
  return (
    <div className="card space-y-3 p-4">
      <h3 className="font-bold">Vinculado a esta cuenta</h3>
      {budgets.map((b) => {
        const spent = budgetSpent(b, txs);
        return (
          <Link key={b.id} to="/presupuestos" className="block">
            <div className="mb-1 flex justify-between gap-2 text-sm"><span className="truncate font-semibold">{b.name}</span><span className="shrink-0 tabular">{formatMoney(spent, account.currency)} / {formatMoney(b.amount, account.currency)}</span></div>
            <ProgressBar value={b.amount ? (spent / b.amount) * 100 : 0} showOver color={account.color} height={6} />
          </Link>
        );
      })}
      {goals.map((g) => (
        <Link key={g.id} to={`/objetivos/${g.id}`} className="flex items-center gap-2 text-sm">
          <Target size={15} className="shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate font-semibold">{g.title}</span><span className="shrink-0 text-muted">{g.progress ?? 0} %</span>
        </Link>
      ))}
      {savings.map((sv) => {
        const saved = savingsMoves.filter((m) => m.savingsId === sv.id).reduce((a, m) => a + (m.type === 'deposit' ? m.amount : -m.amount), 0);
        return (
          <Link key={sv.id} to={`/huchas/${sv.id}`} className="block">
            <div className="mb-1 flex items-center gap-2 text-sm"><PiggyBank size={15} className="shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate font-semibold">{sv.name}</span><span className="shrink-0 tabular">{formatMoney(saved, account.currency)} / {formatMoney(sv.target, account.currency)}</span></div>
            <ProgressBar value={sv.target ? (saved / sv.target) * 100 : 0} color={sv.color ?? account.color} height={6} />
          </Link>
        );
      })}
    </div>
  );
}

function DeleteAccountDialog({ account, others, movements, onClose, onDeleted }: { account: Account | null; others: Account[]; movements: number; onClose: () => void; onDeleted: () => void }) {
  const [mode, setMode] = useState<'move' | 'delete'>(others.length ? 'move' : 'delete');
  const [target, setTarget] = useState('');
  const moveTo = target || others[0]?.id;
  const run = async () => {
    if (!account) return;
    await deleteAccount(account.id, mode === 'move' ? moveTo : undefined);
    toast.success('Cuenta eliminada');
    onClose();
    onDeleted();
  };
  return (
    <Modal
      open={!!account}
      onClose={onClose}
      title="Eliminar cuenta"
      description={movements ? `«${account?.name}» tiene ${movements} movimientos. Si solo quieres dejar de verla, archívala: se conserva todo el historial.` : `¿Eliminar «${account?.name}»?`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="danger" icon={Trash2} onClick={run}>Eliminar cuenta</Button></>}
    >
      {movements > 0 && (
        <div className="space-y-3">
          <Segmented value={mode} onChange={setMode} options={[...(others.length ? [{ value: 'move' as const, label: 'Mover movimientos' }] : []), { value: 'delete' as const, label: 'Eliminar movimientos' }]} />
          {mode === 'move' ? (
            <Field label="Mover sus movimientos a" htmlFor="del-target">
              <Select id="del-target" value={moveTo} onChange={(e) => setTarget(e.target.value)} options={others.map((a) => ({ value: a.id, label: a.name }))} />
            </Field>
          ) : (
            <p className="rounded-xl bg-[color-mix(in_oklab,var(--danger)_12%,transparent)] px-3 py-2 text-sm text-danger">Se eliminarán sus movimientos y también la otra parte de sus transferencias. Esta acción no se puede deshacer.</p>
          )}
        </div>
      )}
    </Modal>
  );
}
