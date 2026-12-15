import { useEffect, useState, useSyncExternalStore } from 'react';
import { create } from 'zustand';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const useInstallStore = create<{ event: BeforeInstallPromptEvent | null; set: (e: BeforeInstallPromptEvent | null) => void }>((set) => ({ event: null, set: (event) => set({ event }) }));

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useInstallStore.getState().set(e as BeforeInstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => useInstallStore.getState().set(null));
}

export function useInstallPrompt() {
  const event = useInstallStore((s) => s.event);
  const installed = useStandalone();
  return {
    canInstall: !!event && !installed,
    installed,
    install: async () => {
      if (!event) return false;
      await event.prompt();
      const choice = await event.userChoice;
      useInstallStore.getState().set(null);
      return choice.outcome === 'accepted';
    },
  };
}

export function useStandalone() {
  const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)');
    const update = () => setStandalone(mq.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return standalone;
}

export function useOnline() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener('online', cb);
      window.addEventListener('offline', cb);
      return () => {
        window.removeEventListener('online', cb);
        window.removeEventListener('offline', cb);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}
