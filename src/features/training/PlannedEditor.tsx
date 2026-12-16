import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { Button, IconButton } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { NumberInput } from '@/components/ui/NumberInput';
import { uuid } from '@/utils/id';
import type { PlannedExercise } from '@/types/v2';

export function PlannedExercisesEditor({ value = [], onChange }: { value?: PlannedExercise[]; onChange: (v: PlannedExercise[]) => void }) {
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray(), []) ?? [];
  const upd = (i: number, p: Partial<PlannedExercise>) => onChange(value.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => {
    const n = [...value];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x);
    onChange(n);
  };
  if (!exercises.length) return <p className="text-sm text-muted">Primero añade ejercicios a tu biblioteca (pestaña Ejercicios).</p>;
  return (
    <div className="space-y-2">
      {value.map((p, i) => {
        const ex = exercises.find((e) => e.id === p.exerciseId);
        const cardio = ex?.type === 'cardio';
        return (
          <div key={p.id} className="rounded-xl border border-line p-2.5">
            <div className="flex items-center gap-2">
              <Select value={p.exerciseId} onChange={(e) => upd(i, { exerciseId: e.target.value })} options={exercises.map((e) => ({ value: e.id, label: e.name }))} />
              <IconButton icon={ArrowUp} label="Subir" size="sm" disabled={!i} onClick={() => move(i, -1)} />
              <IconButton icon={ArrowDown} label="Bajar" size="sm" disabled={i === value.length - 1} onClick={() => move(i, 1)} />
              <IconButton icon={Trash2} label="Quitar" size="sm" onClick={() => onChange(value.filter((_, j) => j !== i))} />
            </div>
            <div className="mt-2 grid grid-cols-4 gap-2">
              <NumberInput aria-label="Series" placeholder="Series" value={p.sets} onCommit={(v) => upd(i, { sets: v })} />
              {cardio ? (
                <>
                  <NumberInput aria-label="Minutos" placeholder="Min" value={p.minutes} onCommit={(v) => upd(i, { minutes: v })} />
                  <NumberInput aria-label="Km" placeholder="Km" value={p.distanceKm} onCommit={(v) => upd(i, { distanceKm: v })} />
                </>
              ) : (
                <>
                  <NumberInput aria-label="Repeticiones" placeholder="Reps" value={p.reps} onCommit={(v) => upd(i, { reps: v })} />
                  <NumberInput aria-label="Peso objetivo" placeholder="Kg" value={p.weight} onCommit={(v) => upd(i, { weight: v })} />
                </>
              )}
              <NumberInput aria-label="Descanso" placeholder="Desc. s" value={p.restSec} onCommit={(v) => upd(i, { restSec: v })} />
            </div>
          </div>
        );
      })}
      <Button type="button" size="sm" variant="soft" icon={Plus} onClick={() => onChange([...value, { id: uuid(), exerciseId: exercises[0].id, sets: 3, reps: 10, restSec: 90 }])}>Añadir ejercicio</Button>
    </div>
  );
}
