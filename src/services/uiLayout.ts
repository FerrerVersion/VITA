import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { MODULES, MODULE_BY_KEY } from '@/constants/modules';
import { DEFAULT_HOME_VISIBLE, DEFAULT_NAV_CENTER, HOME_SECTIONS, HOME_SECTION_BY_KEY, NAV_CENTER_SLOTS, NAV_FIXED } from '@/constants/homeSections';
import { usePrefs } from '@/hooks/usePrefs';
import { nowISO } from '@/utils/id';

/**
 * Personalización de la interfaz guardada en IndexedDB (tabla `settings`, clave `ui-layout`).
 * Ocultar una sección solo afecta a Inicio: los datos del módulo no se tocan
 * y siguen accesibles desde «Más», la barra lateral y la búsqueda.
 */
export interface UiLayout {
  version: 1;
  home: {
    /** Secciones visibles en Inicio, en el orden en que aparecen. */
    visible: string[];
    /** Secciones ocultas. */
    hidden: string[];
  };
  /** Los tres accesos centrales de la barra inferior, en orden (Inicio y Más son fijos). */
  nav: string[];
  /** Cuentas que se muestran en la sección «Cuenta específica» de Inicio. */
  homeAccounts?: string[];
  updatedAt?: string;
}

export const UI_LAYOUT_KEY = 'ui-layout';
const ALL_HOME = HOME_SECTIONS.map((s) => s.key);
export const NAV_CANDIDATES = MODULES.filter((m) => !NAV_FIXED.includes(m.key)).map((m) => m.key);

const unique = (xs: unknown): string[] => (Array.isArray(xs) ? [...new Set(xs.filter((x): x is string => typeof x === 'string'))] : []);

function normalizeNav(raw: unknown): string[] {
  const nav = unique(raw).filter((k) => MODULE_BY_KEY[k] && !NAV_FIXED.includes(k)).slice(0, NAV_CENTER_SLOTS);
  for (const k of [...DEFAULT_NAV_CENTER, ...NAV_CANDIDATES]) {
    if (nav.length >= NAV_CENTER_SLOTS) break;
    if (!nav.includes(k)) nav.push(k);
  }
  return nav;
}

/** Accesos que había elegido el usuario antes de que la barra se guardase en IndexedDB. */
function legacyNav(): string[] | undefined {
  const items = usePrefs.getState().navItems;
  return Array.isArray(items) && items.length ? items.filter((k) => k !== 'dashboard') : undefined;
}

export function defaultLayout(nav: string[] | undefined = legacyNav()): UiLayout {
  return {
    version: 1,
    home: { visible: [...DEFAULT_HOME_VISIBLE], hidden: ALL_HOME.filter((k) => !DEFAULT_HOME_VISIBLE.includes(k)) },
    nav: normalizeNav(nav ?? DEFAULT_NAV_CENTER),
  };
}

/** Valida lo guardado: descarta claves desconocidas y añade (ocultas) las secciones nuevas. */
export function normalizeLayout(raw: unknown): UiLayout {
  if (!raw || typeof raw !== 'object') return defaultLayout();
  const r = raw as Partial<UiLayout>;
  const visible = unique(r.home?.visible).filter((k) => HOME_SECTION_BY_KEY[k]);
  const hidden = unique(r.home?.hidden).filter((k) => HOME_SECTION_BY_KEY[k] && !visible.includes(k));
  for (const k of ALL_HOME) if (!visible.includes(k) && !hidden.includes(k)) hidden.push(k);
  return { version: 1, home: { visible, hidden }, nav: normalizeNav(r.nav), homeAccounts: unique(r.homeAccounts), updatedAt: r.updatedAt };
}

export async function getUiLayout(): Promise<UiLayout> {
  const row = await db.settings.get(UI_LAYOUT_KEY);
  return row ? normalizeLayout(row.value) : defaultLayout();
}

/** Aplica un cambio sobre la configuración guardada y lo persiste al momento (guardado automático). */
export async function updateUiLayout(change: (l: UiLayout) => UiLayout): Promise<UiLayout> {
  return db.transaction('rw', db.settings, async () => {
    const next = normalizeLayout({ ...change(await getUiLayout()), updatedAt: nowISO() });
    await db.settings.put({ key: UI_LAYOUT_KEY, value: next });
    return next;
  });
}

/** Guarda la configuración inicial (incluida la barra elegida en versiones anteriores) si aún no existe. */
export async function ensureUiLayout(): Promise<void> {
  if (await db.settings.get(UI_LAYOUT_KEY)) return;
  await db.settings.put({ key: UI_LAYOUT_KEY, value: { ...defaultLayout(), updatedAt: nowISO() } });
}

// ——— Operaciones de Inicio ———

export const setHomeVisible = (key: string, on: boolean) =>
  updateUiLayout((l) => {
    const visible = l.home.visible.filter((k) => k !== key);
    const hidden = l.home.hidden.filter((k) => k !== key);
    return on ? { ...l, home: { visible: [...visible, key], hidden } } : { ...l, home: { visible, hidden: [key, ...hidden] } };
  });

export const setHomeOrder = (visible: string[]) =>
  updateUiLayout((l) => ({ ...l, home: { visible, hidden: l.home.hidden.filter((k) => !visible.includes(k)) } }));

export const moveHomeSection = (key: string, delta: number) =>
  updateUiLayout((l) => {
    const v = [...l.home.visible];
    const i = v.indexOf(key);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= v.length) return l;
    [v[i], v[j]] = [v[j], v[i]];
    return { ...l, home: { ...l.home, visible: v } };
  });

export const showAllHome = () =>
  updateUiLayout((l) => ({ ...l, home: { visible: [...l.home.visible, ...ALL_HOME.filter((k) => !l.home.visible.includes(k))], hidden: [] } }));

export const hideAllHome = () => updateUiLayout((l) => ({ ...l, home: { visible: [], hidden: [...l.home.visible, ...l.home.hidden] } }));

export const resetHome = () => updateUiLayout((l) => ({ ...l, home: defaultLayout().home }));

export const setHomeAccounts = (ids: string[]) => updateUiLayout((l) => ({ ...l, homeAccounts: ids }));

// ——— Operaciones de la barra inferior ———

export const setNavSlot = (index: number, key: string) =>
  updateUiLayout((l) => {
    const nav = [...l.nav];
    const existing = nav.indexOf(key);
    // Si el módulo ya estaba en otro hueco, se intercambian.
    if (existing >= 0) nav[existing] = nav[index];
    nav[index] = key;
    return { ...l, nav };
  });

export const setNavOrder = (nav: string[]) => updateUiLayout((l) => ({ ...l, nav }));

export const moveNavSlot = (index: number, delta: number) =>
  updateUiLayout((l) => {
    const nav = [...l.nav];
    const j = index + delta;
    if (j < 0 || j >= nav.length) return l;
    [nav[index], nav[j]] = [nav[j], nav[index]];
    return { ...l, nav };
  });

export const resetNav = () => updateUiLayout((l) => ({ ...l, nav: [...DEFAULT_NAV_CENTER] }));

/** Configuración actual, reactiva. `undefined` solo mientras se lee la base de datos. */
export function useUiLayout(): UiLayout | undefined {
  const res = useLiveQuery(async () => ({ row: await db.settings.get(UI_LAYOUT_KEY) }), []);
  if (!res) return undefined;
  return res.row ? normalizeLayout(res.row.value) : defaultLayout();
}
