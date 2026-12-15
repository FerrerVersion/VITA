import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { CalendarPlus, Heart, Images, MapPin, Plus, Sparkles, Wallet, CircleCheck } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { ContactChips } from '@/components/shared/Pickers';
import { openForm } from '@/components/shared/formStore';
import { setField } from '@/components/shared/actions';
import { toast } from '@/components/ui/Toast';
import { planDef } from './def';
import { memoryDef } from '@/features/memories/def';
import { expenseDef } from '@/features/finances/def';
import { PLAN_CATEGORIES, PLAN_STATUS, PRIORITY_RANK, optionColor, optionLabel, toOptions } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { formatDate, todayISO } from '@/utils/dates';
import { formatMoney } from '@/utils/money';
import type { Plan } from '@/types/entities';

/** Convierte un plan realizado en recuerdo, enlazando ambos sin duplicar fotos. */
export function planToMemory(p: Plan, after?: () => void) {
  openForm(memoryDef, { title: p.title, description: p.description, photoIds: p.photoIds ?? [], date: p.date ?? todayISO(), location: p.location, contactIds: p.participantIds, planId: p.id, category: 'Día a día' }, async (memoryId) => {
    await setField('plans', p.id, { status: 'done', memoryId });
    toast.success('Plan convertido en recuerdo');
    after?.();
  }, 'Guardar como recuerdo');
}

export default function PlansPage() {
  const meta = MODULE_BY_KEY.plans;
  const nav = useNavigate();
  const items = useLiveQuery(() => db.plans.toArray(), []);
  const expenses = useLiveQuery(() => db.transactions.filter((t) => !!t.planId).toArray(), []) ?? [];
  const spent = (id: string) => expenses.filter((t) => t.planId === id).reduce((a, t) => a + t.amount, 0);

  const extra = (p: Plan) => [
    ...(p.status !== 'done' ? [{ label: 'Marcar como realizado', icon: CircleCheck, onSelect: () => setField('plans', p.id, { status: 'done' }) }] : []),
    p.memoryId
      ? { label: 'Ver recuerdo', icon: Images, onSelect: () => nav(`/recuerdos?open=${p.memoryId}`) }
      : { label: 'Convertir en recuerdo', icon: Images, onSelect: () => planToMemory(p) },
    { label: 'Añadir gasto', icon: Wallet, onSelect: () => openForm(expenseDef, { title: p.title, planId: p.id, category: 'Ocio', amount: p.estimatedPrice }) },
    { label: p.date ? 'Cambiar fecha en calendario' : 'Añadir al calendario', icon: CalendarPlus, onSelect: () => openForm(planDef, { ...p, status: p.status === 'idea' ? 'planned' : p.status }, undefined, 'Fecha del plan') },
  ];

  return (
    <Page wide>
      <PageHeader title="Planes" subtitle="Ideas y actividades para disfrutar, solo o en compañía" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(planDef)}>Nuevo plan</Button>} />
      <EntityList<Plan>
        def={planDef}
        items={items}
        viewKey="plans"
        defaultView="grid"
        search={(p) => [p.title, p.description, p.location, p.address, p.notes, p.category]}
        filters={[
          { key: 'status', label: 'Estado', options: PLAN_STATUS, get: (p) => p.status },
          { key: 'category', label: 'Categoría', options: toOptions([...new Set([...PLAN_CATEGORIES, ...(items ?? []).map((p) => p.category)])]), get: (p) => p.category },
          { key: 'fav', label: 'Favoritos', options: [{ value: '1', label: 'Solo favoritos' }], get: (p) => (p.favorite ? '1' : '0') },
        ]}
        sorts={[
          { key: 'date', label: 'Fecha prevista', fn: (a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') },
          { key: 'recent', label: 'Recientes', fn: (a, b) => b.createdAt.localeCompare(a.createdAt) },
          { key: 'priority', label: 'Prioridad', fn: (a, b) => PRIORITY_RANK[b.priority ?? 'medium'] - PRIORITY_RANK[a.priority ?? 'medium'] },
          { key: 'price', label: 'Precio', fn: (a, b) => (a.estimatedPrice ?? 0) - (b.estimatedPrice ?? 0) },
          { key: 'name', label: 'Nombre', fn: (a, b) => a.title.localeCompare(b.title) },
        ]}
        extraActions={extra}
        renderCard={(p) => (
          <div>
            <div className="relative aspect-[4/3]">
              {p.photoIds?.[0] ? (
                <BlobImage id={p.photoIds[0]} className="size-full" />
              ) : (
                <div className="flex size-full items-center justify-center" style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${meta.color} 30%, var(--surface)), color-mix(in oklab, var(--sky) 20%, var(--surface)))` }}>
                  <Sparkles size={34} className="text-white/80" />
                </div>
              )}
              {p.favorite ? <Heart size={18} className="absolute top-2.5 left-2.5 fill-white text-white drop-shadow" /> : null}
              <Badge variant="solid" color={optionColor(PLAN_STATUS, p.status)} className="absolute bottom-2.5 left-2.5 shadow">
                {optionLabel(PLAN_STATUS, p.status)}
              </Badge>
            </div>
            <div className="p-3">
              <h3 className="truncate font-bold">{p.title}</h3>
              <p className="truncate text-xs text-muted">
                {p.category}
                {p.date ? ` · ${formatDate(p.date, 'relative')}` : ''}
              </p>
              <div className="mt-2 flex items-center justify-between">
                <ContactChips ids={p.participantIds} size={22} />
                {p.estimatedPrice ? <span className="text-xs font-semibold text-ink-2 tabular">{formatMoney(p.estimatedPrice)}</span> : null}
              </div>
            </div>
          </div>
        )}
        renderRow={(p) => (
          <RowContent
            leading={p.photoIds?.[0] ? <BlobImage id={p.photoIds[0]} className="size-11 shrink-0 rounded-xl" /> : <IconTile icon={Sparkles} color={meta.color} size={44} />}
            title={<>{p.favorite ? '♥ ' : ''}{p.title}</>}
            subtitle={
              <span className="flex items-center gap-1">
                {p.category}
                {p.date && ` · ${formatDate(p.date, 'relative')}${p.time ? ` ${p.time}` : ''}`}
                {p.location && <><MapPin size={12} className="ml-1" />{p.location}</>}
              </span>
            }
            meta={
              <>
                <Badge color={optionColor(PLAN_STATUS, p.status)}>{optionLabel(PLAN_STATUS, p.status)}</Badge>
                {spent(p.id) > 0 && <Badge color="#D65C5C">Gastado {formatMoney(spent(p.id))}</Badge>}
                <ContactChips ids={p.participantIds} size={20} />
              </>
            }
            trailing={p.estimatedPrice ? <span className="text-sm font-semibold tabular">{formatMoney(p.estimatedPrice)}</span> : null}
          />
        )}
        empty={{ icon: Sparkles, title: 'Guarda tu primer plan', description: 'Restaurantes, escapadas, conciertos… Ideas para no olvidar nada.', color: meta.color }}
      />
    </Page>
  );
}
