import { useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, History, Inbox, Pencil, Play, Plus, Sparkles, Trash2, Workflow, X } from 'lucide-react';
import { db } from '@/database/db';
import { updateRecord } from '@/database/repositories/base';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, Segmented, Switch } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { prompt } from '@/components/ui/Prompt';
import { toast } from '@/components/ui/Toast';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo } from '@/components/shared/actions';
import { expenseDef } from '@/features/finances/def';
import { memoryDef } from '@/features/memories/def';
import { movementDef } from '@/features/savings/def';
import { AutomationEditor } from './AutomationEditor';
import { ACTION_LABELS, AUTOMATION_TEMPLATES, SCHEDULED_TRIGGERS, TRIGGER_LABELS, installTemplate, testAutomation } from '@/services/automations/run';
import { MODULE_BY_KEY } from '@/constants/modules';
import { formatDate, relativeFromNow, todayISO } from '@/utils/dates';
import type { Automation, Proposal } from '@/types/v2';

type Tab = 'rules' | 'proposals' | 'templates' | 'history';

export default function AutomationsPage() {
  const meta = MODULE_BY_KEY.automations;
  const [tab, setTab] = useState<Tab>('rules');
  const [editing, setEditing] = useState<Automation | null | undefined>(undefined);
  const rules = useLiveQuery(() => db.automations.toArray(), []);
  const proposals = useLiveQuery(() => db.proposals.where('status').equals('pending').reverse().sortBy('createdAt'), []) ?? [];
  const runs = useLiveQuery(() => db.automationRuns.orderBy('createdAt').reverse().limit(100).toArray(), []) ?? [];
  const names = new Map((rules ?? []).map((r) => [r.id, r.name]));
  const installed = new Set((rules ?? []).map((r) => r.templateKey).filter(Boolean));

  return (
    <Page wide>
      <PageHeader title="Automatizaciones" subtitle="Reglas «cuando pase esto, haz aquello», en tu dispositivo" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => setEditing(null)}>Nueva</Button>} />
      <Segmented<Tab> className="mb-4" value={tab} onChange={setTab} options={[{ value: 'rules', label: 'Mis reglas' }, { value: 'proposals', label: `Propuestas${proposals.length ? ` (${proposals.length})` : ''}` }, { value: 'templates', label: 'Plantillas' }, { value: 'history', label: 'Historial' }]} />
      {tab === 'rules' && (!rules ? null : !rules.length ? (
        <EmptyState icon={Workflow} title="Sin automatizaciones" description="Empieza con una plantilla: stock bajo → lista de la compra, nómina → ahorro, resumen semanal…" color={meta.color} action={<Button onClick={() => setTab('templates')}>Ver plantillas</Button>} />
      ) : (
        <div className="space-y-2">
          {rules.map((a) => (
            <section key={a.id} className="card flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <h3 className="font-bold">{a.name}</h3>
                <p className="text-sm text-muted">Cuando: {TRIGGER_LABELS[a.trigger]}{a.conditions.length ? ` · ${a.conditions.length} condición(es)` : ''} → {a.actions.map((x) => ACTION_LABELS[x.kind]).join(', ')}</p>
                <p className="text-xs text-muted">{a.lastRunAt ? `Última ejecución ${relativeFromNow(a.lastRunAt)}` : 'Aún no se ha ejecutado'}</p>
              </div>
              {SCHEDULED_TRIGGERS.includes(a.trigger) && <Button size="sm" variant="ghost" icon={Play} onClick={async () => { const n = await testAutomation(a); toast.info(n ? `Se ha ejecutado ${n} ${n === 1 ? 'vez' : 'veces'}` : 'Nada que hacer ahora (o ya se ejecutó)'); }}>Probar</Button>}
              <IconButton icon={Pencil} label="Editar" size="sm" onClick={() => setEditing(a)} />
              <IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('automations', [a.id])} />
              <Switch checked={!!a.enabled} onChange={(c) => updateRecord('automations', a.id, { enabled: c ? 1 : 0 })} label="Activa" />
            </section>
          ))}
        </div>
      ))}
      {tab === 'proposals' && (!proposals.length ? <EmptyState icon={Inbox} title="Sin propuestas" description="Cuando una automatización sugiera un gasto, una aportación o un recuerdo aparecerá aquí para que decidas." color={meta.color} /> : (
        <div className="space-y-2">{proposals.map((p) => <ProposalCard key={p.id} p={p} from={p.automationId ? names.get(p.automationId) : undefined} />)}</div>
      ))}
      {tab === 'templates' && (
        <div className="grid gap-3 md:grid-cols-2">
          {AUTOMATION_TEMPLATES.map((t) => (
            <section key={t.templateKey} className="card flex flex-col gap-2 p-4">
              <h3 className="flex items-center gap-2 font-bold"><Sparkles size={15} className="text-accent-strong" /> {t.name}</h3>
              <p className="flex-1 text-sm text-muted">{t.description}</p>
              <Button size="sm" variant={installed.has(t.templateKey) ? 'ghost' : 'soft'} disabled={installed.has(t.templateKey)} onClick={async () => { const r = await installTemplate(t.templateKey); toast.success('Añadida (desactivada): revísala y actívala'); if (r) setTab('rules'); }}>{installed.has(t.templateKey) ? 'Ya añadida' : 'Usar plantilla'}</Button>
            </section>
          ))}
        </div>
      )}
      {tab === 'history' && (!runs.length ? <EmptyState icon={History} title="Sin ejecuciones" color={meta.color} /> : (
        <ul className="card divide-y divide-line">
          {runs.map((r) => <li key={r.id} className="flex flex-wrap justify-between gap-2 px-4 py-2.5 text-sm"><span className="min-w-0"><b>{names.get(r.automationId) ?? 'Regla eliminada'}</b> · <span className={r.ok ? '' : 'text-danger'}>{r.summary}</span></span><span className="text-xs text-muted">{relativeFromNow(r.createdAt)}</span></li>)}
        </ul>
      ))}
      <AutomationEditor open={editing !== undefined} initial={editing} onClose={() => setEditing(undefined)} />
    </Page>
  );
}

