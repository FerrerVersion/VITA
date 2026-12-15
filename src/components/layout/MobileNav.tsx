import { NavLink, useLocation, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Bell, LayoutGrid, Search } from 'lucide-react';
import { MODULE_BY_KEY } from '@/constants/modules';
import { defaultLayout, useUiLayout } from '@/services/uiLayout';
import { useProfile, useUnreadCount } from '@/hooks/useData';
import { LogoMark, Wordmark } from '@/components/shared/Logo';
import { Avatar } from '@/components/ui/Media';
import { IconButton } from '@/components/ui/Button';
import { useSearchPalette } from './CommandPalette';
import { cn } from '@/utils/cn';

export function BottomNav() {
  const layout = useUiLayout() ?? defaultLayout();
  const loc = useLocation();
  // Inicio y Más son fijos; los tres accesos centrales se eligen en Ajustes → Navegación.
  const items = [
    MODULE_BY_KEY.dashboard,
    ...layout.nav.map((k) => MODULE_BY_KEY[k]).filter(Boolean),
    { key: 'more', label: 'Más', path: '/mas', icon: LayoutGrid, color: '' },
  ];
  const activeKey = items.find((m) => (m.path === '/' ? loc.pathname === '/' : loc.pathname.startsWith(m.path)))?.key ?? (loc.pathname !== '/' ? 'more' : '');
  return (
    <nav aria-label="Navegación inferior" data-hide-on-keyboard className="glass fixed inset-x-0 bottom-0 z-50 border-t border-line px-safe pb-safe lg:hidden">
      <div className="mx-auto grid h-[66px] max-w-lg grid-cols-5 items-stretch px-1">
        {items.map((m) => {
          const active = activeKey === m.key;
          const label = 'short' in m && m.short ? m.short : m.label;
          return (
            <NavLink key={m.key} to={m.path} title={m.label} className="relative flex min-w-0 flex-col items-center justify-center gap-1 px-0.5" aria-current={active ? 'page' : undefined}>
              {active && <motion.span layoutId="bottom-active" className="absolute top-1.5 h-8 w-[min(3.5rem,90%)] rounded-full bg-accent-soft" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <m.icon size={21} strokeWidth={active ? 2.4 : 1.9} className={cn('relative shrink-0 transition-colors', active ? 'text-accent-ink' : 'text-muted')} />
              <span className={cn('relative block w-full truncate text-center text-[10.5px] leading-tight font-semibold transition-colors', active ? 'text-ink' : 'text-muted')}>{label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

export function MobileTopBar() {
  const nav = useNavigate();
  const profile = useProfile();
  const unread = useUnreadCount();
  const openSearch = useSearchPalette((s) => s.set);
  return (
    <header className="glass sticky top-0 z-40 border-b border-line/60 pt-safe lg:hidden">
      <div className="flex h-14 items-center gap-2 px-4">
        <button type="button" onClick={() => nav('/')} className="flex items-center gap-2" aria-label="Inicio">
          <LogoMark size={28} />
          <Wordmark className="text-[18px] text-ink" />
        </button>
        <div className="flex-1" />
        <IconButton icon={Search} label="Buscar" onClick={() => openSearch(true)} />
        <IconButton icon={Bell} label="Notificaciones" badge={unread} onClick={() => nav('/notificaciones')} />
        <button type="button" onClick={() => nav('/perfil')} aria-label="Perfil" className="ml-1">
          <Avatar photoId={profile?.photoId} name={profile?.name || 'Tú'} emoji={profile?.avatar} color={profile?.color} size={32} />
        </button>
      </div>
    </header>
  );
}
