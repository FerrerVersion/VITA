import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { NotificationCategory } from '@/types/entities';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type MotionPref = 'auto' | 'full' | 'reduced';

export const DEFAULT_NAV = ['dashboard', 'tasks', 'shopping', 'calendar'];

export const NOTIFICATION_CATEGORIES: { key: NotificationCategory; label: string }[] = [
  { key: 'tasks', label: 'Tareas' },
  { key: 'events', label: 'Eventos' },
  { key: 'dates', label: 'Cumpleaños y aniversarios' },
  { key: 'trips', label: 'Viajes' },
  { key: 'plans', label: 'Planes' },
  { key: 'goals', label: 'Objetivos' },
  { key: 'budgets', label: 'Presupuestos' },
  { key: 'inventory', label: 'Stock y caducidad' },
  { key: 'maintenance', label: 'Mantenimiento del hogar' },
  { key: 'vehicles', label: 'Vehículos (ITV, seguro…)' },
  { key: 'pets', label: 'Mascotas y veterinario' },
  { key: 'documents', label: 'Documentos que caducan' },
  { key: 'summary', label: 'Resúmenes diario y semanal' },
  { key: 'habits', label: 'Hábitos y rutinas' },
  { key: 'finance', label: 'Suscripciones, préstamos y facturas' },
  { key: 'homes', label: 'Viviendas y garantías' },
  { key: 'automations', label: 'Automatizaciones' },
];

export interface Prefs {
  theme: ThemeMode;
  accent: string;
  motion: MotionPref;
  language: 'es';
  locale: string;
  currency: string;
  dateFormat: 'eu' | 'iso' | 'us' | 'short';
  timeFormat: '24h' | '12h';
  weekStartsOn: 0 | 1;
  units: 'metric' | 'imperial';
  navItems: string[];
  sidebarCollapsed: boolean;
  views: Record<string, string>;
  recentSearches: string[];
  notif: {
    enabled: Record<NotificationCategory, boolean>;
    native: boolean;
    lookaheadDays: number;
    checkEveryMin: number;
    dailySummaryHour: number;
    weeklySummaryDay: number; // 0-6
    quietStart: string;
    quietEnd: string;
    quietEnabled: boolean;
  };
  set: (patch: Partial<Omit<Prefs, 'set' | 'reset'>>) => void;
  setView: (key: string, value: string) => void;
  reset: () => void;
}

const defaults: Omit<Prefs, 'set' | 'setView' | 'reset'> = {
  theme: 'auto',
  accent: '#78998C',
  motion: 'auto',
  language: 'es',
  locale: 'es-ES',
  currency: 'EUR',
  dateFormat: 'eu',
  timeFormat: '24h',
  weekStartsOn: 1,
  units: 'metric',
  navItems: DEFAULT_NAV,
  sidebarCollapsed: false,
  views: {},
  recentSearches: [],
  notif: {
    enabled: Object.fromEntries(NOTIFICATION_CATEGORIES.map((c) => [c.key, true])) as Record<NotificationCategory, boolean>,
    native: false,
    lookaheadDays: 3,
    checkEveryMin: 15,
    dailySummaryHour: 8,
    weeklySummaryDay: 1,
    quietStart: '23:00',
    quietEnd: '07:30',
    quietEnabled: true,
  },
};

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      ...defaults,
      set: (patch) => set(patch),
      setView: (key, value) => set((s) => ({ views: { ...s.views, [key]: value } })),
      reset: () => set({ ...defaults }),
    }),
    { name: 'vita-prefs', version: 1 },
  ),
);

export const PREF_DEFAULTS = defaults;