function ProposalCard({ p, from }: { p: Proposal; from?: string }) {
  const resolve = (status: Proposal['status']) => updateRecord('proposals', p.id, { status });
  const accept = async () => {
    const d = p.data as Record<string, unknown>;
    if (p.kind === 'expense') openForm(expenseDef, { title: p.title, amount: d.amount, category: d.category ?? 'Compras', date: todayISO() }, () => resolve('accepted'));
    else if (p.kind === 'contribution') {
      const savings = await db.savings.filter((s) => s.status !== 'completed').toArray();
      if (!savings.length) return toast.info('Crea primero una hucha');
      const v = await prompt({ title: '¿A qué hucha?', fields: [{ name: 'savingsId', label: 'Hucha', type: 'select', required: true, options: savings.map((s) => ({ value: s.id, label: s.name })) }], initial: { savingsId: savings[0].id } });
      if (!v) return;
      openForm(movementDef, { savingsId: v.savingsId, type: 'deposit', amount: d.amount, date: todayISO(), notes: p.title }, () => resolve('accepted'));
    } else if (p.kind === 'memory') openForm(memoryDef, { title: p.title, date: d.date ?? todayISO(), tripId: d.tripId, planId: d.planId, photoIds: d.photoIds, location: d.location }, () => resolve('accepted'));
    else await resolve('accepted');
  };
  return (
    <section className="card p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <Badge>{p.kind === 'expense' ? 'Gasto' : p.kind === 'contribution' ? 'Aportación' : p.kind === 'memory' ? 'Recuerdo' : 'Resumen'}</Badge>
          <h3 className="mt-1 font-bold">{p.title}</h3>
          {p.body && <p className="text-sm text-ink-2">{p.body}</p>}
          <p className="text-xs text-muted">{from ? `${from} · ` : ''}{formatDate(p.createdAt.slice(0, 10))}{p.link ? <> · <Link to={p.link} className="underline">ver origen</Link></> : null}</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" icon={X} onClick={() => resolve('dismissed')}>Descartar</Button>
          <Button size="sm" variant="primary" icon={Check} onClick={accept}>{p.kind === 'summary' ? 'Leído' : 'Revisar y guardar'}</Button>
        </div>
      </div>
    </section>
  );
}
