import { NavLink } from 'react-router';
import { motion } from 'motion/react';
import { PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { MODULES, SECTIONS } from '@/constants/modules';
import { usePrefs } from '@/hooks/usePrefs';
import { useProfile, useUnreadCount } from '@/hooks/useData';
import { LogoMark, Wordmark } from '@/components/shared/Logo';
import { Avatar } from '@/components/ui/Media';
import { QuickCreate } from './QuickCreate';
import { useSearchPalette } from './CommandPalette';
import { cn } from '@/utils/cn';

export function Sidebar() {
  const collapsed = usePrefs((s) => s.sidebarCollapsed);
  const set = usePrefs((s) => s.set);
  const profile = useProfile();
  const unread = useUnreadCount();
  const openSearch = useSearchPalette((s) => s.set);
  return (
    <motion.aside
      data-sidebar
      animate={{ width: collapsed ? 76 : 268 }}
      transition={{ type: 'spring', stiffness: 400, damping: 40 }}
      className="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-elev/70 lg:flex"
    >
      <div className={cn('flex items-center gap-2.5 px-5 pt-5 pb-4', collapsed && 'justify-center px-0')}>
        <LogoMark size={34} />
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <Wordmark className="text-ink" />
            <p className="mt-0.5 text-[10.5px] font-medium tracking-wide text-muted">Life in harmony</p>
          </div>
        )}
      </div>
      <div className={cn('flex gap-2 px-4 pb-3', collapsed && 'flex-col items-center px-0')}>
        <QuickCreate variant={collapsed ? 'sidebar-collapsed' : 'sidebar'} />
        <button
          type="button"
          onClick={() => openSearch(true)}
          aria-label="Buscar (Ctrl+K)"
          title="Buscar (Ctrl+K)"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink-2 hover:bg-surface-2"
        >
          <Search size={17} />
        </button>
      </div>
      <nav className="scrollbar-none flex-1 overflow-y-auto px-3 pb-4" aria-label="Navegación principal">
        {SECTIONS.map((section) => (
          <div key={section} className="mt-3 first:mt-1">
            {!collapsed ? <p className="px-3 pb-1 text-[11px] font-bold tracking-[0.08em] text-muted uppercase">{section}</p> : <div className="mx-auto my-2 h-px w-6 bg-line" />}
            {MODULES.filter((m) => m.section === section && m.key !== 'profile').map((m) => (
              <NavLink
                key={m.key}
                to={m.path}
                end={m.path === '/' || m.key === 'finances' || m.key === 'travel'}
                title={collapsed ? m.label : undefined}
                className={({ isActive }) =>
                  cn('relative flex h-9 items-center gap-3 rounded-xl px-3 text-[14px] font-medium transition-colors', collapsed && 'justify-center px-0', isActive ? 'text-ink' : 'text-ink-2 hover:bg-surface-2 hover:text-ink')
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="sidebar-active" className="absolute inset-0 rounded-xl bg-accent-soft" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                    <m.icon size={18} className="relative shrink-0" style={{ color: isActive ? 'var(--accent-ink)' : undefined }} strokeWidth={isActive ? 2.3 : 1.9} />
                    {!collapsed && <span className="relative truncate">{m.label}</span>}
                    {m.key === 'notifications' && unread > 0 && (
                      <span className={cn('relative ml-auto rounded-full bg-danger px-1.5 text-[11px] font-bold text-white tabular', collapsed && 'absolute top-0.5 right-2 ml-0')}>{unread}</span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className={cn('flex items-center gap-2 border-t border-line p-3', collapsed && 'flex-col')}>
        <NavLink to="/perfil" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 hover:bg-surface-2">
          <Avatar photoId={profile?.photoId} name={profile?.name || 'Tú'} lastName={profile?.lastName} emoji={profile?.avatar} color={profile?.color} size={32} />
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{profile?.name || 'Tu perfil'}</span>
              <span className="block text-[11px] text-muted">Datos solo en este dispositivo</span>
            </span>
          )}
        </NavLink>
        <button type="button" onClick={() => set({ sidebarCollapsed: !collapsed })} aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'} className="flex size-9 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink">
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>
    </motion.aside>
  );
}
