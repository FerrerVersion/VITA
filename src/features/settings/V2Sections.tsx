import { ArrowDown, ArrowUp, Plus, Rows3, Trash2, X, Zap } from 'lucide-react';
import { Link } from 'react-router';
import { IconButton } from '@/components/ui/Button';
import { Chip, Segmented, Select, Switch } from '@/components/ui/Field';
import { Row, Section } from './SettingsUI';
import { QUICK_ACTION_DEFS } from '@/components/layout/QuickCreate';
import { QUICK_ACTIONS, setV2, useV2 } from '@/services/system/settings2';

export function DisplaySection() {
  const v2 = useV2();
  return (
    <Section id="vista" title="Tamaño y densidad" icon={Rows3}>
      <Row label="Tamaño del texto" description="Ajusta el tamaño de toda la interfaz">
        <Segmented value={String(v2.fontScale)} onChange={(v) => setV2({ fontScale: Number(v) })} layoutId="fontscale" options={[{ value: '0.9', label: 'Pequeño' }, { value: '1', label: 'Normal' }, { value: '1.1', label: 'Grande' }, { value: '1.2', label: 'Muy grande' }]} />
      </Row>
      <Row label="Listas compactas" description="Muestra más elementos por pantalla">
        <Switch checked={v2.compactLists} onChange={(c) => setV2({ compactLists: c })} label="Listas compactas" />
      </Row>
    </Section>
  );
}

export function QuickActionsSection() {
  const v2 = useV2();
  const list = v2.quickActions;
  const save = (quickActions: string[]) => setV2({ quickActions });
  const move = (i: number, d: number) => {
    const n = [...list];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x);
    save(n);
  };
  return (
    <Section id="creacion-rapida" title="Creación rápida" icon={Zap} description="Elige y ordena las acciones del botón «+».">
      <ul className="space-y-1.5">
        {list.map((k, i) => {
          const d = QUICK_ACTION_DEFS[k];
          return (
            <li key={k} className="flex items-center gap-2 rounded-xl bg-surface-2/60 px-2 py-1.5">
              <span className="flex size-8 items-center justify-center rounded-lg text-white" style={{ background: d.color }}><d.icon size={16} /></span>
              <span className="flex-1 text-sm font-medium">{d.label}</span>
              <IconButton icon={ArrowUp} label="Subir" size="sm" disabled={!i} onClick={() => move(i, -1)} />
              <IconButton icon={ArrowDown} label="Bajar" size="sm" disabled={i === list.length - 1} onClick={() => move(i, 1)} />
              <IconButton icon={X} label="Quitar" size="sm" disabled={list.length <= 1} onClick={() => save(list.filter((x) => x !== k))} />
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap gap-1.5">
        {QUICK_ACTIONS.filter((q) => !list.includes(q.key)).map((q) => <Chip key={q.key} onClick={() => save([...list, q.key])}><Plus size={12} /> {q.label}</Chip>)}
      </div>
    </Section>
  );
}

export function TrashSettingsSection() {
  const v2 = useV2();
  return (
    <Section id="papelera" title="Papelera" icon={Trash2} description="Lo que eliminas va primero a la papelera y puedes restaurarlo.">
      <Row label="Vaciar automáticamente" description="Los elementos más antiguos se eliminan definitivamente">
        <Select aria-label="Días en la papelera" value={String(v2.trashDays)} onChange={(e) => setV2({ trashDays: Number(e.target.value) })} options={[{ value: '7', label: 'A los 7 días' }, { value: '30', label: 'A los 30 días' }, { value: '90', label: 'A los 90 días' }, { value: '0', label: 'Nunca' }]} className="w-auto" />
      </Row>
      <Link to="/papelera" className="text-sm font-semibold text-accent-strong underline">Abrir la papelera</Link>
    </Section>
  );
}
