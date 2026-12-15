import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUp, Bell, Database, Download, HardDrive, Info, LayoutGrid, Monitor, Moon, Palette, RefreshCw, RotateCcw, Shield, SlidersHorizontal, Sun, Trash2, Upload, User, Wifi, WifiOff, X, Plus, Smartphone, Eraser } from 'lucide-react';
import { db } from '@/database/db';
import { DB_VERSION } from '@/database/migrations';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge, Field, Input, Segmented, Select, Switch } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { ProgressBar } from '@/components/ui/Progress';
import { toast } from '@/components/ui/Toast';
import { confirm } from '@/components/ui/Confirm';
import { Avatar } from '@/components/ui/Media';
import { usePrefs, NOTIFICATION_CATEGORIES, DEFAULT_NAV } from '@/hooks/usePrefs';
import { useProfile } from '@/hooks/useData';
import { useInstallPrompt, useOnline } from '@/hooks/usePWA';
import { useSWState } from '@/app/PWAUpdater';
import { MODULES, MODULE_BY_KEY } from '@/constants/modules';
import { COLOR_SWATCHES } from '@/constants/options';
import { requestNativePermission, evaluateNotifications } from '@/services/notifications';
import { APP_VERSION, BACKUP_FORMAT, clearTables, deleteAllData, exportBackup, exportTableJSON, importBackup, readBackupManifest, type BackupManifest, type ImportResult } from '@/services/backup';
import { deleteOrphanFiles, findOrphanFiles, requestPersistence, storageEstimate } from '@/storage/files';
import { download, formatBytes } from '@/utils/text';
import { fmt } from '@/utils/dates';
import { cn } from '@/utils/cn';

/** Tablas que pertenecen a cada módulo (para borrar o exportar por módulo). */
const MODULE_TABLES: { key: string; tables: string[] }[] = [
  { key: 'tasks', tables: ['tasks'] },
  { key: 'shopping', tables: ['shoppingLists', 'shoppingItems', 'frequentProducts'] },
  { key: 'calendar', tables: ['events'] },
  { key: 'notes', tables: ['notes'] },
  { key: 'importantDates', tables: ['importantDates'] },
  { key: 'plans', tables: ['plans'] },
  { key: 'memories', tables: ['memories', 'albums'] },
  { key: 'wishlist', tables: ['wishes'] },
  { key: 'contacts', tables: ['contacts'] },
  { key: 'finances', tables: ['transactions', 'settlements'] },
  { key: 'budgets', tables: ['budgets'] },
  { key: 'goals', tables: ['goals', 'goalMilestones'] },
  { key: 'savings', tables: ['savings', 'savingsMovements'] },
  { key: 'travel', tables: ['trips', 'tripItems'] },
  { key: 'destinations', tables: ['destinations'] },
  { key: 'meals', tables: ['meals', 'favoriteMenus'] },
  { key: 'recipes', tables: ['recipes'] },
  { key: 'inventory', tables: ['inventory'] },
  { key: 'maintenance', tables: ['maintenance'] },
  { key: 'pets', tables: ['pets', 'petLogs'] },
  { key: 'vehicles', tables: ['vehicles', 'vehicleRecords'] },
  { key: 'documents', tables: ['documents'] },
  { key: 'notifications', tables: ['notifications'] },
];

const SECTIONS = [
  { id: 'apariencia', label: 'Apariencia', icon: Palette },
  { id: 'navegacion', label: 'Navegación', icon: LayoutGrid },
  { id: 'preferencias', label: 'Preferencias', icon: SlidersHorizontal },
  { id: 'notificaciones', label: 'Notificaciones', icon: Bell },
  { id: 'almacenamiento', label: 'Almacenamiento', icon: HardDrive },
  { id: 'datos', label: 'Copias y datos', icon: Database },
  { id: 'info', label: 'Información', icon: Info },
];

