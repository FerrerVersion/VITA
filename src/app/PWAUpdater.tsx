import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { create } from 'zustand';
import { toast } from '@/components/ui/Toast';

export const useSWState = create<{ needRefresh: boolean; offlineReady: boolean; update: (() => void) | null; check: (() => void) | null; set: (p: Partial<{ needRefresh: boolean; offlineReady: boolean; update: () => void; check: () => void }>) => void }>((set) => ({
  needRefresh: false,
  offlineReady: false,
  update: null,
  check: null,
  set: (p) => set(p),
}));

/** Registra el service worker y avisa cuando hay una versión nueva o la app ya funciona sin conexión. */
export function PWAUpdater() {
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (reg) useSWState.getState().set({ check: () => reg.update() });
    },
  });
  useEffect(() => {
    useSWState.getState().set({ needRefresh, offlineReady, update: () => updateServiceWorker(true) });
    if (needRefresh) toast.info('Hay una nueva versión de VITA', { label: 'Actualizar', onClick: () => updateServiceWorker(true) });
  }, [needRefresh, offlineReady, updateServiceWorker]);
  useEffect(() => {
    if (offlineReady) toast.success('VITA ya funciona sin conexión');
  }, [offlineReady]);
  // Al pulsar una notificación nativa, el SW abre la app; aquí no hace falta más.
  return null;
}
