import { useEffect } from 'react';
import { evaluateNotifications } from '@/services/notifications';
import { materializeRecurringTransactions } from '@/services/recurring';
import { usePrefs } from './usePrefs';
import { autoPurgeTrash } from '@/services/system/trash';

/** El motor de automatizaciones se carga aparte (no engorda el arranque). */
const automations = () =>
  import('@/services/automations/run').then((m) => {
    m.startAutomationEngine();
    return m;
  });

/**
 * Tareas locales periódicas: genera movimientos recurrentes y evalúa recordatorios
 * al abrir la app, al recuperar el foco y cada X minutos mientras está activa.
 */
export function useBackgroundJobs(enabled: boolean) {
  const every = usePrefs((s) => s.notif.checkEveryMin);
  useEffect(() => {
    if (!enabled) return;
    const run = async () => {
      try {
        await materializeRecurringTransactions();
        await evaluateNotifications();
        await autoPurgeTrash();
        await (await automations()).runScheduledAutomations();
      } catch (e) {
        console.warn('VITA: no se pudieron evaluar los recordatorios', e);
      }
    };
    run();
    const onVisible = () => document.visibilityState === 'visible' && run();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', run);
    const id = window.setInterval(run, Math.max(1, every) * 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', run);
      clearInterval(id);
    };
  }, [enabled, every]);
}
