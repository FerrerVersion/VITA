import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, format } from 'date-fns';
import { BookCheck, CalendarRange, Landmark, Receipt, Repeat, Scale, TrendingUp, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { db } from '@/database/db';
import { usePrefs } from '@/hooks/usePrefs';
import { computeWealth } from '@/services/finance2/wealth';
import { forecastEvents } from '@/services/finance2/forecast';
import { isCharging, monthlyEquivalent } from '@/services/finance2/subscriptions';
import { isLiability, loanStatus } from '@/services/finance2/loans';
import { stepRecurrence } from '@/services/recurrence';
import { todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';

/** Monthly equivalent of a recurring movement (approximate: number of occurrences in 365 days / 12). */
function recurringMonthly(start: string, rule: Parameters<typeof stepRecurrence>[1], amount: number) {
  let d = new Date(`${start}T12:00:00`);
  const end = new Date(d.getTime() + 365 * 86_400_000);
  let n = 0;
  while (d < end && n < 400) {
    n++;
    d = stepRecurrence(d, rule);
  }
  return Math.round((amount * n) / 12);
}

export function FinanceHub() {
  const currency = usePrefs((s) => s.currency);
  const subs = useLiveQuery(() => db.subscriptions.toArray(), []) ?? [];
  const loans = useLiveQuery(() => db.loans.toArray(), []) ?? [];
  const payments = useLiveQuery(() => db.loanPayments.toArray(), []) ?? [];
  const recurring = useLiveQuery(() => db.transactions.filter((t) => !!t.recurrence && t.type === 'expense').toArray(), []) ?? [];
  const txCount = useLiveQuery(() => db.transactions.count(), []);
  const [net, setNet] = useState<number | null>(null);
  const [upcoming, setUpcoming] = useState<{ n: number; amount: number }>({ n: 0, amount: 0 });
  useEffect(() => {
    computeWealth(currency).then((w) => setNet(w.net));
    const today = todayISO();
    forecastEvents(today, format(addDays(new Date(), 30), 'yyyy-MM-dd')).then((ev) => {
      const out = ev.filter((e) => e.amount < 0);
      setUpcoming({ n: out.length, amount: out.reduce((a, e) => a - e.amount, 0) });
    });
  }, [currency, txCount, subs.length, loans.length, payments.length]);
  const activeSubs = subs.filter(isCharging);
  const subsMonthly = activeSubs.reduce((a, s) => a + monthlyEquivalent(s), 0);
  const owed = loans.filter((l) => isLiability(l) && l.status === 'active').reduce((a, l) => a + loanStatus(l, payments.filter((p) => p.loanId === l.id)).outstanding, 0);
  const recMonthly = recurring.reduce((a, t) => a + recurringMonthly(t.date, t.recurrence!, t.amount), 0);

  const tiles: { to: string; icon: LucideIcon; color: string; label: string; value: string; hint: string }[] = [
    { to: '/economia/patrimonio', icon: Scale, color: '#5E8C6A', label: 'Patrimonio neto', value: net === null ? '…' : formatMoney(net), hint: 'activos − pasivos' },
    { to: '/economia/prestamos', icon: Landmark, color: '#7D8A99', label: 'Préstamos pendientes', value: formatMoney(owed), hint: `${loans.filter((l) => l.status === 'active').length} activos` },
    { to: '/economia/calendario', icon: CalendarRange, color: '#C9A15A', label: 'Próximos pagos', value: formatMoney(upcoming.amount), hint: `${upcoming.n} en 30 días (previsto)` },
    { to: '/economia/suscripciones', icon: Receipt, color: '#B07AA8', label: 'Suscripciones activas', value: formatMoney(subsMonthly), hint: `${activeSubs.length} · al mes` },
    { to: '/economia?tab=movements', icon: Repeat, color: '#5F95B5', label: 'Gastos recurrentes', value: formatMoney(recMonthly), hint: `${recurring.length} · al mes aprox.` },
    { to: '/economia/previsiones', icon: TrendingUp, color: '#4F86B0', label: 'Previsiones', value: 'Ver', hint: '7 días a 12 meses' },
    { to: '/economia/cierres', icon: BookCheck, color: '#6E9E7A', label: 'Cierres mensuales', value: 'Ver', hint: 'resultado de cada mes' },
  ];
  return (
    <section>
      <h3 className="mb-3 font-bold">VITA Finance</h3>
      <div className="scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 xl:grid-cols-4">
        {tiles.map((t) => (
          <motion.div key={t.to} whileTap={{ scale: 0.97 }} className="w-[46%] shrink-0 snap-start sm:w-auto">
            <Link to={t.to} className="card flex h-full flex-col gap-2 p-3.5 transition-shadow hover:shadow-soft">
              <span className="flex size-9 items-center justify-center rounded-xl" style={{ background: `color-mix(in oklab, ${t.color} 16%, transparent)`, color: t.color }}><t.icon size={18} /></span>
              <span className="text-xs font-semibold text-muted">{t.label}</span>
              <span className="truncate text-lg font-bold tabular">{t.value}</span>
              <span className="truncate text-[11px] text-muted">{t.hint}</span>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
