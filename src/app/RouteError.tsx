import { useRouteError } from 'react-router';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function RouteError() {
  const error = useRouteError() as Error | undefined;
  const chunk = /dynamically imported module|Failed to fetch/i.test(error?.message ?? '');
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <TriangleAlert size={40} className="text-warning" />
      <h1 className="text-xl font-bold">{chunk ? 'Esta sección aún no está disponible sin conexión' : 'Algo no ha ido bien'}</h1>
      <p className="max-w-md text-sm text-muted">
        {chunk ? 'Abre VITA una vez con conexión para que se guarde completa en el dispositivo.' : 'Tus datos están a salvo en este dispositivo. Vuelve a cargar la página para continuar.'}
      </p>
      {error?.message && !chunk && <code className="max-w-md rounded-lg bg-surface-2 px-3 py-2 text-xs text-ink-2">{error.message}</code>}
      <Button variant="primary" onClick={() => location.assign(import.meta.env.BASE_URL)}>
        Volver al inicio
      </Button>
    </div>
  );
}