function Section({ id, title, icon: Icon, description, children }: { id: string; title: string; icon: typeof Palette; description?: string; children: ReactNode }) {
  return (
    <section id={id} className="card scroll-mt-24 p-5">
      <header className="mb-4">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Icon size={19} className="text-accent-strong" /> {title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </header>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function Row({ label, description, children }: { label: string; description?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export default function SettingsPage() {
  const profile = useProfile();
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, []);
  return (
    <Page wide>
      <PageHeader title="Ajustes" subtitle="Personaliza VITA y gestiona tus datos" icon={MODULE_BY_KEY.settings.icon} color={MODULE_BY_KEY.settings.color} />
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="hidden lg:block" aria-label="Secciones de ajustes">
          <div className="sticky top-6 space-y-1">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' }); history.replaceState(null, '', `#${s.id}`); }} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-2 hover:bg-surface-2">
                <s.icon size={16} /> {s.label}
              </a>
            ))}
          </div>
        </nav>
        <div className="min-w-0 space-y-5">
          <Link to="/perfil" className="card flex items-center gap-4 p-4 transition-shadow hover:shadow-lift">
            <Avatar photoId={profile?.photoId} name={profile?.name} lastName={profile?.lastName} emoji={profile?.avatar} color={profile?.color} size={52} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{[profile?.name, profile?.lastName].filter(Boolean).join(' ') || 'Tu perfil'}</p>
              <p className="text-sm text-muted">Nombre, foto, avatar y fecha de nacimiento</p>
            </div>
            <User size={18} className="text-muted" />
          </Link>
          <AppearanceSection />
          <NavigationSection />
          <PreferencesSection />
          <NotificationsSection />
          <StorageSection />
          <DataSection />
          <InfoSection />
        </div>
      </div>
    </Page>
  );
}

function AppearanceSection() {
  const { theme, accent, motion, set } = usePrefs();
  return (
    <Section id="apariencia" title="Apariencia" icon={Palette}>
      <Row label="Tema">
        <Segmented value={theme} onChange={(v) => set({ theme: v })} layoutId="theme" options={[{ value: 'light', label: <span className="flex items-center gap-1.5"><Sun size={14} /> Claro</span> }, { value: 'dark', label: <span className="flex items-center gap-1.5"><Moon size={14} /> Oscuro</span> }, { value: 'auto', label: <span className="flex items-center gap-1.5"><Monitor size={14} /> Auto</span> }]} />
      </Row>
      <div>
        <p className="mb-2 font-medium">Color de acento</p>
        <div className="flex flex-wrap gap-2">
          {COLOR_SWATCHES.map((c) => (
            <button key={c} type="button" aria-label={`Acento ${c}`} aria-pressed={accent === c} onClick={() => set({ accent: c })} className={cn('size-9 rounded-full transition-transform hover:scale-110', accent === c && 'ring-2 ring-offset-2 ring-offset-surface')} style={{ background: c, ['--tw-ring-color' as string]: c }} />
          ))}
        </div>
      </div>
      <Row label="Animaciones" description="«Reducidas» minimiza el movimiento en toda la aplicación">
        <Segmented value={motion} onChange={(v) => set({ motion: v })} layoutId="motion" options={[{ value: 'auto', label: 'Sistema' }, { value: 'full', label: 'Completas' }, { value: 'reduced', label: 'Reducidas' }]} />
      </Row>
    </Section>
  );
}

function NavigationSection() {
  const { navItems, set } = usePrefs();
  const candidates = MODULES.filter((m) => !navItems.includes(m.key) && !['settings', 'profile'].includes(m.key));
  const move = (i: number, d: number) => {
    const n = [...navItems];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    set({ navItems: n });
  };
  return (
    <Section id="navegacion" title="Navegación" icon={LayoutGrid} description="Elige hasta 4 accesos para la barra inferior del móvil. «Más» siempre aparece al final.">
      <ul className="space-y-2">
        {navItems.map((k, i) => {
          const m = MODULE_BY_KEY[k];
          if (!m) return null;
          return (
            <li key={k} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2">
              <m.icon size={18} style={{ color: m.color }} />
              <span className="flex-1 font-medium">{m.short ?? m.label}</span>
              <Button size="sm" variant="ghost" icon={ArrowUp} aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)} />
              <Button size="sm" variant="ghost" icon={ArrowDown} aria-label="Bajar" disabled={i === navItems.length - 1} onClick={() => move(i, 1)} />
              <Button size="sm" variant="ghost" icon={X} aria-label="Quitar" disabled={navItems.length <= 1} onClick={() => set({ navItems: navItems.filter((x) => x !== k) })} />
            </li>
          );
        })}
      </ul>
      {navItems.length < 4 && (
        <div className="flex flex-wrap gap-2">
          {candidates.map((m) => (
            <button key={m.key} type="button" onClick={() => set({ navItems: [...navItems, m.key] })} className="flex items-center gap-1.5 rounded-full border border-dashed border-line-strong px-3 py-1.5 text-sm hover:border-accent hover:text-accent-strong">
              <Plus size={13} /> {m.short ?? m.label}
            </button>
          ))}
        </div>
      )}
      <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => set({ navItems: DEFAULT_NAV })}>Restablecer navegación</Button>
    </Section>
  );
}

