import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CircleCheck, History, Plus, Wrench } from 'lucide-react';
import { addDays } from 'date-fns';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge, Field, Input, Switch, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { toast } from '@/components/ui/Toast';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { ContactChips } from '@/components/shared/Pickers';
import { openForm } from '@/components/shared/formStore';
import { maintenanceDef } from './def';
import { FREQUENCIES, MAINTENANCE_CATEGORIES, MAINTENANCE_STATUS, optionColor, optionLabel, toOptions } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { countdownLabel, daysUntil, formatDate, parseDate, toISODate, todayISO } from '@/utils/dates';
import { centsToInput, formatMoney, toCents } from '@/utils/money';
import { createRecord, updateRecord } from '@/database/repositories/base';
import { uuid } from '@/utils/id';
import { AccountSelect } from '@/components/shared/AccountPicker';
import { getDefaultAccountId } from '@/services/accounts';
import type { HomeMaintenance } from '@/types/entities';

export default function MaintenancePage() {
  const meta = MODULE_BY_KEY.maintenance;
  const items = useLiveQuery(() => db.maintenance.toArray(), []);
  const [done, setDone] = useState<HomeMaintenance | null>(null);
  const [history, setHistory] = useState<HomeMaintenance | null>(null);
  const cats = [...new Set([...MAINTENANCE_CATEGORIES, ...(items ?? []).map((i) => i.category)])];

  return (
    <Page wide>
      <PageHeader title="Mantenimiento del hogar" subtitle="Revisiones, reparaciones y tareas periódicas" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(maintenanceDef)}>Nuevo</Button>} />
      <EntityList<HomeMaintenance>
        def={maintenanceDef}
        items={items}
        viewKey="maintenance"
        search={(i) => [i.title, i.category, i.description, i.notes]}
        filters={[
          { key: 'status', label: 'Estado', options: MAINTENANCE_STATUS, get: (i) => i.status },
          { key: 'category', label: 'Categoría', options: toOptions(cats), get: (i) => i.category },
        ]}
        sorts={[
          { key: 'next', label: 'Próxima fecha', fn: (a, b) => (a.nextDate ?? '9999').localeCompare(b.nextDate ?? '9999') },
          { key: 'name', label: 'Nombre', fn: (a, b) => a.title.localeCompare(b.title) },
          { key: 'last', label: 'Última vez', fn: (a, b) => (b.date ?? '').localeCompare(a.date ?? '') },
        ]}
        extraActions={(i) => [
          { label: 'Marcar como realizado', icon: CircleCheck, onSelect: () => setDone(i) },
          { label: 'Ver historial', icon: History, onSelect: () => setHistory(i) },
        ]}
        renderRow={(i) => {
          const d = daysUntil(i.nextDate);
          const overdue = d !== null && d < 0 && i.status !== 'done';
          return (
            <RowContent
              leading={<IconTile icon={Wrench} color={overdue ? '#D65C5C' : meta.color} />}
              title={i.title}
              subtitle={[i.category, i.frequencyDays && optionLabel(FREQUENCIES, String(i.frequencyDays)), i.date && `Última: ${formatDate(i.date)}`].filter(Boolean).join(' · ')}
              meta={<>
                <Badge color={optionColor(MAINTENANCE_STATUS, i.status)}>{optionLabel(MAINTENANCE_STATUS, i.status)}</Badge>
                {i.nextDate && <Badge color={overdue ? '#D65C5C' : d !== null && d <= 7 ? '#E5A94D' : undefined}>{overdue ? `Vencido hace ${-d!} días` : `Próxima: ${formatDate(i.nextDate)} · ${countdownLabel(d).toLowerCase()}`}</Badge>}
                {!!i.history?.length && <Badge>{i.history.length} registros</Badge>}
                {i.responsibleId && <ContactChips ids={[i.responsibleId]} size={20} />}
              </>}
              trailing={<Button size="sm" variant="soft" icon={CircleCheck} onClick={(e) => { e.stopPropagation(); setDone(i); }} className="hidden sm:inline-flex">Hecho</Button>}
            />
          );
        }}
        empty={{ icon: Wrench, title: 'Todo en orden', description: 'Registra revisiones de caldera, filtros, garantías y tareas periódicas del hogar.', color: meta.color }}
      />
      <DoneDialog item={done} onClose={() => setDone(null)} />
      <Modal open={!!history} onClose={() => setHistory(null)} title={`Historial · ${history?.title ?? ''}`}>
        {!history?.history?.length ? <p className="text-sm text-muted">Aún no hay registros. Marca el mantenimiento como realizado para crear el historial.</p> : (
          <ol className="space-y-2">
            {[...history.history].sort((a, b) => b.date.localeCompare(a.date)).map((h) => (
              <li key={h.id} className="rounded-xl bg-surface-2 p-3 text-sm">
                <div className="flex justify-between font-semibold"><span>{formatDate(h.date, 'long')}</span>{h.cost ? <span className="tabular">{formatMoney(h.cost)}</span> : null}</div>
                {h.notes && <p className="mt-1 text-muted">{h.notes}</p>}
              </li>
            ))}
          </ol>
        )}
      </Modal>
    </Page>
  );
}

