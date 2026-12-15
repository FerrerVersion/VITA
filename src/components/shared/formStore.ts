import { create } from 'zustand';
import type { EntityDef } from './types';

interface FormRequest {
  id: number;
  def: EntityDef;
  initial?: Record<string, unknown>;
  onSaved?: (id: string) => void;
  title?: string;
  open: boolean;
}

interface FormStore {
  stack: FormRequest[];
  open: (req: Omit<FormRequest, 'id' | 'open'>) => void;
  close: () => void;
}

let seq = 0;

export const useFormStore = create<FormStore>((set, get) => ({
  stack: [],
  open: (req) => set((s) => ({ stack: [...s.stack, { ...req, id: ++seq, open: true }] })),
  close: () => {
    const top = [...get().stack].reverse().find((r) => r.open);
    if (!top) return;
    set((s) => ({ stack: s.stack.map((r) => (r.id === top.id ? { ...r, open: false } : r)) }));
    // Se retira tras la animación de salida.
    setTimeout(() => set((s) => ({ stack: s.stack.filter((r) => r.id !== top.id) })), 400);
  },
}));

/** Abre el formulario de cualquier entidad desde cualquier parte de VITA. */
export function openForm(def: EntityDef, initial?: object, onSaved?: (id: string) => void, title?: string) {
  useFormStore.getState().open({ def, initial: initial as Record<string, unknown> | undefined, onSaved, title });
}
