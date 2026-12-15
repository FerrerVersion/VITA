import { useId, type ReactNode } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney } from '@/utils/money';
import { usePrefs } from '@/hooks/usePrefs';

/** Paleta categórica armonizada con la identidad de VITA. */
export const CHART_COLORS = ['#78998C', '#8298C5', '#D08A5C', '#B488B8', '#E5A94D', '#5F95B5', '#D07A8C', '#8A9A6E', '#9A86C5', '#C58C6E', '#7D8A99', '#C9A15A'];

const axis = { stroke: 'var(--muted)', fontSize: 11, tickLine: false, axisLine: false } as const;

function TooltipBox({ active, payload, label, money }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; money?: boolean }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-elev px-3 py-2 text-xs shadow-lift">
      {label && <p className="mb-1 font-bold capitalize">{label}</p>}
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted">{p.name}</span>
          <span className="ml-auto font-bold tabular">{money ? formatMoney(p.value) : p.value.toLocaleString('es-ES')}</span>
        </p>
      ))}
    </div>
  );
}

export function ChartCard({ title, children, action, empty }: { title: string; children: ReactNode; action?: ReactNode; empty?: boolean }) {
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">{title}</h3>
        {action}
      </div>
      {empty ? <p className="flex h-[200px] items-center justify-center text-center text-sm text-muted">Aún no hay datos suficientes para este gráfico.</p> : children}
    </div>
  );
}

function useAnim() {
  return usePrefs((s) => s.motion) !== 'reduced';
}

export function BarsChart({ data, bars, xKey = 'label', money, height = 240, stacked }: { data: Record<string, unknown>[]; bars: { key: string; name: string; color: string }[]; xKey?: string; money?: boolean; height?: number; stacked?: boolean }) {
  const anim = useAnim();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey={xKey} {...axis} />
        <YAxis {...axis} width={money ? 56 : 32} tickFormatter={(v) => (money ? formatMoney(v, undefined, { compact: true }) : String(v))} />
        <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={<TooltipBox money={money} />} />
        {bars.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />}
        {bars.map((b) => (
          <Bar key={b.key} dataKey={b.key} name={b.name} fill={b.color} radius={[6, 6, 0, 0]} maxBarSize={36} stackId={stacked ? 's' : undefined} isAnimationActive={anim} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, money, height = 220 }: { data: { name: string; value: number }[]; money?: boolean; height?: number }) {
  const anim = useAnim();
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative w-full sm:w-1/2" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none" isAnimationActive={anim}>
              {data.map((_, i) => (
                <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip content={<TooltipBox money={money} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] font-semibold text-muted">Total</span>
          <span className="text-lg font-bold tabular">{money ? formatMoney(total, undefined, { compact: total > 1_000_000 }) : total}</span>
        </div>
      </div>
      <ul className="w-full space-y-1.5 sm:w-1/2">
        {data.slice(0, 8).map((d, i) => (
          <li key={d.name} className="flex items-center gap-2 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
            <span className="min-w-0 flex-1 truncate">{d.name}</span>
            <span className="font-semibold tabular">{money ? formatMoney(d.value) : d.value}</span>
            <span className="w-10 text-right text-xs text-muted tabular">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TrendChart({ data, lines, xKey = 'label', money, height = 220, area }: { data: Record<string, unknown>[]; lines: { key: string; name: string; color: string }[]; xKey?: string; money?: boolean; height?: number; area?: boolean }) {
  const anim = useAnim();
  const uid = useId().replace(/:/g, '');
  if (area)
    return (
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
          <defs>
            {lines.map((l) => (
              <linearGradient key={l.key} id={`g-${uid}-${l.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={l.color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={l.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey={xKey} {...axis} />
          <YAxis {...axis} width={money ? 56 : 32} tickFormatter={(v) => (money ? formatMoney(v, undefined, { compact: true }) : String(v))} />
          <Tooltip content={<TooltipBox money={money} />} />
          {lines.map((l) => (
            <Area key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={l.color} strokeWidth={2.5} fill={`url(#g-${uid}-${l.key})`} isAnimationActive={anim} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    );
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey={xKey} {...axis} />
        <YAxis {...axis} width={money ? 56 : 36} domain={['auto', 'auto']} tickFormatter={(v) => (money ? formatMoney(v, undefined, { compact: true }) : String(v))} />
        <Tooltip content={<TooltipBox money={money} />} />
        {lines.map((l) => (
          <Line key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={l.color} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={anim} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