function PreferencesSection() {
  const p = usePrefs();
  return (
    <Section id="preferencias" title="Preferencias" icon={SlidersHorizontal}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Idioma" htmlFor="pref-lang"><Select id="pref-lang" value="es" disabled options={[{ value: 'es', label: 'Español' }]} /></Field>
        <Field label="Moneda" htmlFor="pref-cur">
          <Select id="pref-cur" value={p.currency} onChange={(e) => p.set({ currency: e.target.value })} options={[{ value: 'EUR', label: 'Euro (€)' }, { value: 'USD', label: 'Dólar estadounidense ($)' }, { value: 'GBP', label: 'Libra esterlina (£)' }, { value: 'MXN', label: 'Peso mexicano (MX$)' }, { value: 'ARS', label: 'Peso argentino (ARS)' }, { value: 'COP', label: 'Peso colombiano (COP)' }, { value: 'CLP', label: 'Peso chileno (CLP)' }, { value: 'CHF', label: 'Franco suizo (CHF)' }]} />
        </Field>
        <Field label="Formato de fecha" htmlFor="pref-date">
          <Select id="pref-date" value={p.dateFormat} onChange={(e) => p.set({ dateFormat: e.target.value as typeof p.dateFormat })} options={[{ value: 'eu', label: '31/12/2026' }, { value: 'short', label: '31 dic 2026' }, { value: 'iso', label: '2026-12-31' }, { value: 'us', label: '12/31/2026' }]} />
        </Field>
        <Field label="Formato de hora" htmlFor="pref-time">
          <Select id="pref-time" value={p.timeFormat} onChange={(e) => p.set({ timeFormat: e.target.value as typeof p.timeFormat })} options={[{ value: '24h', label: '24 horas (18:30)' }, { value: '12h', label: '12 horas (6:30 p. m.)' }]} />
        </Field>
        <Field label="Primer día de la semana" htmlFor="pref-week">
          <Select id="pref-week" value={String(p.weekStartsOn)} onChange={(e) => p.set({ weekStartsOn: Number(e.target.value) as 0 | 1 })} options={[{ value: '1', label: 'Lunes' }, { value: '0', label: 'Domingo' }]} />
        </Field>
      </div>
      <p className="text-xs text-muted">Las unidades de medida son métricas (km, kg, L).</p>
    </Section>
  );
}

