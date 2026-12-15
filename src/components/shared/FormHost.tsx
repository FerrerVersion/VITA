import { Modal } from '@/components/ui/Modal';
import { EntityForm } from './EntityForm';
import { useFormStore } from './formStore';
import { deleteWithUndo } from './actions';

export function FormHost() {
  const { stack, close } = useFormStore();
  return (
    <>
      {stack.map((req) => {
        const isEdit = !!req.initial?.id && !!req.initial.createdAt;
        return (
          <Modal key={req.id} open={req.open} onClose={close} title={req.title ?? (isEdit ? (req.def.editLabel ?? `Editar ${req.def.singular}`) : req.def.newLabel)} size="lg">
            <EntityForm
              def={req.def}
              initial={req.initial}
              onCancel={close}
              onSaved={(id) => {
                close();
                req.onSaved?.(id);
              }}
              onDelete={isEdit ? () => deleteWithUndo(req.def.table, [req.initial!.id as string], { onDone: close }) : undefined}
            />
          </Modal>
        );
      })}
    </>
  );
}
