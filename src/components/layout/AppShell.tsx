import { Suspense } from 'react';
import { useLocation, useOutlet } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Sidebar } from './Sidebar';
import { BottomNav, MobileTopBar } from './MobileNav';
import { QuickCreate } from './QuickCreate';
import { CommandPalette } from './CommandPalette';
import { Page } from './Page';
import { ListSkeleton, Skeleton } from '@/components/ui/Skeleton';

export function PageFallback() {
  return (
    <Page>
      <Skeleton className="mb-6 h-9 w-56" />
      <ListSkeleton rows={6} />
    </Page>
  );
}

export function AppShell() {
  const loc = useLocation();
  const outlet = useOutlet();
  const section = loc.pathname.split('/')[1] || 'home';
  return (
    <div className="flex min-h-dvh w-full max-w-full">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col px-safe">
        <MobileTopBar />
        <main id="main" className="min-w-0 flex-1">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={section + (loc.pathname.split('/')[2] ? ':detail' : '')}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <Suspense fallback={<PageFallback />}>
                {outlet}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <BottomNav />
      <QuickCreate />
      <CommandPalette />
    </div>
  );
}
