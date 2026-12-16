import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { BedDouble, CircleCheck, FileText, Hammer, Home as HomeIcon, Pencil, Plus, Receipt, ShieldCheck, Trash2, Tv } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, Segmented } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { BarsChart, ChartCard, DonutChart, TrendChart } from '@/components/ui/Charts';
import { DetailHero, InfoGrid } from '@/components/shared/DetailHero';
import { ChildSection } from '@/components/shared/ChildSection';
import { RowContent } from '@/components/shared/EntityList';
import { LinkedDocuments } from '@/components/shared/LinkedRecords';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo, setField } from '@/components/shared/actions';
import { BILL_COLORS, BILL_KINDS, HOME_TYPES, ITEM_KINDS, billDef, homeDef, homeItemDef, roomDef } from './def';
import { projectDef, PROJECT_STATUS } from '@/features/projects/def';
import { usePeople } from '@/services/people';
import { optionColor, optionLabel } from '@/constants/options';
import { countdownLabel, daysUntil, fmt, formatDate, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import { cn } from '@/utils/cn';
import type { Home, HomeBill, HomeItem, HomeRoom } from '@/types/v2';
import type { Project } from '@/types/v2';
import { addMonths, format } from 'date-fns';

type Tab = 'summary' | 'rooms' | 'bills' | 'items' | 'renovations' | 'docs' | 'stats';
const TABS: { value: Tab; label: string }[] = [
  { value: 'summary', label: 'Resumen' }, { value: 'rooms', label: 'Estancias' }, { value: 'bills', label: 'Facturas' }, { value: 'items', label: 'Electrodomésticos' },
  { value: 'renovations', label: 'Reformas' }, { value: 'docs', label: 'Documentos' }, { value: 'stats', label: 'Estadísticas' },
];

export default function HomeDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'summary') as Tab;
  const home = useLiveQuery(async () => (await db.homes.get(id)) ?? null, [id]);
  const rooms = useLiveQuery(() => db.homeRooms.where('homeId').equals(id).toArray(), [id]) ?? [];
  const bills = useLiveQuery(() => db.homeBills.where('homeId').equals(id).reverse().sortBy('date'), [id]) ?? [];
  const items = useLiveQuery(() => db.homeItems.where('homeId').equals(id).toArray(), [id]) ?? [];
  const projects = useLiveQuery(() => db.projects.filter((p) => p.homeId === id).toArray(), [id]) ?? [];
  if (home === undefined) return <Page><div className="h-60" /></Page>;
  if (!home) return <Page><EmptyState icon={HomeIcon} title="Vivienda no encontrada" action={<Button onClick={() => nav('/viviendas')}>Volver</Button>} /></Page>;
  const h = home;
  return (
    <Page wide>
      <DetailHero back="/viviendas" photos={h.photoIds} color="#A07B5A" icon={<HomeIcon size={22} />} title={h.name} subtitle={[optionLabel(HOME_TYPES, h.type), h.address].filter(Boolean).join(' · ')}
        actions={<><IconButton icon={Pencil} label="Editar" size="sm" onClick={() => openForm(homeDef, h)} /><IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('homes', [h.id], { onDone: () => nav('/viviendas') })} /></>} />
      <div className="scrollbar-none -mx-4 mb-4 overflow-x-auto px-4"><Segmented<Tab> value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} layoutId="home-tabs" options={TABS} /></div>
      <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        {tab === 'summary' && <Summary h={h} rooms={rooms} bills={bills} items={items} projects={projects} />}
        {tab === 'rooms' && <Rooms h={h} rooms={rooms} items={items} />}
        {tab === 'bills' && <Bills h={h} bills={bills} />}
        {tab === 'items' && <Items h={h} items={items} rooms={rooms} />}
        {tab === 'renovations' && <Renovations h={h} projects={projects} />}
        {tab === 'docs' && <LinkedDocuments type="home" id={h.id} title="Documentos de la vivienda" />}
        {tab === 'stats' && <Stats h={h} bills={bills} />}
      </motion.div>
    </Page>
  );
}

const warrantyBadge = (w?: string) => {
  if (!w) return null;
  const d = daysUntil(w) ?? 0;
  return <Badge color={d < 0 ? '#A39E93' : d <= 60 ? '#E5A94D' : '#36A269'}><ShieldCheck size={10} /> {d < 0 ? 'Garantía vencida' : `Garantía ${countdownLabel(d)}`}</Badge>;
};

