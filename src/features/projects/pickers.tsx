import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { Select } from '@/components/ui/Field';
import { MultiChips } from '@/components/shared/EntityForm';

export function PhaseSelect({ projectId, value, onChange }: { projectId?: string; value?: string; onChange: (v: string | undefined) => void }) {
  const phases = useLiveQuery(() => (projectId ? db.projectPhases.where('projectId').equals(projectId).sortBy('order') : []), [projectId]) ?? [];
  return <Select value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} placeholder="Sin fase" options={phases.filter((p) => p.kind === 'phase').map((p) => ({ value: p.id, label: p.title }))} />;
}

/** Dependencias: tareas del mismo proyecto que deben terminarse antes. */
export function DependsOnPicker({ projectId, taskId, value, onChange }: { projectId?: string; taskId?: string; value?: string[]; onChange: (v: string[]) => void }) {
  const tasks = useLiveQuery(() => (projectId ? db.tasks.where('projectId').equals(projectId).toArray() : []), [projectId]) ?? [];
  const opts = tasks.filter((t) => t.id !== taskId).map((t) => ({ value: t.id, label: t.title }));
  if (!opts.length) return <p className="text-sm text-muted">No hay otras tareas en el proyecto.</p>;
  return <MultiChips value={value} onChange={onChange} options={opts} />;
}
