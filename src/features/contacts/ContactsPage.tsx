import { useLiveQuery } from 'dexie-react-hooks';
import { Cake, Plus, Users } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { Avatar } from '@/components/ui/Media';
import { EntityList, RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { contactDef } from './def';
import { RELATIONS, toOptions } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { upcomingAnnual } from '@/services/calendar';
import { countdownLabel, daysUntil, formatDate } from '@/utils/dates';
import type { Contact } from '@/types/entities';

export default function ContactsPage() {
  const meta = MODULE_BY_KEY.contacts;
  const items = useLiveQuery(() => db.contacts.toArray(), []);
  const tasks = useLiveQuery(() => db.tasks.filter((t) => !!t.assigneeId && t.status !== 'completed' && t.status !== 'archived').toArray(), []) ?? [];
  return (
    <Page>
      <PageHeader title="Personas" subtitle="Pareja, familia y amistades para relacionar con tareas, gastos, viajes…" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(contactDef)}>Nueva persona</Button>} />
      <EntityList<Contact>
        def={contactDef}
        items={items}
        search={(c) => [c.name, c.lastName, c.relation, c.notes]}
        filters={[{ key: 'relation', label: 'Relación', options: toOptions([...new Set([...RELATIONS, ...(items ?? []).map((c) => c.relation ?? '')].filter(Boolean))]), get: (c) => c.relation }]}
        sorts={[
          { key: 'name', label: 'Nombre', fn: (a, b) => a.name.localeCompare(b.name) },
          { key: 'birthday', label: 'Próximo cumpleaños', fn: (a, b) => (a.birthday ? upcomingAnnual(a.birthday).iso : '9999').localeCompare(b.birthday ? upcomingAnnual(b.birthday).iso : '9999') },
        ]}
        renderRow={(c) => {
          const bd = c.birthday ? upcomingAnnual(c.birthday) : null;
          const pending = tasks.filter((t) => t.assigneeId === c.id).length;
          return (
            <RowContent
              leading={<Avatar photoId={c.photoIds?.[0]} name={c.name} lastName={c.lastName} color={c.color} size={44} />}
              title={`${c.name} ${c.lastName ?? ''}`}
              subtitle={c.relation}
              meta={
                <>
                  {bd && (
                    <Badge color="#D07A8C">
                      <Cake size={12} /> {formatDate(c.birthday)} · {bd.years} años {countdownLabel(daysUntil(bd.iso)).toLowerCase()}
                    </Badge>
                  )}
                  {pending > 0 && <Badge color="#4F7063">{pending} tareas asignadas</Badge>}
                </>
              }
            />
          );
        }}
        empty={{ icon: Users, title: 'Añade a tus personas', description: 'Registra contactos locales para asignar tareas, compartir gastos o recordar cumpleaños. No tendrán acceso a VITA.', color: meta.color }}
      />
    </Page>
  );
}
