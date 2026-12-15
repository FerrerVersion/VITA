import { motion } from 'motion/react';
import { CalendarDays, ListChecks, Repeat } from 'lucide-react';
import { CheckCircle, Badge } from '@/components/ui/Field';
import { Avatar } from '@/components/ui/Media';
import { completeTask, isOverdue, uncompleteTask } from '@/services/recurring';
import { formatDate, formatTime } from '@/utils/dates';
import { PRIORITIES, optionColor } from '@/constants/options';
import { cn } from '@/utils/cn';
import { toast } from '@/components/ui/Toast';
import type { Contact, Task } from '@/types/entities';

/** Contenido de una tarea con casilla animada para completarla. */
export function TaskRowContent({ task, contact, compact }: { task: Task; contact?: Contact; compact?: boolean }) {
  const done = task.status === 'completed';
  const overdue = isOverdue(task);
  const checklistDone = task.checklist?.filter((c) => c.done).length ?? 0;
  const pColor = optionColor(PRIORITIES, task.priority);
  return (
    <>
      <CheckCircle
        checked={done}
        color="var(--success)"
        onChange={async (v) => {
          if (v) {
            navigator.vibrate?.(15);
            await completeTask(task);
            toast.success(task.recurrence ? 'Tarea completada · siguiente programada' : '¡Tarea completada!', { label: 'Deshacer', onClick: () => uncompleteTask(task) });
          } else await uncompleteTask(task);
        }}
      />
      <div className="min-w-0 flex-1">
        <motion.p layout="position" className={cn('truncate text-[15px] font-semibold transition-colors', done ? 'text-muted line-through decoration-2' : 'text-ink')}>
          {task.title}
        </motion.p>
        {!compact && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-muted">
            {task.dueDate && (
              <span className={cn('flex items-center gap-1', overdue && 'font-semibold text-danger')}>
                <CalendarDays size={13} />
                {overdue ? 'Atrasada · ' : ''}
                {formatDate(task.dueDate, 'relative')}
                {task.dueTime && ` · ${formatTime(task.dueTime)}`}
              </span>
            )}
            {!!task.checklist?.length && (
              <span className="flex items-center gap-1">
                <ListChecks size={13} />
                {checklistDone}/{task.checklist.length}
              </span>
            )}
            {task.recurrence && <Repeat size={13} aria-label="Recurrente" />}
            {task.category && <span>{task.category}</span>}
            {task.status === 'in_progress' && <Badge color="var(--warning)">En progreso</Badge>}
          </div>
        )}
      </div>
      {contact && <Avatar photoId={contact.photoIds?.[0]} name={contact.name} lastName={contact.lastName} color={contact.color} size={26} />}
      {!done && task.priority !== 'medium' && task.priority !== 'low' && <span className="size-2 shrink-0 rounded-full" style={{ background: pColor }} title={`Prioridad ${task.priority}`} />}
    </>
  );
}
