import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { saveProfile } from './profile';
import { ME } from './finance';
import type { Contact, Profile, ShareSplit } from '@/types/entities';

/** Persona que puede participar en la economía: el perfil principal o un contacto. */
export interface Person {
  id: string;
  name: string;
  fullName: string;
  photoId?: string;
  color?: string;
  emoji?: string;
  isMe: boolean;
}

/** Nombre del usuario cuando aún no lo ha configurado. */
export const ME_FALLBACK = 'Tú';

export function profileToPerson(p: Profile | null | undefined): Person {
  const name = p?.name?.trim() || ME_FALLBACK;
  return { id: ME, name, fullName: [p?.name?.trim(), p?.lastName?.trim()].filter(Boolean).join(' ') || name, photoId: p?.photoId, color: p?.color, emoji: p?.avatar, isMe: true };
}

export function contactToPerson(c: Contact): Person {
  return { id: c.id, name: c.name, fullName: [c.name, c.lastName].filter(Boolean).join(' '), photoId: c.photoIds?.[0], color: c.color, isMe: false };
}

/** Personas disponibles: el perfil primero y después los contactos (sin el contacto vinculado al perfil). */
export function buildPeople(profile: Profile | null | undefined, contacts: Contact[]) {
  const me = profileToPerson(profile);
  const linked = profile?.linkedContactId;
  const people = [me, ...contacts.filter((c) => c.id !== linked).map(contactToPerson)];
  const byId = new Map(people.map((p) => [p.id, p]));
  // Referencias antiguas al contacto vinculado se muestran como el perfil.
  if (linked) byId.set(linked, me);
  const get = (id?: string) => (id ? byId.get(id) : undefined);
  const name = (id?: string) => get(id)?.name ?? (id ? 'Persona eliminada' : me.name);
  return { me, people, byId, get, name, hasName: !!profile?.name?.trim() };
}

export function usePeople() {
  const data = useLiveQuery(async () => ({ profile: (await db.profile.get('me')) ?? null, contacts: await db.contacts.orderBy('name').toArray() }), []);
  return useMemo(() => buildPeople(data?.profile, data?.contacts ?? []), [data]);
}

function mergeSplits(splits: ShareSplit[] | undefined, from: string): ShareSplit[] | undefined {
  if (!splits) return splits;
  const out: ShareSplit[] = [];
  for (const s of splits) {
    const id = s.personId === from ? ME : s.personId;
    const e = out.find((x) => x.personId === id);
    if (e) e.amount += s.amount;
    else out.push({ personId: id, amount: s.amount });
  }
  return out;
}

/**
 * Vincula un contacto con el perfil principal (p. ej. el contacto «Jorge» eres tú).
 * Las referencias económicas a ese contacto pasan al identificador interno del perfil,
 * así no aparece duplicado como participante ni como titular.
 */
export async function linkContactToProfile(contactId: string | undefined) {
  await db.transaction('rw', [db.profile, db.transactions, db.settlements, db.accounts, db.transfers], async () => {
    await saveProfile({ linkedContactId: contactId });
    if (!contactId) return;
    const swap = (id?: string) => (id === contactId ? ME : id);
    await db.transactions
      .filter((t) => t.payerId === contactId || t.personId === contactId || !!t.splits?.some((s) => s.personId === contactId) || !!t.contactIds?.includes(contactId))
      .modify((t) => {
        t.payerId = swap(t.payerId);
        t.personId = swap(t.personId);
        t.splits = mergeSplits(t.splits, contactId);
        if (t.contactIds) t.contactIds = t.contactIds.filter((c) => c !== contactId);
      });
    await db.settlements.filter((s) => s.fromId === contactId || s.toId === contactId).modify((s) => {
      s.fromId = swap(s.fromId)!;
      s.toId = swap(s.toId)!;
    });
    await db.accounts.filter((a) => a.holders.some((h) => h.personId === contactId)).modify((a) => {
      const merged: typeof a.holders = [];
      for (const h of a.holders) {
        const id = h.personId === contactId ? ME : h.personId;
        const e = merged.find((x) => x.personId === id);
        if (e) e.share += h.share;
        else merged.push({ personId: id, share: h.share });
      }
      a.holders = merged;
    });
    await db.transfers.filter((t) => t.personId === contactId).modify((t) => {
      t.personId = ME;
    });
  });
}
