import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { differenceInMonths } from 'date-fns';
import { PawPrint, Plus } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { petDef } from './def';
import { PET_SPECIES, toOptions } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { parseDate } from '@/utils/dates';
import type { Pet } from '@/types/entities';

export function petAge(p: Pet): string | undefined {
  const b = parseDate(p.birthDate);
  if (!b) return undefined;
  const m = differenceInMonths(new Date(), b);
  if (m < 1) return 'Menos de 1 mes';
  if (m < 12) return `${m} ${m === 1 ? 'mes' : 'meses'}`;
  const y = Math.floor(m / 12);
  return `${y} ${y === 1 ? 'año' : 'años'}`;
}

export default function PetsPage() {
  const meta = MODULE_BY_KEY.pets;
  const nav = useNavigate();
  const pets = useLiveQuery(() => db.pets.toArray(), []);
  return (
    <Page wide>
      <PageHeader title="Mascotas" subtitle="Salud, cuidados y rutinas" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(petDef, undefined, (id) => nav(`/mascotas/${id}`))}>Nueva mascota</Button>} />
      <EntityList<Pet>
        def={petDef}
        items={pets}
        viewKey="pets"
        defaultView="grid"
        gridClassName="grid-cols-2 md:grid-cols-3 xl:grid-cols-4"
        onOpen={(p) => nav(`/mascotas/${p.id}`)}
        search={(p) => [p.name, p.breed, p.species]}
        filters={[{ key: 'species', label: 'Especie', options: toOptions(PET_SPECIES), get: (p) => p.species }]}
        sorts={[{ key: 'name', label: 'Nombre', fn: (a, b) => a.name.localeCompare(b.name) }]}
        renderCard={(p) => (
          <div>
            <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-warning/25 to-sage/30">
              {p.photoIds?.[0] ? <BlobImage id={p.photoIds[0]} className="size-full" /> : <PawPrint className="absolute inset-0 m-auto text-white/80" size={48} />}
            </div>
            <div className="p-3">
              <h3 className="font-bold">{p.name}</h3>
              <p className="truncate text-xs text-muted">{[p.species, p.breed, petAge(p)].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
        )}
        renderRow={(p) => (
          <RowContent
            leading={p.photoIds?.[0] ? <BlobImage id={p.photoIds[0]} className="size-11 rounded-full" /> : <IconTile icon={PawPrint} color={meta.color} size={44} />}
            title={p.name}
            subtitle={[p.species, p.breed, petAge(p)].filter(Boolean).join(' · ')}
            trailing={p.weight ? <Badge>{p.weight} kg</Badge> : undefined}
          />
        )}
        empty={{ icon: PawPrint, title: 'Añade a tu compañero', description: 'Registra paseos, comidas, vacunas, visitas al veterinario y su peso.', color: meta.color }}
      />
    </Page>
  );
}