function Summary({ h, rooms, bills, items, projects }: { h: Home; rooms: HomeRoom[]; bills: HomeBill[]; items: HomeItem[]; projects: Project[] }) {
  const people = usePeople();
  const year = todayISO().slice(0, 4);
  const txs = useLiveQuery(() => db.transactions.where('homeId').equals(h.id).filter((t) => t.type === 'expense').toArray(), [h.id]) ?? [];
  const yearSpent = txs.filter((t) => t.date.startsWith(year)).reduce((a, t) => a + t.amount, 0);
  const pending = bills.filter((b) => b.status === 'pending');
  const soon = items.filter((i) => { const d = i.warrantyUntil ? daysUntil(i.warrantyUntil) : null; return d !== null && d >= 0 && d <= 60; });
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-4">
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label={`Gastos ${year}`} value={formatMoney(yearSpent)} />
          <Stat label="Facturas pendientes" value={pending.length} hint={pending.length ? formatMoney(pending.reduce((a, b) => a + b.amount, 0)) : undefined} color={pending.length ? '#E5A94D' : undefined} />
          <Stat label="Estancias" value={rooms.length} />
          <Stat label="Electrodomésticos" value={items.length} hint={soon.length ? `${soon.length} garantías vencen pronto` : undefined} />
        </section>
        {pending.length > 0 && (
          <section className="card p-4">
            <h3 className="mb-2 font-bold">Facturas pendientes</h3>
            <ul className="divide-y divide-line">{pending.map((b) => <li key={b.id} className="flex items-center justify-between gap-2 py-2 text-sm"><button type="button" className="min-w-0 flex-1 truncate text-left" onClick={() => openForm(billDef, b)}>{optionLabel(BILL_KINDS, b.kind)} · {formatDate(b.date)}</button><b className="tabular">{formatMoney(b.amount)}</b><Button size="sm" variant="soft" icon={CircleCheck} onClick={() => markPaid(b)}>Pagada</Button></li>)}</ul>
          </section>
        )}
        {projects.length > 0 && (
          <section className="card p-4"><h3 className="mb-2 font-bold">Reformas y proyectos</h3>{projects.map((p) => <Link key={p.id} to={`/proyectos/${p.id}`} className="flex justify-between py-1.5 text-sm"><span>{p.icon} {p.name}</span><Badge color={optionColor(PROJECT_STATUS, p.status)}>{optionLabel(PROJECT_STATUS, p.status)}</Badge></Link>)}</section>
        )}
      </div>
      <section className="card h-fit p-4">
        <InfoGrid items={[
          { label: 'Tipo', value: optionLabel(HOME_TYPES, h.type) },
          { label: 'Superficie', value: h.area ? `${h.area} m²` : '—' },
          { label: 'Desde', value: h.since ? formatDate(h.since) : '—' },
          { label: 'Valor estimado', value: h.value ? formatMoney(h.value) : '', hidden: !h.value },
          { label: 'Titulares', value: (h.holderIds ?? []).map((x) => people.name(x)).join(', '), hidden: !h.holderIds?.length },
          { label: 'Residentes', value: (h.residentIds ?? []).map((x) => people.name(x)).join(', '), hidden: !h.residentIds?.length },
        ]} />
        {h.notes && <p className="mt-3 text-sm whitespace-pre-line text-ink-2">{h.notes}</p>}
      </section>
    </div>
  );
}

async function markPaid(b: HomeBill) {
  await setField('homeBills', b.id, { status: 'paid' });
  const { billDef: def } = await import('./def');
  await def.afterSave?.(b.id, { ...b, status: 'paid' });
}

function Rooms({ h, rooms, items }: { h: Home; rooms: HomeRoom[]; items: HomeItem[] }) {
  return (
    <ChildSection<HomeRoom> title="Estancias" icon={BedDouble} def={roomDef} items={rooms} newInitial={{ homeId: h.id }} addLabel="Estancia" emptyText="Añade salón, cocina, dormitorios…"
      renderRow={(r) => <RowContent title={r.name} subtitle={[r.kind, r.area && `${r.area} m²`, `${items.filter((i) => i.roomId === r.id).length} elementos`].filter(Boolean).join(' · ')} />} />
  );
}

function Bills({ h, bills }: { h: Home; bills: HomeBill[] }) {
  return (
    <ChildSection<HomeBill> title="Facturas y gastos fijos" icon={Receipt} def={billDef} items={bills} newInitial={{ homeId: h.id }} addLabel="Factura" emptyText="Registra luz, agua, gas, internet, comunidad… Al marcarlas como pagadas se crea el gasto en Economía."
      extraActions={(b) => (b.status === 'pending' ? [{ label: 'Marcar pagada', icon: CircleCheck, onSelect: () => markPaid(b) }] : [{ label: 'Marcar pendiente', icon: CircleCheck, onSelect: async () => { await setField('homeBills', b.id, { status: 'pending' }); await billDef.afterSave?.(b.id, { ...b, status: 'pending' }); } }])}
      renderRow={(b) => <RowContent leading={<span className="size-3 shrink-0 rounded-full" style={{ background: BILL_COLORS[b.kind] }} />} title={`${optionLabel(BILL_KINDS, b.kind)}${b.provider ? ` · ${b.provider}` : ''}`} subtitle={[formatDate(b.date), b.consumption && `${b.consumption} ${b.consumptionUnit ?? ''}`].filter(Boolean).join(' · ')}
        meta={<>{b.status === 'pending' ? <Badge color="#E5A94D">Pendiente</Badge> : <Badge color="#36A269">Pagada</Badge>}{b.fileId && <FileText size={12} className="text-muted" />}</>} trailing={<b className="tabular">{formatMoney(b.amount)}</b>} />} />
  );
}

