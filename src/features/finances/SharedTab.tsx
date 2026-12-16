import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ChevronDown, HandCoins, Plus, Scale, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Avatar } from '@/components/ui/Media';
import { ProgressBar } from '@/components/ui/Progress';
import { openContributionForm, openSettlementForm, openSharedExpense } from './dialogs';
import { AccountIcon } from '@/components/shared/AccountPicker';
import { HolderAvatars } from './components';
import type { FinanceData } from './data';
import { contributionsByPerson } from '@/services/accounts';
import { usePeople } from '@/services/people';
import { formatDate } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';

export function SharedTab({ data }: { data: FinanceData }) {
  const { get, name } = usePeople();
  const nav = useNavigate();
  const [openDebt, setOpenDebt] = useState<string | null>(null);
  const pending = data.debts.filter((d) => d.amount > 0);
  const shared = data.txs.filter((t) => t.shared).sort((a, b) => b.date.localeCompare(a.date));
  const settlements = [...data.settlements].sort((a, b) => b.date.localeCompare(a.date));
  const sharedAccounts = data.accounts.filter((a) => !a.archived && a.holders.length > 1);
  const txById = new Map(data.txs.map((t) => [t.id, t]));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card p-4 lg:col-span-2">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold">Deudas pendientes</h3>
            <p className="text-xs text-muted">Calculadas a partir de los gastos compartidos y las liquidaciones</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="soft" icon={HandCoins} onClick={() => openSettlementForm()}>Registrar liquidación</Button>
            <Button size="sm" variant="primary" icon={Plus} onClick={() => openSharedExpense()}>Gasto compartido</Button>
          </div>
        </div>
        {pending.length === 0 ? (
          <EmptyState compact icon={Scale} title="Todo en orden" description="Nadie debe nada a nadie." />
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {pending.map((d) => {
              const k = `${d.fromId}>${d.toId}`;
              const from = get(d.fromId);
              const to = get(d.toId);
              const expanded = openDebt === k;
              return (
                <li key={k} className="rounded-2xl bg-surface-2 p-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar photoId={from?.photoId} name={from?.name ?? '?'} emoji={from?.emoji} color={from?.color} size={34} />
                    <ArrowRight size={14} className="shrink-0 text-muted" />
                    <Avatar photoId={to?.photoId} name={to?.name ?? '?'} emoji={to?.emoji} color={to?.color} size={34} />
                    <div className="min-w-0 flex-1 pl-1">
                      <p className="text-sm leading-snug break-words"><b>{name(d.fromId)}</b> debe a <b>{name(d.toId)}</b></p>
                      <p className="text-lg font-bold text-accent-ink tabular">{formatMoney(d.amount)}</p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => openSettlementForm({ fromId: d.fromId, toId: d.toId, amount: d.amount })}>Liquidar</Button>
                  </div>
                  <ProgressBar value={d.generated ? Math.min(100, (d.settled / d.generated) * 100) : 0} className="mt-2" height={5} color="var(--success)" />
                  <button type="button" onClick={() => setOpenDebt(expanded ? null : k)} aria-expanded={expanded} className="mt-1.5 flex w-full items-center justify-between text-xs text-muted">
                    <span>Generado {formatMoney(d.generated)} · liquidado {formatMoney(d.settled)}</span>
                    <ChevronDown size={14} className={cn('transition-transform', expanded && 'rotate-180')} />
                  </button>
                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden text-xs">
                        {d.expenseIds.map((id) => {
                          const t = txById.get(id);
                          if (!t) return null;
                          return (
                            <li key={id}>
                              <button type="button" onClick={() => openSharedExpense(t)} className="flex w-full justify-between gap-2 border-t border-line py-1.5 text-left">
                                <span className="truncate">{t.title} · {formatDate(t.date)}</span>
                                <span className="shrink-0 tabular">{formatMoney(t.amount)}</span>
                              </button>
                            </li>
                          );
                        })}
                        {d.settlementIds.map((id) => {
                          const s = data.settlements.find((x) => x.id === id);
                          if (!s) return null;
                          return (
                            <li key={id}>
                              <button type="button" onClick={() => openSettlementForm(s)} className="flex w-full justify-between gap-2 border-t border-line py-1.5 text-left text-success">
                                <span className="truncate">Liquidación · {formatDate(s.date)}</span>
                                <span className="shrink-0 tabular">−{formatMoney(s.amount)}</span>
                              </button>
                            </li>
                          );
                        })}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card p-4">
        <h3 className="mb-3 font-bold">Gastos compartidos</h3>
        {shared.length === 0 ? (
          <EmptyState compact icon={Users} title="Sin gastos compartidos" description="Divide gastos a partes iguales, por porcentajes o por cantidades." />
        ) : (
          <ul className="divide-y divide-line">
            {shared.slice(0, 40).map((t) => {
              const acc = t.accountId ? data.accMap.get(t.accountId) : undefined;
              return (
                <li key={t.id}>
                  <button type="button" onClick={() => openSharedExpense(t)} className="flex w-full min-w-0 items-center gap-3 py-2.5 text-left">
                    <HolderAvatars ids={t.splits?.map((s) => s.personId) ?? []} size={24} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{t.title}</p>
                      <p className="truncate text-xs text-muted">{formatDate(t.date)} · {acc && acc.holders.length > 1 ? `cuenta ${acc.name}` : `pagó ${name(t.payerId)}`} · {t.splits?.length} personas</p>
                    </div>
                    <span className="shrink-0 font-bold tabular">{formatMoney(t.amount)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card p-4">
        <h3 className="mb-3 font-bold">Liquidaciones</h3>
        {settlements.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">Todavía no hay liquidaciones.</p>
        ) : (
          <ul className="divide-y divide-line">
            {settlements.slice(0, 40).map((s) => {
              const tr = s.transferId ? data.transferMap.get(s.transferId) : undefined;
              const accs = [s.fromAccountId, s.toAccountId].map((id) => (id ? data.accMap.get(id)?.name : undefined)).filter(Boolean);
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => openSettlementForm(s)} className="flex w-full min-w-0 items-center gap-3 py-2.5 text-left text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate"><b>{name(s.fromId)}</b> pagó a <b>{name(s.toId)}</b></span>
                      <span className="block truncate text-xs text-muted">{formatDate(s.date)}{tr && accs.length ? ` · ${accs.join(' → ')}` : ''}</span>
                    </span>
                    <span className="shrink-0 font-semibold tabular">{formatMoney(s.amount)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {sharedAccounts.length > 0 && (
        <section className="lg:col-span-2">
          <h3 className="mb-3 font-bold">Aportaciones a cuentas compartidas</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {sharedAccounts.map((a) => {
              const c = contributionsByPerson(a, data.txs);
              return (
                <div key={a.id} className="card p-4">
                  <div className="mb-3 flex min-w-0 items-center gap-3">
                    <AccountIcon account={a} size={36} />
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => nav(`/economia/cuentas/${a.id}`)}>
                      <p className="truncate font-bold">{a.name}</p>
                      <p className="text-xs text-muted">Disponible <b className="text-ink tabular">{formatMoney(data.balances.get(a.id) ?? 0, a.currency)}</b> · aportado {formatMoney(c.total, a.currency)}</p>
                    </button>
                    <Button size="sm" variant="soft" icon={HandCoins} onClick={() => openContributionForm({ toAccountId: a.id })}>Aportar</Button>
                  </div>
                  <ContributionBars account={a} data={c} />
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export function ContributionBars({ account, data }: { account: FinanceData['accounts'][number]; data: ReturnType<typeof contributionsByPerson> }) {
  const { get, name } = usePeople();
  return (
    <ul className="space-y-2.5">
      {data.people.map((p) => {
        const person = get(p.personId);
        return (
          <li key={p.personId}>
            <div className="mb-1 flex min-w-0 items-center gap-2 text-sm">
              <Avatar photoId={person?.photoId} name={person?.name ?? '?'} emoji={person?.emoji} color={person?.color} size={22} />
              <span className="min-w-0 flex-1 truncate font-semibold">{name(p.personId)}</span>
              <span className="shrink-0 font-bold tabular">{formatMoney(p.contributed, account.currency)}</span>
            </div>
            <ProgressBar value={p.pct} color={account.color} height={6} />
            <p className="mt-0.5 flex flex-wrap justify-between gap-x-2 text-[11px] text-muted tabular">
              <span>{p.pct} % de lo aportado · participación {p.expectedShare} %</span>
              {p.withdrawn > 0 && <span>Retirado {formatMoney(p.withdrawn, account.currency)}</span>}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
