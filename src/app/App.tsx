import { useEffect } from 'react';
import { RouterProvider } from 'react-router';
import { MotionConfig } from 'motion/react';
import { router } from './router';
import { PWAUpdater } from './PWAUpdater';
import { Toaster } from '@/components/ui/Toast';
import { ConfirmHost } from '@/components/ui/Confirm';
import { PromptHost } from '@/components/ui/Prompt';
import { FormHost } from '@/components/shared/FormHost';
import { AddToShoppingHost } from '@/features/shopping/AddToShoppingModal';
import { TagAssignHost } from '@/components/shared/Tagging';
import { FinanceDialogsHost } from '@/features/finances/dialogs';
import { ensureFinanceIntegrity } from '@/services/accounts';
import { LogoMark } from '@/components/shared/Logo';
import { useThemeSync } from '@/hooks/useTheme';
import { usePrefs } from '@/hooks/usePrefs';
import { useProfile } from '@/hooks/useData';
import { useBackgroundJobs } from '@/hooks/useBackgroundJobs';
import { requestPersistence } from '@/storage/files';
import { ensureUiLayout } from '@/services/uiLayout';
import { useApplyFontScale } from '@/services/system/settings2';

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <LogoMark size={56} className="animate-pulse" />
    </div>
  );
}

export default function App() {
  useThemeSync();
  useApplyFontScale();
  const motionPref = usePrefs((s) => s.motion);
  const profile = useProfile();
  const onboarded = !!profile?.onboarded;
  useBackgroundJobs(onboarded);

  useEffect(() => {
    // Solicita almacenamiento persistente para que el navegador no borre los datos.
    requestPersistence().catch(() => undefined);
    // Guarda en IndexedDB la personalización de Inicio y de la barra inferior (migra la de versiones anteriores).
    ensureUiLayout().catch(() => undefined);
    // Cuenta por defecto y movimientos sin cuenta (copias antiguas importadas).
    ensureFinanceIntegrity().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (profile === undefined) return;
    const path = router.state.location.pathname;
    if (!onboarded && path !== '/bienvenida') router.navigate('/bienvenida', { replace: true });
  }, [profile, onboarded]);

  return (
    <MotionConfig reducedMotion={motionPref === 'reduced' ? 'always' : motionPref === 'full' ? 'never' : 'user'}>
      {profile === undefined ? <Splash /> : <RouterProvider router={router} />}
      <FormHost />
      <AddToShoppingHost />
      <FinanceDialogsHost />
      <TagAssignHost />
      <ConfirmHost />
      <PromptHost />
      <Toaster />
      <PWAUpdater />
    </MotionConfig>
  );
}
