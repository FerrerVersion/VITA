import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'motion/react';
import { CalendarHeart, Plus, Cake, Heart, PartyPopper } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { ContactChips } from '@/components/shared/Pickers';
import { openForm } from '@/components/shared/formStore';
import { importantDateDef } from './def';
import { upcomingAnnual } from '@/services/calendar';
import { IMPORTANT_DATE_CATEGORIES, optionColor, optionLabel } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { countdownLabel, daysUntil, formatDate, fmt, todayISO } from '@/utils/dates';
import { differenceInCalendarDays, differenceInYears, parseISO } from 'date-fns';
import type { ImportantDate } from '@/types/entities';

function nextOf(d: ImportantDate) {
  return d.yearly ? upcomingAnnual(d.date) : { iso: d.date, years: 0, next: parseISO(d.date) };
}

function elapsed(iso: string) {
  const start = parseISO(iso);
  const days = differenceInCalendarDays(new Date(), start);
  if (days < 0) return null;
  const years = differenceInYears(new Date(), start);
  return years >= 1 ? `${years} ${years === 1 ? 'año' : 'años'} (${days.toLocaleString('es-ES')} días)` : `${days} días`;
}

export default function ImportantDatesPage() {
  const meta = MODULE_BY_KEY.importantDates;
  const items = useLiveQuery(() => db.importantDates.toArray(), []);
  const today = todayISO();
  const featured = (items ?? [])
    .filter((d) => d.yearly || d.date >= today)
    .map((d) => ({ d, ...nextOf(d) }))
    .sort((a, b) => a.iso.localeCompare(b.iso))[0];

  return (
    <Page>
      <PageHeader title="Fechas importantes" subtitle="Cumpleaños, aniversarios y momentos que importan" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(importantDateDef)}>Nueva fecha</Button>} />
      {featured && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => openForm(importantDateDef, featured.d)}
          className="relative mb-6 block w-full overflow-hidden rounded-3xl p-6 text-left text-white shadow-lift sm:p-8"
          style={{ background: `linear-gradient(135deg, ${optionColor(IMPORTANT_DATE_CATEGORIES, featured.d.category) ?? '#D07A8C'}, color-mix(in oklab, ${optionColor(IMPORTANT_DATE_CATEGORIES, featured.d.category) ?? '#D07A8C'} 55%, #2a1d24))` }}
        >
          {featured.d.photoIds?.[0] && <BlobImage id={featured.d.photoIds[0]} variant="full" className="absolute inset-0 opacity-35" />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
          <div className="relative">
            <p className="text-xs font-bold tracking-[0.2em] uppercase opacity-80">Próxima celebración</p>
            <h2 className="mt-2 font-serif text-3xl font-semibold sm:text-4xl">{featured.d.title}</h2>
            <p className="mt-1 opacity-90">
              {fmt(featured.iso, "EEEE d 'de' MMMM")}
              {featured.years > 0 ? ` · ${featured.d.category === 'birthday' ? 'cumple' : 'celebra'} ${featured.years} ${featured.years === 1 ? 'año' : 'años'}` : ''}
            </p>
            <div className="mt-6 flex items-end gap-2">
              <span className="font-serif text-6xl leading-none font-semibold tabular">{daysUntil(featured.iso)}</span>
              <span className="pb-1.5 text-lg opacity-90">{daysUntil(featured.iso) === 1 ? 'día' : 'días'}</span>
            </div>
            {featured.d.category === 'anniversary' && elapsed(featured.d.date) && <p className="mt-3 text-sm opacity-90">Juntos desde hace {elapsed(featured.d.date)}</p>}
          </div>
        </motion.button>
      )}
      <EntityList<ImportantDate>
        def={importantDateDef}
        items={items}
        search={(d) => [d.title, d.description]}
        filters={[{ key: 'category', label: 'Tipo', options: IMPORTANT_DATE_CATEGORIES, get: (d) => d.category }]}
        sorts={[
          { key: 'next', label: 'Próximas primero', fn: (a, b) => nextOf(a).iso.localeCompare(nextOf(b).iso) },
          { key: 'date', label: 'Fecha original', fn: (a, b) => a.date.localeCompare(b.date) },
          { key: 'name', label: 'Nombre', fn: (a, b) => a.title.localeCompare(b.title) },
        ]}
        groupBy={(d) => (!d.yearly && d.date < today ? 'Historial' : 'Próximas')}
        renderRow={(d) => {
          const n = nextOf(d);
          const days = daysUntil(n.iso);
          const color = optionColor(IMPORTANT_DATE_CATEGORIES, d.category) ?? meta.color;
          const Icon = d.category === 'birthday' ? Cake : d.category === 'anniversary' ? Heart : d.category === 'celebration' ? PartyPopper : CalendarHeart;
          const past = !d.yearly && d.date < today;
          return (
            <RowContent
              leading={d.photoIds?.[0] ? <BlobImage id={d.photoIds[0]} className="size-11 shrink-0 rounded-xl" /> : <IconTile icon={Icon} color={color} size={44} />}
              title={d.title}
              subtitle={
                <>
                  {formatDate(d.date)}
                  {d.yearly && n.years > 0 ? ` · ${n.years} años el ${fmt(n.iso, 'd MMM')}` : ''}
                  {past && elapsed(d.date) ? ` · hace ${elapsed(d.date)}` : ''}
                </>
              }
              meta={
                <>
                  <Badge color={color}>{optionLabel(IMPORTANT_DATE_CATEGORIES, d.category)}</Badge>
                  <ContactChips ids={d.contactIds} size={20} />
                </>
              }
              trailing={!past && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-bold whitespace-nowrap text-ink-2">{countdownLabel(days)}</span>}
            />
          );
        }}
        empty={{ icon: CalendarHeart, title: 'Guarda tus fechas especiales', description: 'VITA te avisará con antelación y mostrará cuentas atrás.', color: meta.color }}
      />
    </Page>
  );
}
