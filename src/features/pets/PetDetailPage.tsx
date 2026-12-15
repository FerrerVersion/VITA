import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bath, Bone, Footprints, HeartPulse, PawPrint, Pencil, Pill, Scale, Sparkles, Stethoscope, Syringe, Trash2, CalendarClock } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { db } from '@/database/db';
import { Page } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge, Chip } from '@/components/ui/Field';
import { EmptyState } from '@/components/ui/EmptyState';
import { ChartCard, TrendChart } from '@/components/ui/Charts';
import { DetailHero, InfoGrid } from '@/components/shared/DetailHero';
import { ChildSection } from '@/components/shared/ChildSection';
import { RowContent, IconTile } from '@/components/shared/EntityList';
import { LinkedDocuments, LinkedExpenses } from '@/components/shared/LinkedRecords';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo } from '@/components/shared/actions';
import { petDef, petLogDef } from './def';
import { petAge } from './PetsPage';
import { PET_LOG_KINDS, optionColor, optionLabel } from '@/constants/options';
import { countdownLabel, daysUntil, formatDate, formatTime, fmt } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import type { PetLog, PetLogKind } from '@/types/entities';

export const PET_LOG_ICONS: Record<PetLogKind, LucideIcon> = { food: Bone, walk: Footprints, care: Sparkles, bath: Bath, vaccine: Syringe, vet: Stethoscope, medication: Pill, weight: Scale };

export default function PetDetailPage() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const [kind, setKind] = useState<PetLogKind | 'all'>('all');
  const pet = useLiveQuery(async () => (await db.pets.get(id)) ?? null, [id]);
  const logs = useLiveQuery(() => db.petLogs.where('petId').equals(id).reverse().sortBy('date'), [id]);

  if (pet === undefined) return <Page><div className="h-60" /></Page>;
  if (!pet) return <Page><EmptyState icon={PawPrint} title="Mascota no encontrada" action={<Button onClick={() => nav('/mascotas')}>Volver</Button>} /></Page>;

  const all = logs ?? [];
  const filtered = kind === 'all' ? all : all.filter((l) => l.kind === kind);
  const weights = all.filter((l) => l.kind === 'weight' && l.value).sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = all.filter((l) => l.nextDate && (daysUntil(l.nextDate) ?? -1) >= -1).sort((a, b) => a.nextDate!.localeCompare(b.nextDate!));
  const lastOf = (k: PetLogKind) => all.find((l) => l.kind === k);

  return (
    <Page>
      <DetailHero
        back="/mascotas"
        photos={pet.photoIds}
        color="#C9A15A"
        title={pet.name}
        subtitle={[pet.species, pet.breed].filter(Boolean).join(' · ')}
        badges={<>{petAge(pet) && <Badge variant="solid" color="#2C3A33">{petAge(pet)}</Badge>}{pet.weight ? <Badge variant="solid" color="#8298C5">{pet.weight} kg</Badge> : null}</>}
        actions={<><IconButton icon={Pencil} label="Editar" size="sm" onClick={() => openForm(petDef, pet)} /><IconButton icon={Trash2} label="Eliminar" size="sm" onClick={() => deleteWithUndo('pets', [pet.id], { onDone: () => nav('/mascotas') })} /></>}
      />

      <section className="mb-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
        {PET_LOG_KINDS.map((k) => {
          const Icon = PET_LOG_ICONS[k.value as PetLogKind];
          return (
            <button key={k.value} type="button" onClick={() => openForm(petLogDef, { petId: pet.id, kind: k.value })} className="card flex flex-col items-center gap-1.5 p-2.5 text-center transition-transform hover:-translate-y-0.5">
              <IconTile icon={Icon} color={k.color} size={36} />
              <span className="text-[11px] leading-tight font-semibold">{k.label}</span>
            </button>
          );
        })}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <ChildSection<PetLog>
            title="Registros"
            icon={HeartPulse}
            def={petLogDef}
            items={filtered}
            newInitial={{ petId: pet.id, kind: kind === 'all' ? 'walk' : kind }}
            addLabel="Registro"
            emptyText="Registra paseos, comidas o visitas al veterinario."
            headerExtra={undefined}
            renderRow={(l) => (
              <RowContent
                leading={<IconTile icon={PET_LOG_ICONS[l.kind]} color={optionColor(PET_LOG_KINDS, l.kind)} size={36} />}
                title={l.title || optionLabel(PET_LOG_KINDS, l.kind)}
                subtitle={[formatDate(l.date), l.time && formatTime(l.time), l.kind === 'weight' && l.value ? `${l.value} kg` : '', l.kind === 'walk' && l.value ? `${l.value} min` : '', l.nextDate && `Próxima: ${formatDate(l.nextDate)}`].filter(Boolean).join(' · ')}
                trailing={l.cost ? <span className="text-sm font-semibold tabular">{formatMoney(l.cost)}</span> : undefined}
              />
            )}
          />
          <div className="-mt-2 flex flex-wrap gap-1.5">
            <Chip active={kind === 'all'} onClick={() => setKind('all')}>Todos</Chip>
            {PET_LOG_KINDS.map((k) => <Chip key={k.value} active={kind === k.value} color={k.color} onClick={() => setKind(k.value as PetLogKind)}>{k.label}</Chip>)}
          </div>
          <ChartCard title="Evolución del peso" empty={weights.length < 2}>
            <TrendChart data={weights.map((w) => ({ label: fmt(w.date, 'd MMM yy'), peso: w.value }))} lines={[{ key: 'peso', name: 'Peso (kg)', color: '#8298C5' }]} />
          </ChartCard>
          <LinkedExpenses field="petId" id={pet.id} defaults={{ category: 'Mascotas' }} />
        </div>
        <aside className="space-y-4">
          <section className="card p-4">
            <InfoGrid items={[
              { label: 'Nacimiento', value: pet.birthDate ? formatDate(pet.birthDate, 'long') : undefined },
              { label: 'Sexo', value: pet.sex === 'male' ? 'Macho' : pet.sex === 'female' ? 'Hembra' : undefined },
              { label: 'Color', value: pet.color },
              { label: 'Identificación', value: pet.identifier },
              { label: 'Último paseo', value: lastOf('walk') ? formatDate(lastOf('walk')!.date, 'relative') : undefined },
              { label: 'Última vacuna', value: lastOf('vaccine') ? formatDate(lastOf('vaccine')!.date) : undefined },
            ]} />
            {pet.info && <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm whitespace-pre-wrap">{pet.info}</p>}
          </section>
          <section className="card p-4">
            <h3 className="mb-3 flex items-center gap-2 font-bold"><CalendarClock size={17} className="text-muted" /> Próximos</h3>
            {upcoming.length === 0 ? <p className="text-sm text-muted">Sin citas ni recordatorios. Indica una «próxima fecha» en vacunas, veterinario o medicación.</p> : (
              <ul className="space-y-2">
                {upcoming.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 text-sm">
                    <IconTile icon={PET_LOG_ICONS[l.kind]} color={optionColor(PET_LOG_KINDS, l.kind)} size={32} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{l.title || optionLabel(PET_LOG_KINDS, l.kind)}</span><span className="text-xs text-muted">{formatDate(l.nextDate)} · {countdownLabel(daysUntil(l.nextDate)).toLowerCase()}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <LinkedDocuments type="pet" id={pet.id} category="Salud" />
        </aside>
      </div>
    </Page>
  );
}
