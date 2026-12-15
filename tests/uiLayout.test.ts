import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/database/db';
import { HOME_SECTIONS, DEFAULT_HOME_VISIBLE, DEFAULT_NAV_CENTER } from '@/constants/homeSections';
import { exportBackup, importBackup } from '@/services/backup';
import {
  ensureUiLayout, getUiLayout, hideAllHome, moveHomeSection, moveNavSlot, normalizeLayout, resetHome, resetNav, setHomeOrder, setHomeVisible, setNavSlot, showAllHome, UI_LAYOUT_KEY,
} from '@/services/uiLayout';
import { usePrefs } from '@/hooks/usePrefs';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  usePrefs.setState({ navItems: ['dashboard', 'tasks', 'shopping', 'calendar'] });
});

describe('Personalización de Inicio y navegación (IndexedDB)', () => {
  it('usa los valores predeterminados y los guarda en la tabla settings', async () => {
    const l = await getUiLayout();
    expect(l.home.visible).toEqual(DEFAULT_HOME_VISIBLE);
    expect(l.home.visible.length + l.home.hidden.length).toBe(HOME_SECTIONS.length);
    expect(l.nav).toEqual(DEFAULT_NAV_CENTER);
    await ensureUiLayout();
    expect(await db.settings.get(UI_LAYOUT_KEY)).toBeTruthy();
  });

  it('activa, desactiva y reordena secciones conservando el orden', async () => {
    await setHomeVisible('pets', true);
    expect((await getUiLayout()).home.visible.at(-1)).toBe('pets');
    await setHomeVisible('tasks', false);
    let l = await getUiLayout();
    expect(l.home.visible).not.toContain('tasks');
    expect(l.home.hidden).toContain('tasks');
    await setHomeOrder(['pets', 'activity', 'calendar']);
    l = await getUiLayout();
    expect(l.home.visible).toEqual(['pets', 'activity', 'calendar']);
    // Lo que no está en la lista nueva queda oculto, nunca se pierde.
    expect(l.home.visible.length + l.home.hidden.length).toBe(HOME_SECTIONS.length);
    await moveHomeSection('calendar', -1);
    expect((await getUiLayout()).home.visible).toEqual(['pets', 'calendar', 'activity']);
    await moveHomeSection('pets', -1); // ya es el primero: no cambia
    expect((await getUiLayout()).home.visible[0]).toBe('pets');
  });

  it('activar todas, desactivar todas y restaurar', async () => {
    await showAllHome();
    expect((await getUiLayout()).home.visible).toHaveLength(HOME_SECTIONS.length);
    await hideAllHome();
    expect((await getUiLayout()).home.visible).toHaveLength(0);
    await resetHome();
    expect((await getUiLayout()).home.visible).toEqual(DEFAULT_HOME_VISIBLE);
  });

  it('ocultar secciones no borra datos', async () => {
    await db.tasks.add({ id: 't1', title: 'Hola', status: 'pending', priority: 'medium', createdAt: '', updatedAt: '' } as never);
    await hideAllHome();
    expect(await db.tasks.count()).toBe(1);
  });

  it('barra inferior: sustituye, intercambia y reordena los 3 accesos centrales', async () => {
    await setNavSlot(1, 'recipes');
    expect((await getUiLayout()).nav).toEqual(['tasks', 'recipes', 'calendar']);
    await setNavSlot(0, 'calendar'); // ya estaba en el hueco 2 → se intercambian
    expect((await getUiLayout()).nav).toEqual(['calendar', 'recipes', 'tasks']);
    await moveNavSlot(2, -1);
    expect((await getUiLayout()).nav).toEqual(['calendar', 'tasks', 'recipes']);
    await resetNav();
    expect((await getUiLayout()).nav).toEqual(DEFAULT_NAV_CENTER);
  });

  it('normaliza datos corruptos o de versiones antiguas', () => {
    const l = normalizeLayout({ home: { visible: ['tasks', 'tasks', 'nope', 42] }, nav: ['dashboard', 'notes', 'zzz'] });
    expect(l.home.visible).toEqual(['tasks']);
    expect(l.home.hidden).toHaveLength(HOME_SECTIONS.length - 1);
    expect(l.nav).toHaveLength(3);
    expect(l.nav[0]).toBe('notes');
    expect(l.nav).not.toContain('dashboard');
  });

  it('migra la barra elegida en versiones anteriores (localStorage)', async () => {
    usePrefs.setState({ navItems: ['dashboard', 'notes', 'travel'] });
    await ensureUiLayout();
    expect((await getUiLayout()).nav).toEqual(['notes', 'travel', 'tasks']);
  });

  it('la configuración viaja en las copias de seguridad', async () => {
    await setHomeOrder(['activity', 'pets']);
    await setNavSlot(0, 'documents');
    const blob = await exportBackup({ files: false, prefs: false });
    await Promise.all(db.tables.map((t) => t.clear()));
    await importBackup(blob, 'replace');
    const l = await getUiLayout();
    expect(l.home.visible).toEqual(['activity', 'pets']);
    expect(l.nav[0]).toBe('documents');
  });
});