function NotificationsSection() {
  const { notif, set } = usePrefs();
  const [perm, setPerm] = useState<string>(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  const upd = (patch: Partial<typeof notif>) => set({ notif: { ...notif, ...patch } });
  return (
    <Section id="notificaciones" title="Notificaciones" icon={Bell} description="Los avisos se calculan en tu dispositivo al abrir la app, al volver a ella y periódicamente mientras está abierta.">
      <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {NOTIFICATION_CATEGORIES.map((c) => (
          <Switch key={c.key} checked={notif.enabled[c.key] !== false} onChange={(v) => upd({ enabled: { ...notif.enabled, [c.key]: v } })} label={c.label} />
        ))}
      </div>
      <div className="border-t border-line pt-4">
        <Switch
          checked={notif.native && perm === 'granted'}
          onChange={async (v) => {
            if (!v) return upd({ native: false });
            const r = await requestNativePermission();
            setPerm(r);
            if (r === 'granted') { upd({ native: true }); toast.success('Notificaciones del sistema activadas'); }
            else toast.warning(r === 'unsupported' ? 'Este navegador no admite notificaciones' : 'Permiso denegado. Puedes cambiarlo en los ajustes del navegador.');
          }}
          label="Notificaciones del sistema"
          description={perm === 'denied' ? 'Bloqueadas por el navegador' : perm === 'unsupported' ? 'No disponibles en este navegador' : 'Además del centro de notificaciones de VITA'}
          disabled={perm === 'unsupported'}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Avisar con antelación" htmlFor="n-look"><Select id="n-look" value={String(notif.lookaheadDays)} onChange={(e) => upd({ lookaheadDays: Number(e.target.value) })} options={[1, 2, 3, 5, 7, 14].map((d) => ({ value: String(d), label: `${d} ${d === 1 ? 'día' : 'días'}` }))} /></Field>
        <Field label="Comprobar cada" htmlFor="n-every"><Select id="n-every" value={String(notif.checkEveryMin)} onChange={(e) => upd({ checkEveryMin: Number(e.target.value) })} options={[5, 15, 30, 60].map((m) => ({ value: String(m), label: `${m} minutos` }))} /></Field>
        <Field label="Resumen diario a las" htmlFor="n-daily"><Select id="n-daily" value={String(notif.dailySummaryHour)} onChange={(e) => upd({ dailySummaryHour: Number(e.target.value) })} options={Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: `${String(h).padStart(2, '0')}:00` }))} /></Field>
      </div>
      <div className="space-y-3 border-t border-line pt-4">
        <Switch checked={notif.quietEnabled} onChange={(v) => upd({ quietEnabled: v })} label="Horario de silencio" description="Sin avisos del sistema en este intervalo (se siguen guardando en el centro)" />
        {notif.quietEnabled && (
          <div className="flex gap-3">
            <Field label="Desde" htmlFor="q-start"><Input id="q-start" type="time" value={notif.quietStart} onChange={(e) => upd({ quietStart: e.target.value })} /></Field>
            <Field label="Hasta" htmlFor="q-end"><Input id="q-end" type="time" value={notif.quietEnd} onChange={(e) => upd({ quietEnd: e.target.value })} /></Field>
          </div>
        )}
      </div>
      <Button size="sm" variant="secondary" icon={RefreshCw} onClick={async () => { const n = await evaluateNotifications(); toast.info(n.length ? `${n.length} avisos nuevos` : 'No hay avisos nuevos'); }}>Comprobar ahora</Button>
    </Section>
  );
}

interface StorageInfo {
  usage: number;
  quota: number;
  persisted: boolean;
  files: number;
  filesSize: number;
  counts: { key: string; label: string; records: number; size: number }[];
  orphans: { count: number; size: number };
}

async function analyzeStorage(): Promise<StorageInfo> {
  const est = await storageEstimate();
  let files = 0;
  let filesSize = 0;
  const fileSizes = new Map<string, number>();
  await db.files.each((f) => {
    files++;
    const s = f.size + (f.thumb?.size ?? 0);
    filesSize += s;
    fileSizes.set(f.id, s);
  });
  const counts: StorageInfo['counts'] = [];
  for (const m of MODULE_TABLES) {
    let records = 0;
    let size = 0;
    for (const t of m.tables) {
      await db.table(t).each((r: Record<string, unknown>) => {
        records++;
        size += JSON.stringify(r).length;
        for (const k of ['photoIds', 'receiptIds']) if (Array.isArray(r[k])) (r[k] as string[]).forEach((id) => (size += fileSizes.get(id) ?? 0));
        for (const k of ['photoId', 'fileId', 'coverId']) if (typeof r[k] === 'string') size += fileSizes.get(r[k] as string) ?? 0;
      });
    }
    counts.push({ key: m.key, label: MODULE_BY_KEY[m.key]?.label ?? m.key, records, size });
  }
  const orphans = await findOrphanFiles();
  return { ...est, files, filesSize, counts: counts.sort((a, b) => b.size - a.size), orphans: { count: orphans.length, size: orphans.reduce((a, o) => a + o.size, 0) } };
}

