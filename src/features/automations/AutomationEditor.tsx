import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { createRecord, updateRecord } from '@/database/repositories/base';
import { Modal } from '@/components/ui/Modal';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { toast } from '@/components/ui/Toast';
import { ACTION_LABELS, CONDITION_OPS, TRIGGER_LABELS } from '@/services/automations/run';
import type { Automation, AutomationAction, AutomationCondition, AutomationTrigger } from '@/types/v2';

const TABLE_OPTIONS = [
  { value: '', label: 'Cualquier tabla' }, { value: 'tasks', label: 'Tareas' }, { value: 'transactions', label: 'Movimientos' }, { value: 'events', label: 'Eventos' },
  { value: 'notes', label: 'Notas' }, { value: 'plans', label: 'Planes' }, { value: 'memories', label: 'Recuerdos' }, { value: 'shoppingItems', label: 'Productos de la compra' },
  { value: 'journal', label: 'Diario' }, { value: 'projects', label: 'Proyectos' }, { value: 'documents', label: 'Documentos' },
];
const RECORD_TRIGGERS: AutomationTrigger[] = ['record.created', 'record.updated'];

type Draft = Pick<Automation, 'name' | 'description' | 'trigger' | 'table' | 'conditions' | 'actions' | 'enabled'> & { id?: string };
const EMPTY: Draft = { name: '', trigger: 'task.completed', conditions: [], actions: [{ kind: 'notification', text: '{title}' }], enabled: 1 };

export function AutomationEditor({ open, initial, onClose }: { open: boolean; initial?: Automation | null; onClose: () => void }) {
  const [d, setD] = useState<Draft>(EMPTY);
  const habits = useLiveQuery(() => db.habits.toArray(), []) ?? [];
  useEffect(() => {
    if (open) setD(initial ? { ...initial } : EMPTY);
  }, [open, initial]);
  const setCond = (i: number, p: Partial<AutomationCondition>) => setD({ ...d, conditions: d.conditions.map((c, j) => (j === i ? { ...c, ...p } : c)) });
  const setAct = (i: number, p: Partial<AutomationAction>) => setD({ ...d, actions: d.actions.map((c, j) => (j === i ? { ...c, ...p } : c)) });
  const save = async () => {
    if (!d.name.trim()) return toast.error('Ponle un nombre');
    if (!d.actions.length) return toast.error('Añade al menos una acción');
    const data = { name: d.name.trim(), description: d.description, trigger: d.trigger, table: RECORD_TRIGGERS.includes(d.trigger) ? d.table || undefined : undefined, conditions: d.conditions.filter((c) => c.field), actions: d.actions, enabled: d.enabled };
    if (d.id) await updateRecord('automations', d.id, data);
    else await createRecord('automations', data, { log: false });
    toast.success('Automatización guardada');
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={d.id ? 'Editar automatización' : 'Nueva automatización'} size="lg" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
      <div className="space-y-4">
        <Field label="Nombre"><Input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="Nómina → ahorro" /></Field>
        <Field label="Cuándo"><Select value={d.trigger} onChange={(e) => setD({ ...d, trigger: e.target.value as AutomationTrigger })} options={Object.entries(TRIGGER_LABELS).map(([value, label]) => ({ value, label }))} /></Field>
        {RECORD_TRIGGERS.includes(d.trigger) && <Field label="En"><Select value={d.table ?? ''} onChange={(e) => setD({ ...d, table: e.target.value })} options={TABLE_OPTIONS} /></Field>}
        <div>
          <p className="mb-1.5 text-sm font-semibold">Solo si (opcional)</p>
          {d.conditions.map((c, i) => (
            <div key={i} className="mb-2 grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2">
              <Input aria-label="Campo" value={c.field} onChange={(e) => setCond(i, { field: e.target.value })} placeholder="category" />
              <Select aria-label="Operador" value={c.op} onChange={(e) => setCond(i, { op: e.target.value as AutomationCondition['op'] })} options={CONDITION_OPS} />
              <Input aria-label="Valor" value={c.value} onChange={(e) => setCond(i, { value: e.target.value })} placeholder="Nómina" />
              <IconButton icon={X} label="Quitar condición" size="sm" onClick={() => setD({ ...d, conditions: d.conditions.filter((_, j) => j !== i) })} />
            </div>
          ))}
          <Button size="sm" variant="ghost" icon={Plus} onClick={() => setD({ ...d, conditions: [...d.conditions, { field: '', op: 'eq', value: '' }] })}>Condición</Button>
          <p className="mt-1 text-xs text-muted">Campos útiles: title, category, amount (céntimos), status, priority, daysLeft (días que faltan).</p>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-semibold">Entonces</p>
          {d.actions.map((a, i) => (
            <div key={i} className="mb-2 space-y-2 rounded-xl border border-line p-2.5">
              <div className="flex items-center gap-2">
                <Select aria-label="Acción" value={a.kind} onChange={(e) => setAct(i, { kind: e.target.value as AutomationAction['kind'] })} options={Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label }))} />
                <IconButton icon={X} label="Quitar acción" size="sm" onClick={() => setD({ ...d, actions: d.actions.filter((_, j) => j !== i) })} />
              </div>
              {a.kind === 'habitLog' ? (
                <Select aria-label="Hábito" value={a.value ?? ''} onChange={(e) => setAct(i, { value: e.target.value })} placeholder="Elige un hábito" options={habits.map((h) => ({ value: h.id, label: h.name }))} />
              ) : a.kind === 'budgetPrepare' || a.kind === 'summary' ? null : (
                <Input aria-label="Texto" value={a.text ?? ''} onChange={(e) => setAct(i, { text: e.target.value })} placeholder="Texto: {title}, {amount}, {date}" />
              )}
              {(a.kind === 'task' || a.kind === 'reminder') && <Input aria-label="Días" inputMode="numeric" value={a.value ?? ''} onChange={(e) => setAct(i, { value: e.target.value })} placeholder="Para dentro de N días (0 = hoy)" />}
              {a.kind === 'proposeContribution' && <Input aria-label="Porcentaje" inputMode="numeric" value={a.value ?? ''} onChange={(e) => setAct(i, { value: e.target.value })} placeholder="% del importe (vacío = todo)" />}
              {a.kind === 'proposeExpense' && <Input aria-label="Categoría" value={a.value ?? ''} onChange={(e) => setAct(i, { value: e.target.value })} placeholder="Categoría del gasto" />}
              {a.kind === 'status' && <Input aria-label="Cambio" value={a.value ?? ''} onChange={(e) => setAct(i, { value: e.target.value })} placeholder="campo=valor (p. ej. priority=high)" />}
              {a.kind === 'note' && <Textarea aria-label="Contenido" rows={2} value={a.value ?? ''} onChange={(e) => setAct(i, { value: e.target.value })} placeholder="Contenido de la nota" />}
            </div>
          ))}
          <Button size="sm" variant="ghost" icon={Plus} onClick={() => setD({ ...d, actions: [...d.actions, { kind: 'task', text: '{title}' }] })}>Acción</Button>
        </div>
        <div className="flex items-center justify-between"><span className="text-sm font-semibold">Activa</span><Switch checked={!!d.enabled} onChange={(c) => setD({ ...d, enabled: c ? 1 : 0 })} label="Activa" /></div>
        <p className="text-xs text-muted">Las automatizaciones nunca mueven dinero por su cuenta: los gastos y aportaciones se proponen y tú decides.</p>
      </div>
    </Modal>
  );
}
