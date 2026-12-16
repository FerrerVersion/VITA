import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, BellOff, CheckCheck, RefreshCw, Settings2, Trash2, X } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { toast } from '@/components/ui/Toast';
import { confirm } from '@/components/ui/Confirm';
import { evaluateNotifications } from '@/services/notifications';
import { NOTIFICATION_CATEGORIES } from '@/hooks/usePrefs';
import { MODULE_BY_KEY } from '@/constants/modules';
import { relativeFromNow } from '@/utils/dates';
import { cn } from '@/utils/cn';
import type { AppNotification } from '@/types/entities';
import { Menu } from '@/components/ui/Menu';
import { AlarmClock } from 'lucide-react';
import { addDays, addHours } from 'date-fns';

const setTime = (d: Date, h: number) => { const x = new Date(d); x.setHours(h, 0, 0, 0); return x; };
async function snooze(n: AppNotification, until: Date) {
  if (until.getTime() <= Date.now()) until = addHours(new Date(), 1);
  await db.notifications.update(n.id, { snoozedUntil: until.toISOString(), read: 1 });
  toast.info(`Pospuesta hasta ${until.toLocaleString('es-ES', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}`);
}

export default function NotificationsPage() {
  const meta = MODULE_BY_KEY.notifications;
  const nav = useNavigate();
  const [filter, setFilter] = useState<'all' | 'unread' | string>('all');
  const list = useLiveQuery(() => db.notifications.orderBy('createdAt').reverse().toArray(), []);
  const [grouped, setGrouped] = useState(false);
  const nowIso = new Date().toISOString();
  const isSnoozed = (n: AppNotification) => !!n.snoozedUntil && n.snoozedUntil > nowIso;
  const all = (list ?? []).filter((n) => !n.dismissed && !isSnoozed(n));
  const snoozed = (list ?? []).filter((n) => !n.dismissed && isSnoozed(n));
  const shown = filter === 'snoozed' ? snoozed : all.filter((n) => (filter === 'all' ? true : filter === 'unread' ? !n.read : n.category === filter));
  const groups = grouped ? NOTIFICATION_CATEGORIES.map((c) => ({ key: c.key, label: c.label, items: shown.filter((n) => n.category === c.key) })).filter((g) => g.items.length) : [{ key: 'all', label: '', items: shown }];
  const unread = all.filter((n) => !n.read).length;
  const cats = NOTIFICATION_CATEGORIES.filter((c) => all.some((n) => n.category === c.key));

  const open = async (n: AppNotification) => {
    if (!n.read) await db.notifications.update(n.id, { read: 1 });
    if (n.link) nav(n.link);
  };

  return (
    <Page>
      <PageHeader
        title="Notificaciones"
        subtitle={unread ? `${unread} sin leer` : 'Estás al día'}
        icon={meta.icon}
        color={meta.color}
        actions={<>
          <IconButton icon={RefreshCw} label="Comprobar ahora" onClick={async () => { const n = await evaluateNotifications(); toast.info(n.length ? `${n.length} avisos nuevos` : 'No hay avisos nuevos'); }} />
          <Link to="/ajustes#notificaciones"><IconButton icon={Settings2} label="Configurar" /></Link>
        </>}
      />
      {all.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 scrollbar-none">
            <Chip active={filter === 'all'} onClick={() => setFilter('all')}>Todas</Chip>
            <Chip active={filter === 'unread'} onClick={() => setFilter('unread')}>Sin leer{unread ? ` (${unread})` : ''}</Chip>
            {cats.map((c) => <Chip key={c.key} active={filter === c.key} onClick={() => setFilter(c.key)}>{c.label}</Chip>)}
            {snoozed.length > 0 && <Chip active={filter === 'snoozed'} onClick={() => setFilter('snoozed')}>Pospuestas ({snoozed.length})</Chip>}
            <Chip active={grouped} onClick={() => setGrouped(!grouped)}>Agrupar por tipo</Chip>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" icon={CheckCheck} disabled={!unread} onClick={async () => { await db.notifications.where('read').equals(0).modify({ read: 1 }); toast.success('Todo marcado como leído'); }}>Marcar todo leído</Button>
            <Button size="sm" variant="ghost" icon={Trash2} onClick={async () => {
              if (await confirm({ title: '¿Vaciar notificaciones?', message: 'Se eliminarán todas las notificaciones. No se volverán a mostrar los mismos avisos.', confirmLabel: 'Vaciar', danger: true })) {
                await db.notifications.toCollection().modify({ read: 1, dismissed: 1 });
                toast.success('Notificaciones eliminadas');
              }
            }}>Vaciar</Button>
          </div>
        </div>
      )}
      {shown.length === 0 ? (
        <EmptyState icon={unread || filter !== 'all' ? BellOff : Bell} title={filter === 'all' ? 'Sin notificaciones' : 'Nada por aquí'} description="VITA te avisará de tareas, eventos, cumpleaños, caducidades, presupuestos y mucho más. Todo se calcula en tu dispositivo." color={meta.color} />
      ) : (
        <div className="space-y-5">{groups.map((g) => (
        <section key={g.key}>
        {g.label && <h2 className="mb-2 px-1 text-xs font-bold tracking-wider text-muted uppercase">{g.label} · {g.items.length}</h2>}
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {g.items.map((n) => (
              <motion.li key={n.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }}>
                <div className={cn('group flex items-start gap-3 rounded-2xl border p-3.5 transition-colors', n.read ? 'border-line bg-surface' : 'border-accent/30 bg-accent-soft/50')}>
                  <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-accent')} />
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => open(n)}>
                    <p className="font-semibold">{n.title}</p>
                    {n.body && <p className="mt-0.5 text-sm text-ink-2">{n.body}</p>}
                    <p className="mt-1 text-xs text-muted">{NOTIFICATION_CATEGORIES.find((c) => c.key === n.category)?.label} · {isSnoozed(n) ? `Pospuesta hasta ${new Date(n.snoozedUntil!).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : relativeFromNow(n.createdAt)}</p>
                  </button>
                  <div className="flex shrink-0 gap-0.5">
                    {!n.read && <IconButton icon={CheckCheck} label="Marcar como leída" size="sm" onClick={() => db.notifications.update(n.id, { read: 1 })} />}
                    <Menu label="Posponer" trigger={(o) => <IconButton icon={AlarmClock} label="Posponer" size="sm" onClick={o} />} items={[
                      { label: 'Dentro de 1 hora', onSelect: () => snooze(n, addHours(new Date(), 1)) },
                      { label: 'Esta tarde (18:00)', onSelect: () => snooze(n, setTime(new Date(), 18)) },
                      { label: 'Mañana (9:00)', onSelect: () => snooze(n, setTime(addDays(new Date(), 1), 9)) },
                      { label: 'La próxima semana', onSelect: () => snooze(n, setTime(addDays(new Date(), 7), 9)) },
                      ...(isSnoozed(n) ? [{ label: 'Mostrar ahora', onSelect: () => db.notifications.update(n.id, { snoozedUntil: undefined, read: 0 }) }] : []),
                    ]} />
                    <IconButton icon={X} label="Eliminar" size="sm" onClick={() => db.notifications.update(n.id, { read: 1, dismissed: 1 })} />
                  </div>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        </section>))}
        </div>
      )}
    </Page>
  );
}