function StorageSection() {
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    try { setInfo(await analyzeStorage()); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const pct = info?.quota ? (info.usage / info.quota) * 100 : 0;
  return (
    <Section id="almacenamiento" title="Almacenamiento" icon={HardDrive} description="Todo se guarda en este navegador (IndexedDB). VITA nunca borra datos automáticamente.">
      {!info ? <div className="h-24 animate-pulse rounded-xl bg-surface-2" /> : (
        <>
          <div>
            <div className="mb-1.5 flex justify-between text-sm"><span className="font-semibold">{formatBytes(info.usage)} usados</span><span className="text-muted">{info.quota ? `de ${formatBytes(info.quota)} disponibles` : 'Cuota desconocida'}</span></div>
            <ProgressBar value={pct} color={pct > 80 ? 'var(--warning)' : undefined} />
            <p className="mt-1.5 text-xs text-muted">{info.files} archivos ({formatBytes(info.filesSize)}). La cuota la decide el navegador según el espacio libre del dispositivo.</p>
          </div>
          <Row label="Almacenamiento persistente" description={info.persisted ? 'El navegador no borrará tus datos para liberar espacio' : 'El navegador podría liberar espacio si el dispositivo se queda sin él'}>
            {info.persisted ? <Badge color="#36A269"><Shield size={12} className="mr-1 inline" />Activado</Badge> : (
              <Button size="sm" variant="secondary" icon={Shield} onClick={async () => { const ok = await requestPersistence(); toast[ok ? 'success' : 'warning'](ok ? 'Almacenamiento persistente activado' : 'El navegador no lo ha concedido. Instalar VITA como aplicación suele ayudar.'); load(); }}>Solicitar</Button>
            )}
          </Row>
          <Row label="Archivos huérfanos" description={info.orphans.count ? `${info.orphans.count} archivos sin uso (${formatBytes(info.orphans.size)})` : 'No hay archivos sin uso'}>
            <Button size="sm" variant="secondary" icon={Eraser} disabled={!info.orphans.count} onClick={async () => {
              if (!(await confirm({ title: 'Limpiar archivos sin uso', message: `Se eliminarán ${info.orphans.count} imágenes o documentos que ya no pertenecen a ningún registro. Esta acción no se puede deshacer.`, confirmLabel: 'Limpiar', danger: true }))) return;
              const del = await deleteOrphanFiles();
              toast.success(`${del.length} archivos eliminados`);
              load();
            }}>Limpiar</Button>
          </Row>
          <div>
            <p className="mb-2 font-medium">Uso por módulo</p>
            <ul className="divide-y divide-line rounded-xl border border-line text-sm">
              {info.counts.filter((c) => c.records).map((c) => (
                <li key={c.key} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="truncate">{c.label}</span>
                  <span className="shrink-0 text-muted tabular">{c.records} reg. · {formatBytes(c.size)}</span>
                </li>
              ))}
              {!info.counts.some((c) => c.records) && <li className="px-3 py-3 text-muted">Aún no hay datos guardados.</li>}
            </ul>
          </div>
          <Button size="sm" variant="ghost" icon={RefreshCw} loading={loading} onClick={load}>Volver a analizar</Button>
        </>
      )}
    </Section>
  );
}

function DataSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [opts, setOpts] = useState({ files: true, prefs: true });
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ file: File; manifest: BackupManifest } | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [moduleKey, setModuleKey] = useState('tasks');

  const doExport = async () => {
    setBusy(true);
    try {
      const blob = await exportBackup({ files: opts.files, prefs: opts.prefs });
      download(blob, `vita-copia-${fmt(new Date(), 'yyyy-MM-dd-HHmm')}.vita`);
      localStorage.setItem('vita-last-backup', new Date().toISOString());
      toast.success(`Copia creada (${formatBytes(blob.size)})`);
    } catch (e) {
      toast.error(`No se pudo exportar: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const pick = async (file?: File) => {
    if (!file) return;
    try {
      const { manifest } = await readBackupManifest(file);
      if (manifest.format > BACKUP_FORMAT || manifest.dbVersion > DB_VERSION) {
        toast.error('Esta copia se creó con una versión más reciente de VITA. Actualiza la aplicación para importarla.');
        return;
      }
      setMode('merge');
      setPending({ file, manifest });
    } catch (e) {
      toast.error((e as Error).message || 'El archivo no es una copia válida de VITA');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const doImport = async () => {
    if (!pending) return;
    if (mode === 'replace' && !(await confirm({ title: '¿Reemplazar todos tus datos?', message: 'Se borrarán todos los datos actuales de este dispositivo y se sustituirán por los de la copia. Esta acción no se puede deshacer.', confirmLabel: 'Reemplazar', danger: true }))) return;
    setBusy(true);
    try {
      const r = await importBackup(pending.file, mode);
      setPending(null);
      setResult(r);
    } catch (e) {
      toast.error(`Error al importar: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const lastBackup = localStorage.getItem('vita-last-backup');
  const mod = MODULE_TABLES.find((m) => m.key === moduleKey)!;

  return (
    <Section id="datos" title="Copias de seguridad y datos" icon={Database} description="Tus datos solo existen en este dispositivo. Haz copias periódicas para no perderlos y para pasarlos a otro dispositivo.">
      <div className="rounded-2xl bg-surface-2 p-4">
        <p className="font-semibold">Exportar copia completa (.vita)</p>
        <p className="mb-3 text-sm text-muted">{lastBackup ? `Última copia: ${fmt(new Date(lastBackup), "d MMM yyyy 'a las' HH:mm")}` : 'Aún no has hecho ninguna copia.'}</p>
        <div className="mb-3 flex flex-wrap gap-x-6 gap-y-2">
          <Switch checked={opts.files} onChange={(v) => setOpts({ ...opts, files: v })} label="Incluir fotos y documentos" />
          <Switch checked={opts.prefs} onChange={(v) => setOpts({ ...opts, prefs: v })} label="Incluir preferencias" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" icon={Download} loading={busy} onClick={doExport}>Exportar copia</Button>
          <Button variant="secondary" icon={Upload} disabled={busy} onClick={() => fileRef.current?.click()}>Importar / restaurar</Button>
          <input ref={fileRef} type="file" accept=".vita,application/zip" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </div>
      </div>

      <div className="rounded-2xl border border-line p-4">
        <p className="mb-3 font-semibold">Datos por módulo</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select value={moduleKey} onChange={(e) => setModuleKey(e.target.value)} options={MODULE_TABLES.map((m) => ({ value: m.key, label: MODULE_BY_KEY[m.key]?.label ?? m.key }))} aria-label="Módulo" className="sm:max-w-xs" />
          <Button variant="secondary" icon={Download} onClick={async () => {
            for (const t of mod.tables) download(await exportTableJSON(t), `vita-${t}-${fmt(new Date(), 'yyyy-MM-dd')}.json`);
          }}>Exportar JSON</Button>
          <Button variant="ghost" icon={Trash2} className="text-danger" onClick={async () => {
            const n = (await Promise.all(mod.tables.map((t) => db.table(t).count()))).reduce((a, b) => a + b, 0);
            if (!n) return toast.info('Este módulo no tiene datos');
            if (!(await confirm({ title: `¿Eliminar los datos de ${MODULE_BY_KEY[mod.key]?.label}?`, message: `Se eliminarán ${n} registros de forma permanente. Te recomendamos exportar una copia antes.`, confirmLabel: 'Eliminar', danger: true }))) return;
            await clearTables(mod.tables);
            await deleteOrphanFiles();
            toast.success('Datos del módulo eliminados');
          }}>Eliminar datos</Button>
        </div>
      </div>

      <div className="rounded-2xl border border-danger/30 p-4">
        <p className="font-semibold text-danger">Zona peligrosa</p>
        <p className="mb-3 text-sm text-muted">Estas acciones no se pueden deshacer.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon={Trash2} onClick={async () => {
            if (!(await confirm({ title: '¿Eliminar todos los datos?', message: 'Se borrarán todas las tareas, listas, eventos, fotos, documentos y demás registros. Tu configuración se mantiene.', confirmLabel: 'Eliminar todo', danger: true }))) return;
            const profile = await db.profile.get('me');
            await deleteAllData();
            if (profile) await db.profile.put(profile);
            toast.success('Todos los datos se han eliminado');
          }}>Eliminar todos los datos</Button>
          <Button variant="secondary" icon={RotateCcw} onClick={async () => {
            if (!(await confirm({ title: '¿Restablecer VITA?', message: 'Se borrarán todos los datos, el perfil y las preferencias, y volverás a la pantalla de bienvenida.', confirmLabel: 'Restablecer', danger: true }))) return;
            await deleteAllData();
            localStorage.removeItem('vita-prefs');
            localStorage.removeItem('vita-last-backup');
            window.location.assign(`${import.meta.env.BASE_URL}bienvenida`);
          }}>Restablecer la aplicación</Button>
        </div>
      </div>

      <Modal open={!!pending} onClose={() => setPending(null)} title="Importar copia de seguridad" footer={<><Button variant="ghost" onClick={() => setPending(null)}>Cancelar</Button><Button variant={mode === 'replace' ? 'danger' : 'primary'} loading={busy} onClick={doImport}>{mode === 'replace' ? 'Reemplazar datos' : 'Combinar datos'}</Button></>}>
        {pending && (
          <div className="space-y-4">
            <div className="rounded-xl bg-surface-2 p-3 text-sm">
              <p><b>Creada:</b> {fmt(new Date(pending.manifest.exportedAt), "d MMM yyyy, HH:mm")}</p>
              <p><b>Versión de VITA:</b> {pending.manifest.appVersion}</p>
              <p><b>Registros:</b> {Object.values(pending.manifest.tables).reduce((a, b) => a + b, 0)} · <b>Archivos:</b> {pending.manifest.files}</p>
            </div>
            <Segmented value={mode} onChange={setMode} layoutId="import-mode" options={[{ value: 'merge', label: 'Combinar' }, { value: 'replace', label: 'Reemplazar todo' }]} />
            <p className="text-sm text-muted">{mode === 'merge' ? 'Se añadirán los registros nuevos y se actualizarán los que sean más recientes en la copia. No se crean duplicados.' : 'Se borrarán los datos actuales y se restaurará exactamente el contenido de la copia.'}</p>
          </div>
        )}
      </Modal>
      <Modal open={!!result} onClose={() => setResult(null)} title="Importación completada" size="sm" footer={<Button variant="primary" onClick={() => setResult(null)}>Aceptar</Button>}>
        {result && (
          <div className="space-y-2 text-sm">
            <p><b>{result.added}</b> registros añadidos</p>
            <p><b>{result.updated}</b> registros actualizados</p>
            <p><b>{result.skipped}</b> sin cambios (ya existían)</p>
            <p><b>{result.files}</b> archivos restaurados</p>
          </div>
        )}
      </Modal>
    </Section>
  );
}

function InfoSection() {
  const online = useOnline();
  const { canInstall, installed, install } = useInstallPrompt();
  const sw = useSWState();
  const [checking, setChecking] = useState(false);
  return (
    <Section id="info" title="Información de la aplicación" icon={Info}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-surface-2 p-3 text-sm"><p className="text-muted">Versión</p><p className="font-semibold">VITA {APP_VERSION} · BD v{DB_VERSION}</p></div>
        <div className="rounded-xl bg-surface-2 p-3 text-sm"><p className="text-muted">Conexión</p><p className="flex items-center gap-1.5 font-semibold">{online ? <><Wifi size={14} /> En línea</> : <><WifiOff size={14} /> Sin conexión</>}</p></div>
        <div className="rounded-xl bg-surface-2 p-3 text-sm"><p className="text-muted">Modo sin conexión</p><p className="font-semibold">{sw.offlineReady || navigator.serviceWorker?.controller ? 'Disponible' : 'Preparándose…'}</p></div>
        <div className="rounded-xl bg-surface-2 p-3 text-sm"><p className="text-muted">Instalación</p><p className="font-semibold">{installed ? 'Instalada como aplicación' : 'En el navegador'}</p></div>
      </div>
      <div className="flex flex-wrap gap-2">
        {canInstall && <Button variant="primary" icon={Smartphone} onClick={async () => { if (await install()) toast.success('VITA instalada'); }}>Instalar VITA</Button>}
        {sw.needRefresh ? (
          <Button variant="primary" icon={RefreshCw} onClick={() => sw.update?.()}>Actualizar a la nueva versión</Button>
        ) : (
          <Button variant="secondary" icon={RefreshCw} loading={checking} disabled={!sw.check} onClick={async () => { setChecking(true); try { await sw.check?.(); toast.info('Comprobación realizada. Si hay una versión nueva, te avisaremos.'); } finally { setChecking(false); } }}>Buscar actualizaciones</Button>
        )}
      </div>
      {!installed && !canInstall && <p className="text-xs text-muted">Para instalarla en iPhone o iPad: botón Compartir → «Añadir a pantalla de inicio». En otros navegadores, busca «Instalar aplicación» en el menú.</p>}
      <p className="text-sm text-muted">VITA es una aplicación personal y privada: sin cuentas, sin servidores, sin publicidad y sin conexión a servicios externos. Tus datos nunca salen de este dispositivo salvo que exportes una copia.</p>
    </Section>
  );
}
