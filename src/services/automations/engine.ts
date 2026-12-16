import type { AutomationTrigger } from '@/types/v2';

export interface TriggerPayload {
  table?: string;
  record?: Record<string, unknown>;
}

type Listener = (trigger: AutomationTrigger, payload: TriggerPayload) => Promise<void> | void;
let listener: Listener | null = null;

/** El motor de automatizaciones se registra aquí al arrancar (evita dependencias circulares). */
export function setAutomationListener(l: Listener) {
  listener = l;
}

/** Notifica un evento a las automatizaciones (no bloquea a quien lo emite). */
export function fireTrigger(trigger: AutomationTrigger, payload: TriggerPayload = {}) {
  if (!listener) return;
  const l = listener;
  // Fuera de la transacción de quien lo emite: las acciones usan otras tablas.
  setTimeout(() => {
    Promise.resolve(l(trigger, payload)).catch((e) => console.warn('VITA: automatización fallida', e));
  }, 0);
}
