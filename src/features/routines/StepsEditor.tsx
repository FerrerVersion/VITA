import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { Button, IconButton } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { ChecklistEditor } from '@/components/shared/Pickers';
import { STEP_KINDS } from '@/services/life/routines';
import { uuid } from '@/utils/id';
import type { RoutineStep } from '@/types/v2';

export function RoutineStepsEditor({ value = [], onChange }: { value?: RoutineStep[]; onChange: (v: RoutineStep[]) => void }) {
  const habits = useLiveQuery(() => db.habits.filter((h) => h.status === 'active').toArray(), []) ?? [];
  const tasks = useLiveQuery(() => db.tasks.filter((t) => t.status !== 'completed' && t.status !== 'archived').toArray(), []) ?? [];
  const upd = (i: number, patch: Partial<RoutineStep>) => onChange(value.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i: number, d: number) => {
    const n = [...value];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x);
    onChange(n);
  };
  return (
    <div className="space-y-2">
      {value.map((s, i) => (
        <div key={s.id} className="rounded-xl border border-line p-2.5">
          <div className="flex items-center gap-2">
            <span className="w-5 text-center text-xs font-bold text-muted">{i + 1}</span>
            <Input value={s.title} onChange={(e) => upd(i, { title: e.target.value })} placeholder="Nombre del paso" />
            <IconButton icon={ArrowUp} label="Subir" size="sm" disabled={i === 0} onClick={() => move(i, -1)} />
            <IconButton icon={ArrowDown} label="Bajar" size="sm" disabled={i === value.length - 1} onClick={() => move(i, 1)} />
            <IconButton icon={Trash2} label="Quitar" size="sm" onClick={() => onChange(value.filter((_, j) => j !== i))} />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 pl-7">
            <Select value={s.kind} onChange={(e) => upd(i, { kind: e.target.value as RoutineStep['kind'] })} options={STEP_KINDS} />
            {(s.kind === 'timer' || s.kind === 'manual') && <Input inputMode="numeric" value={s.minutes ?? ''} onChange={(e) => upd(i, { minutes: Number(e.target.value) || undefined })} placeholder="Minutos" />}
            {s.kind === 'habit' && <Select value={s.habitId ?? ''} onChange={(e) => upd(i, { habitId: e.target.value || undefined, title: s.title || habits.find((h) => h.id === e.target.value)?.name || '' })} placeholder="Elige un hábito" options={habits.map((h) => ({ value: h.id, label: `${h.icon ?? ''} ${h.name}` }))} />}
            {s.kind === 'task' && <Select value={s.taskId ?? ''} onChange={(e) => upd(i, { taskId: e.target.value || undefined, title: s.title || tasks.find((t) => t.id === e.target.value)?.title || '' })} placeholder="Elige una tarea" options={tasks.map((t) => ({ value: t.id, label: t.title }))} />}
          </div>
          {s.kind === 'checklist' && <div className="mt-2 pl-7"><ChecklistEditor value={s.checklist} onChange={(c) => upd(i, { checklist: c })} /></div>}
        </div>
      ))}
      <Button type="button" size="sm" variant="soft" icon={Plus} onClick={() => onChange([...value, { id: uuid(), kind: 'manual', title: '' }])}>Añadir paso</Button>
    </div>
  );
}
