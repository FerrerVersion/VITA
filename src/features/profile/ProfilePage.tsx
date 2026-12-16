import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Activity as ActivityIcon, Cake, Check, Link2, Settings, Unlink } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Avatar } from '@/components/ui/Media';
import { Stat } from '@/components/ui/Card';
import { toast } from '@/components/ui/Toast';
import { ColorPicker, EmojiPicker, PhotoPicker } from '@/components/shared/Pickers';
import { useProfile } from '@/hooks/useData';
import { saveProfile } from '@/services/profile';
import { linkContactToProfile, usePeople } from '@/services/people';
import { Select } from '@/components/ui/Field';
import { useContacts } from '@/components/shared/Pickers';
import { normalize } from '@/utils/text';
import { MODULE_BY_KEY, MODULE_BY_TABLE } from '@/constants/modules';
import { formatDate, relativeFromNow, daysUntil, nextAnnual, toISODate } from '@/utils/dates';

const ACTION_LABEL = { created: 'Creado', updated: 'Editado', completed: 'Completado', deleted: 'Eliminado', restored: 'Restaurado', automation: 'Automatización' } as const;

export default function ProfilePage() {
  const meta = MODULE_BY_KEY.profile;
  const profile = useProfile();
  const [form, setForm] = useState({ name: '', lastName: '', birthday: '', avatar: '', color: '', photo: [] as string[] });
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (profile && !dirty) setForm({ name: profile.name ?? '', lastName: profile.lastName ?? '', birthday: profile.birthday ?? '', avatar: profile.avatar ?? '', color: profile.color ?? '', photo: profile.photoId ? [profile.photoId] : [] });
  }, [profile, dirty]);

  const counts = useLiveQuery(async () => {
    const [tasksDone, notes, memories, trips, recipes, txs] = await Promise.all([
      db.tasks.where('status').equals('completed').count(),
      db.notes.count(),
      db.memories.count(),
      db.trips.count(),
      db.recipes.count(),
      db.transactions.count(),
    ]);
    return { tasksDone, notes, memories, trips, recipes, txs };
  }, []);
  const activity = useLiveQuery(() => db.activity.orderBy('createdAt').reverse().limit(25).toArray(), []);

  const set = (patch: Partial<typeof form>) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); };
  const save = async () => {
    if (!form.name.trim()) return toast.error('Escribe tu nombre');
    await saveProfile({ name: form.name.trim(), lastName: form.lastName.trim() || undefined, birthday: form.birthday || undefined, avatar: form.avatar || undefined, color: form.color || undefined, photoId: form.photo[0] });
    setDirty(false);
    toast.success('Perfil actualizado');
  };
  const bdays = form.birthday ? daysUntil(toISODate(nextAnnual(form.birthday))) : null;

  return (
    <Page>
      <PageHeader title="Mi perfil" icon={meta.icon} color={meta.color} actions={<Link to="/ajustes"><Button variant="ghost" icon={Settings}>Ajustes</Button></Link>} />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="card p-5">
            <div className="mb-5 flex items-center gap-4">
              <Avatar photoId={form.photo[0]} name={form.name} lastName={form.lastName} emoji={form.avatar} color={form.color || undefined} size={76} />
              <div className="min-w-0">
                <h2 className="truncate text-xl font-bold">{[form.name, form.lastName].filter(Boolean).join(' ') || 'Tu nombre'}</h2>
                {profile?.createdAt && <p className="text-sm text-muted">Usando VITA desde {formatDate(profile.createdAt.slice(0, 10), 'long')}</p>}
                {bdays !== null && <p className="mt-1 flex items-center gap-1 text-sm text-ink-2"><Cake size={14} /> {bdays === 0 ? '¡Feliz cumpleaños! 🎉' : `Tu cumpleaños es en ${bdays} días`}</p>}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nombre" htmlFor="p-name"><Input id="p-name" value={form.name} onChange={(e) => set({ name: e.target.value })} /></Field>
              <Field label="Apellidos" htmlFor="p-last" optional><Input id="p-last" value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} /></Field>
              <Field label="Fecha de nacimiento" htmlFor="p-bday" optional><Input id="p-bday" type="date" value={form.birthday} onChange={(e) => set({ birthday: e.target.value })} /></Field>
              <Field label="Color personal" optional><ColorPicker value={form.color} onChange={(color) => set({ color })} /></Field>
              <Field label="Fotografía" optional className="sm:col-span-2"><PhotoPicker value={form.photo} onChange={(photo) => set({ photo })} max={1} /></Field>
              <Field label="Avatar (si no usas foto)" optional className="sm:col-span-2"><EmojiPicker value={form.avatar} onChange={(avatar) => set({ avatar: avatar === form.avatar ? '' : avatar })} /></Field>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              {dirty && <Button variant="ghost" onClick={() => setDirty(false)}>Descartar</Button>}
              <Button variant="primary" icon={Check} onClick={save} disabled={!dirty}>Guardar cambios</Button>
            </div>
          </section>
          <LinkContactCard />
        </div>
        <aside className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Tareas completadas" value={counts?.tasksDone ?? '—'} />
            <Stat label="Notas" value={counts?.notes ?? '—'} />
            <Stat label="Recuerdos" value={counts?.memories ?? '—'} />
            <Stat label="Viajes" value={counts?.trips ?? '—'} />
            <Stat label="Recetas" value={counts?.recipes ?? '—'} />
            <Stat label="Movimientos" value={counts?.txs ?? '—'} />
          </div>
          <section className="card p-4">
            <h3 className="mb-3 flex items-center gap-2 font-bold"><ActivityIcon size={17} className="text-muted" /> Actividad reciente</h3>
            {!activity?.length ? <p className="text-sm text-muted">Aquí verás lo último que has creado o completado.</p> : (
              <ul className="space-y-2.5">
                {activity.map((a) => {
                  const m = MODULE_BY_TABLE[a.module] ?? MODULE_BY_KEY[a.module];
                  const content = (
                    <span className="flex items-center gap-2.5 text-sm">
                      {m ? <m.icon size={16} style={{ color: m.color }} className="shrink-0" /> : <span className="size-4" />}
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{a.title}</span><span className="text-xs text-muted">{ACTION_LABEL[a.action]} · {relativeFromNow(a.createdAt)}</span></span>
                    </span>
                  );
                  return <li key={a.id}>{a.link && a.action !== 'deleted' ? <Link to={a.link} className="block rounded-lg hover:bg-surface-2">{content}</Link> : content}</li>;
                })}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </Page>
  );
}

