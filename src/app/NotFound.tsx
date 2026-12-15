import { useNavigate } from 'react-router';
import { Compass, Home } from 'lucide-react';
import { Page } from '@/components/layout/Page';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  const nav = useNavigate();
  return (
    <Page>
      <EmptyState
        icon={Compass}
        title="Esta página no existe"
        description="Puede que el enlace sea antiguo o que el elemento se haya eliminado."
        action={<Button variant="primary" icon={Home} onClick={() => nav('/')}>Ir al inicio</Button>}
      />
    </Page>
  );
}