function Items({ h, items, rooms }: { h: Home; items: HomeItem[]; rooms: HomeRoom[] }) {
  const sorted = [...items].sort((a, b) => (a.warrantyUntil ?? '9').localeCompare(b.warrantyUntil ?? '9'));
  return (
    <ChildSection<HomeItem> title="Electrodomésticos y muebles" icon={Tv} def={homeItemDef} items={sorted} newInitial={{ homeId: h.id }} addLabel="Añadir" emptyText="Guarda marca, modelo, factura, manual y fecha de fin de garantía."
      renderRow={(i) => <RowContent title={i.name} subtitle={[optionLabel(ITEM_KINDS, i.kind), [i.brand, i.model].filter(Boolean).join(' '), rooms.find((r) => r.id === i.roomId)?.name].filter(Boolean).join(' · ')} meta={warrantyBadge(i.warrantyUntil)} trailing={i.price ? <span className="text-sm tabular">{formatMoney(i.price)}</span> : null} />} />
  );
}

function Renovations({ h, projects }: { h: Home; projects: Project[] }) {
  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center justify-between"><h3 className="flex items-center gap-2 font-bold"><Hammer size={17} /> Reformas</h3><Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(projectDef, { homeId: h.id, category: 'Reforma', icon: '🔨', name: '' })}>Nueva reforma</Button></div>
      <p className="mb-3 text-sm text-muted">Las reformas son proyectos vinculados a la vivienda: tienen fases, tareas, presupuesto y gastos.</p>
      {!projects.length ? <p className="text-sm text-muted">Sin reformas.</p> : <ul className="divide-y divide-line">{projects.map((p) => <li key={p.id}><Link to={`/proyectos/${p.id}`} className="flex justify-between gap-2 py-2 text-sm"><span>{p.icon} {p.name}</span><span className="text-muted">{p.budget ? formatMoney(p.budget) : ''}</span></Link></li>)}</ul>}
    </section>
  );
}

function Stats({ h, bills }: { h: Home; bills: HomeBill[] }) {
  const txs = useLiveQuery(() => db.transactions.where('homeId').equals(h.id).filter((t) => t.type === 'expense').toArray(), [h.id]) ?? [];
  const months = Array.from({ length: 12 }, (_, i) => format(addMonths(new Date(), i - 11), 'yyyy-MM'));
  const monthly = months.map((m) => ({ label: fmt(`${m}-01`, 'MMM'), gasto: txs.filter((t) => t.date.startsWith(m)).reduce((a, t) => a + t.amount, 0) }));
  const byKind = BILL_KINDS.map((k) => ({ name: k.label, value: bills.filter((b) => b.kind === k.value && b.status === 'paid').reduce((a, b) => a + b.amount, 0) })).filter((x) => x.value);
  const consumption = ['electricity', 'water', 'gas'].map((k) => ({ k, rows: bills.filter((b) => b.kind === k && b.consumption).sort((a, b) => a.date.localeCompare(b.date)) })).filter((x) => x.rows.length);
  const year = todayISO().slice(0, 4);
  const yearTotal = txs.filter((t) => t.date.startsWith(year)).reduce((a, t) => a + t.amount, 0);
  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label={`Total ${year}`} value={formatMoney(yearTotal)} />
        <Stat label="Media mensual" value={formatMoney(Math.round(monthly.reduce((a, m) => a + m.gasto, 0) / 12))} hint="últimos 12 meses" />
        {h.area ? <Stat label="Coste por m²" value={formatMoney(Math.round(yearTotal / h.area))} hint={`en ${year}`} /> : null}
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Gasto mensual" empty={!txs.length}><BarsChart data={monthly} bars={[{ key: 'gasto', name: 'Gasto', color: '#A07B5A' }]} money height={220} /></ChartCard>
        <ChartCard title="Facturas pagadas por tipo" empty={!byKind.length}><DonutChart data={byKind} money /></ChartCard>
      </div>
      {consumption.map(({ k, rows }) => (
        <ChartCard key={k} title={`Consumo de ${optionLabel(BILL_KINDS, k).toLowerCase()} (${rows[0].consumptionUnit ?? ''})`}>
          <TrendChart data={rows.map((b) => ({ label: formatDate(b.date), consumo: b.consumption }))} lines={[{ key: 'consumo', name: 'Consumo', color: BILL_COLORS[k] }]} />
        </ChartCard>
      ))}
      <p className={cn('text-xs text-muted')}>El gasto incluye facturas pagadas y cualquier movimiento de Economía con esta vivienda asignada.</p>
    </div>
  );
}
