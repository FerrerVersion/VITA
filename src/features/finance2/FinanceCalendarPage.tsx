import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { IconButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { forecastEvents, FORECAST_SOURCE_LABEL, type ForecastEvent } from '@/services/finance2/forecast';
import { signedAmount } from '@/services/finance';
import { usePrefs } from '@/hooks/usePrefs';
import { MODULE_BY_KEY } from '@/constants/modules';
import { capitalize, fmt, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';
/** Lista vacía estable (evita recalcular memos en cada render). */
const NONE: never[] = [];

type Row = { key: string; date: string; title: string; amount: number; estimated: boolean; label: string; link?: string };

export default function FinanceCalendarPage() {
  const meta = MODULE_BY_KEY.financeCalendar;
  const weekStartsOn = usePrefs((s) => s.weekStartsOn);
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [day, setDay] = useState(todayISO());
  const from = format(startOfMonth(month), 'yyyy-MM-dd');
  const to = format(endOfMonth(month), 'yyyy-MM-dd');
  const txs = useLiveQuery(() => db.transactions.where('date').between(from, to, true, true).toArray(), [from, to]) ?? NONE;
  const [est, setEst] = useState<ForecastEvent[]>([]);
  const stamp = useLiveQuery(async () => `${await db.subscriptions.count()}|${await db.loanPayments.count()}|${await db.homeBills.count()}|${await db.transactions.count()}`, []);
  useEffect(() => {
    forecastEvents(from, to).then(setEst);
  }, [from, to, stamp]);
  const rows: Row[] = useMemo(
    () => [
      ...txs.filter((t) => signedAmount(t) !== 0 && t.type !== 'transfer').map((t) => ({ key: t.id, date: t.date, title: t.title, amount: signedAmount(t), estimated: false, label: t.category, link: `/economia?open=${t.id}` })),
      ...est.map((e) => ({ key: e.key, date: e.date, title: e.title, amount: e.amount, estimated: true, label: FORECAST_SOURCE_LABEL[e.source], link: e.link })),
    ],
    [txs, est],
  );
  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month), { weekStartsOn }), end: endOfWeek(endOfMonth(month), { weekStartsOn }) });
  const dayRows = rows.filter((r) => r.date === day).sort((a, b) => Number(a.estimated) - Number(b.estimated));
  const weekdays = Array.from({ length: 7 }, (_, i) => fmt(days[i], 'EEEEEE'));

  return (
    <Page wide>
      <PageHeader title="Calendario financiero" subtitle="Cobros, pagos, cuotas y facturas, reales y previstos" icon={meta.icon} color={meta.color} back="/economia" />
      <div className="mb-3 flex items-center justify-between">
        <IconButton icon={ChevronLeft} label="Mes anterior" onClick={() => setMonth(addMonths(month, -1))} />
        <h2 className="text-lg font-bold">{capitalize(fmt(month, 'MMMM yyyy'))}</h2>
        <IconButton icon={ChevronRight} label="Mes siguiente" onClick={() => setMonth(addMonths(month, 1))} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="card overflow-hidden p-2">
          <div className="grid grid-cols-7 text-center text-[11px] font-bold text-muted uppercase">{weekdays.map((w) => <div key={w} className="py-1">{w}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => {
              const iso = format(d, 'yyyy-MM-dd');
              const rs = rows.filter((r) => r.date === iso);
              const out = rs.filter((r) => r.amount < 0).reduce((a, r) => a + r.amount, 0);
              const inn = rs.filter((r) => r.amount > 0).reduce((a, r) => a + r.amount, 0);
              return (
                <button key={iso} type="button" onClick={() => setDay(iso)} className={cn('min-h-16 min-w-0 rounded-lg p-1 text-left transition-colors sm:min-h-20', !isSameMonth(d, month) && 'opacity-40', day === iso ? 'bg-accent-soft' : 'hover:bg-surface-2', iso === todayISO() && 'ring-1 ring-accent')}>
                  <span className="text-xs font-semibold">{format(d, 'd')}</span>
                  {inn > 0 && <span className="block truncate text-[10px] font-semibold text-success tabular">+{formatMoney(inn, undefined, { compact: true })}</span>}
                  {out < 0 && <span className="block truncate text-[10px] font-semibold text-danger tabular">{formatMoney(out, undefined, { compact: true })}</span>}
                  {rs.some((r) => r.estimated) && <span className="mt-0.5 block h-1 w-4 rounded-full border border-dashed border-accent" title="Incluye previsiones" />}
                </button>
              );
            })}
          </div>
        </div>
        <section className="card p-4">
          <h3 className="mb-2 font-bold">{capitalize(fmt(day, "EEEE d 'de' MMMM"))}</h3>
          {!dayRows.length ? <p className="text-sm text-muted">Sin movimientos ni pagos previstos.</p> : (
            <ul className="divide-y divide-line">
              {dayRows.map((r) => (
                <li key={r.key}>
                  <Link to={r.link ?? '#'} className="flex items-center gap-2 py-2 text-sm">
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.title}</span><span className="text-xs text-muted">{r.label}</span></span>
                    {r.estimated && <Badge>Previsto</Badge>}
                    <span className={cn('font-bold tabular', r.amount > 0 && 'text-success', r.estimated && 'opacity-70')}>{formatMoney(r.amount, undefined, { sign: true })}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Page>
  );
}
