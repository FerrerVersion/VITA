import { useEffect } from 'react';
import { evaluateNotifications } from '@/services/notifications';
import { materializeRecurringTransactions } from '@/services/recurring';
import { usePrefs } from './usePrefs';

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
