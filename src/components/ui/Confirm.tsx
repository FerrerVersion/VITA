import { create } from 'zustand';
import { Modal } from './Modal';
import { Button } from './Button';

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
}

interface ConfirmStore {
  current: (ConfirmOptions & { resolve: (v: boolean) => void }) | null;
  ask: (o: ConfirmOptions) => Promise<boolean>;
  close: (v: boolean) => void;
}

const useConfirmStore = create<ConfirmStore>((set, get) => ({
  current: null,
  ask: (o) => new Promise<boolean>((resolve) => set({ current: { ...o, resolve } })),
  close: (v) => {
    get().current?.resolve(v);
    set({ current: null });
  },
}));

/** Solicita confirmación al usuario. Devuelve true si acepta. */
export const confirm = (o: ConfirmOptions) => useConfirmStore.getState().ask(o);

export function ConfirmHost() {
  const { current, close } = useConfirmStore();
  return (
    <Modal
      open={!!current}
      onClose={() => close(false)}
      size="sm"
      title={current?.title}
      description={current?.message}
      hideClose
      footer={
        <>
          <Button variant="ghost" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button variant={current?.danger ? 'danger' : 'primary'} onClick={() => close(true)} data-autofocus>
            {current?.confirmLabel ?? 'Aceptar'}
          </Button>
        </>
      }
    >
      <span />
    </Modal>
  );
}