/** Vincula un contacto existente con el perfil para que no aparezca duplicado en Economía. */
function LinkContactCard() {
  const profile = useProfile();
  const contacts = useContacts();
  const { me } = usePeople();
  const linked = contacts.find((c) => c.id === profile?.linkedContactId);
  const suggestion = !linked && profile?.name ? contacts.find((c) => normalize(c.name) === normalize(profile.name)) : undefined;
  const [choice, setChoice] = useState('');
  const link = async (id: string | undefined) => {
    await linkContactToProfile(id);
    toast.success(id ? 'Contacto vinculado a tu perfil' : 'Contacto desvinculado');
    setChoice('');
  };
  return (
    <section className="card p-5">
      <h3 className="mb-1 flex items-center gap-2 font-bold"><Link2 size={17} className="text-accent-strong" /> Tú en Economía</h3>
      <p className="mb-4 text-sm text-muted">En gastos compartidos, cuentas y deudas apareces con tu nombre y tu foto. Se actualiza en todos los movimientos al cambiar el perfil.</p>
      <div className="mb-4 flex items-center gap-3 rounded-xl bg-surface-2 p-3">
        <Avatar photoId={me.photoId} name={me.name} emoji={me.emoji} color={me.color} size={40} />
        <div className="min-w-0">
          <p className="truncate font-semibold">{me.fullName}</p>
          <p className="text-xs text-muted">{linked ? `Vinculado con el contacto «${[linked.name, linked.lastName].filter(Boolean).join(' ')}»` : 'Perfil principal'}</p>
        </div>
      </div>
      {linked ? (
        <Button variant="secondary" size="sm" icon={Unlink} onClick={() => link(undefined)}>Desvincular contacto</Button>
      ) : (
        <div className="space-y-3">
          {suggestion && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-accent/40 bg-accent-soft p-3 text-sm">
              <span className="min-w-0 flex-1">Hay un contacto llamado <b>{suggestion.name}</b>. Si eres tú, vincúlalo para no aparecer dos veces.</span>
              <Button size="sm" variant="primary" icon={Link2} onClick={() => link(suggestion.id)}>Vincular</Button>
            </div>
          )}
          {contacts.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Select aria-label="Contacto que eres tú" value={choice} onChange={(e) => setChoice(e.target.value)} placeholder="Este contacto soy yo…" options={contacts.map((c) => ({ value: c.id, label: [c.name, c.lastName].filter(Boolean).join(' ') }))} className="min-w-0 flex-1" />
              <Button variant="secondary" icon={Link2} disabled={!choice} onClick={() => link(choice)}>Vincular</Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