function DoneDialog({ item, onClose }: { item: HomeMaintenance | null; onClose: () => void }) {
  const [date, setDate] = useState(todayISO());
  const [cost, setCost] = useState('');
  const [notes, setNotes] = useState('');
  const [asExpense, setAsExpense] = useState(true);
  const [accountId, setAccountId] = useState<string | undefined>();
  const reset = () => { setDate(todayISO()); setCost(''); setNotes(''); onClose(); };
  const submit = async () => {
    if (!item) return;
    const cents = cost ? toCents(cost) : item.cost;
    const nextDate = item.frequencyDays ? toISODate(addDays(parseDate(date)!, item.frequencyDays)) : undefined;
    await updateRecord('maintenance', item.id, {
      date,
      nextDate,
      status: item.frequencyDays ? 'scheduled' : 'done',
      history: [...(item.history ?? []), { id: uuid(), date, cost: cents, notes: notes || undefined }],
    });
    if (asExpense && cents) {
      await createRecord('transactions', { type: 'expense', title: item.title, amount: cents, date, category: 'Hogar', maintenanceId: item.id, payerId: 'me', personId: 'me', accountId: accountId ?? (await getDefaultAccountId()) });
    }
    toast.success(nextDate ? `Registrado. Próxima vez: ${formatDate(nextDate)}` : 'Mantenimiento registrado');
    reset();
  };
  return (
    <Modal open={!!item} onClose={reset} title="Registrar mantenimiento" description={item?.title} size="sm" footer={<><Button variant="ghost" onClick={reset}>Cancelar</Button><Button variant="primary" onClick={submit}>Guardar</Button></>}>
      <div className="space-y-3">
        <Field label="Fecha" htmlFor="m-date"><Input id="m-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Coste" htmlFor="m-cost" optional><Input id="m-cost" inputMode="decimal" placeholder={item?.cost ? centsToInput(item.cost) : '0,00'} value={cost} onChange={(e) => setCost(e.target.value)} trailing="€" /></Field>
        <Field label="Notas" htmlFor="m-notes" optional><Textarea id="m-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <Switch checked={asExpense} onChange={setAsExpense} label="Registrar el coste como gasto" description="Aparecerá en Economía, vinculado a este mantenimiento" />
        {asExpense && <Field label="Cuenta de pago"><AccountSelect value={accountId} onChange={setAccountId} /></Field>}
        {item?.frequencyDays ? <p className="text-xs text-muted">La próxima revisión se programará automáticamente ({optionLabel(FREQUENCIES, String(item.frequencyDays)).toLowerCase()}).</p> : null}
      </div>
    </Modal>
  );
}
