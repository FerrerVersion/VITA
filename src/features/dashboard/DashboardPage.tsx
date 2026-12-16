import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { LayoutDashboard, SlidersHorizontal } from 'lucide-react';
import { db } from '@/database/db';
import { Page, Stagger } from '@/components/layout/Page';
import { EmptyState } from '@/components/ui/EmptyState';
import { Avatar } from '@/components/ui/Media';
import { useProfile } from '@/hooks/useData';
import { useUiLayout } from '@/services/uiLayout';
import { MODULE_BY_KEY } from '@/constants/modules';
import { capitalize, fmt, greeting, todayISO } from '@/utils/dates';
import { HOME_WIDGETS as BASE_WIDGETS } from './sections';
import { HOME_WIDGETS_V2 } from './sections2';

const HOME_WIDGETS = { ...BASE_WIDGETS, ...HOME_WIDGETS_V2 };

export default function DashboardPage() {
  const profile = useProfile();
  const layout = useUiLayout();
  const today = todayISO();
  const now = new Date();
  // Resumen de tareas para el saludo (independiente de que la sección de tareas esté visible).
  const tasks = useLiveQuery(
    () => db.tasks.filter((t) => t.status !== 'archived' && (t.dueDate === today || (!!t.dueDate && t.dueDate < today && t.status !== 'completed') || (t.status === 'completed' && t.completedAt?.slice(0, 10) === today && !!t.dueDate && t.dueDate <= today))).toArray(),
    [today],
  );
  const name = profile?.name;
  const shortcuts = ['myDay', 'tasks', 'shopping', 'calendar', 'habits', 'finances', 'notes', 'health', 'travel'].map((k) => MODULE_BY_KEY[k]);
  const doneToday = tasks?.filter((t) => t.status === 'completed').length ?? 0;
  const visible = layout?.home.visible.filter((k) => HOME_WIDGETS[k]);

  return (
    <Page wide>
      {/* Cabecera */}
      <motion.header initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="relative mb-6 overflow-hidden rounded-3xl p-5 sm:p-7" style={{ background: 'linear-gradient(135deg, color-mix(in oklab, var(--accent) 22%, var(--surface)), color-mix(in oklab, var(--sky) 14%, var(--surface)))' }}>
        <div aria-hidden className="absolute -top-16 -right-10 size-56 rounded-full opacity-30 blur-2xl" style={{ background: 'var(--accent)' }} />
        <Link to="/ajustes#inicio" aria-label="Personalizar inicio" title="Personalizar inicio" className="absolute top-3 right-3 z-10 flex size-9 items-center justify-center rounded-full bg-surface/70 text-ink-2 backdrop-blur transition-colors hover:bg-surface hover:text-ink sm:top-4 sm:right-4">
          <SlidersHorizontal size={17} />
        </Link>
        <div className="relative flex items-center gap-4 pr-10">
          <Link to="/perfil" aria-label="Perfil" className="hidden sm:block">
            <Avatar photoId={profile?.photoId} name={name || 'Tú'} lastName={profile?.lastName} emoji={profile?.avatar} color={profile?.color} size={64} className="ring-4 ring-white/50" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-accent-ink">{capitalize(fmt(now, "EEEE, d 'de' MMMM"))}</p>
            <h1 className="mt-0.5 font-serif text-[28px] leading-tight font-semibold tracking-tight text-ink sm:text-[34px]">
              {greeting(now)}
              {name ? `, ${name}` : ''}
            </h1>
            <p className="mt-1 text-sm text-ink-2">
              {tasks === undefined
                ? ' '
                : tasks.length === 0
                  ? 'No tienes tareas para hoy. Disfruta del día.'
                  : `${tasks.length - doneToday} ${tasks.length - doneToday === 1 ? 'tarea pendiente' : 'tareas pendientes'} hoy${doneToday ? ` · ${doneToday} completada${doneToday > 1 ? 's' : ''}` : ''}`}
            </p>
          </div>
        </div>
        {/* Accesos rápidos */}
        <div className="scrollbar-none relative -mx-5 mt-5 flex gap-2 overflow-x-auto px-5 sm:-mx-7 sm:px-7">
          {shortcuts.map((m) => (
            <Link key={m.key} to={m.path} className="flex shrink-0 items-center gap-2 rounded-full bg-surface/80 py-1.5 pr-3.5 pl-1.5 text-[13px] font-semibold text-ink shadow-soft backdrop-blur transition-transform hover:-translate-y-0.5">
              <span className="flex size-7 items-center justify-center rounded-full" style={{ background: `color-mix(in oklab, ${m.color} 18%, transparent)`, color: m.color }}>
                <m.icon size={15} />
              </span>
              {m.short ?? m.label}
            </Link>
          ))}
          <Link to="/mas" className="flex shrink-0 items-center rounded-full bg-surface/60 px-3.5 text-[13px] font-semibold text-ink-2">
            Ver todo
          </Link>
        </div>
      </motion.header>

      {!visible ? null : visible.length === 0 ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card p-6">
          <EmptyState icon={LayoutDashboard} title="Tu inicio está vacío" description="Elige en Ajustes qué secciones quieres ver aquí y en qué orden." action={<Link to="/ajustes#inicio" className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white"><SlidersHorizontal size={16} /> Personalizar inicio</Link>} />
        </motion.div>
      ) : (
        <Stagger key={visible.join('|')} className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((k) => {
            const Widget = HOME_WIDGETS[k];
            return <Widget key={k} />;
          })}
        </Stagger>
      )}
      {visible && visible.length > 0 && (
        <div className="mt-6 flex justify-center">
          <Link to="/ajustes#inicio" className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-ink">
            <SlidersHorizontal size={14} /> Personalizar inicio
          </Link>
        </div>
      )}
    </Page>
  );
}
