import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { ExternalLink, Gem, Heart, PiggyBank, Plus, Sparkles, Target, CircleCheck } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { setField } from '@/components/shared/actions';
import { toast } from '@/components/ui/Toast';
import { wishDef } from './def';
import { goalDef } from '@/features/goals/def';
import { savingsDef } from '@/features/savings/def';
import { planDef } from '@/features/plans/def';
import { PRIORITIES, PRIORITY_RANK, WISH_CATEGORIES, WISH_STATUS, optionColor, optionLabel, toOptions } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { formatMoney } from '@/utils/money';
import type { Wish } from '@/types/entities';

export default function WishlistPage() {
  const meta = MODULE_BY_KEY.wishlist;
  const nav = useNavigate();
  const items = useLiveQuery(() => db.wishes.toArray(), []);
  const savings = useLiveQuery(() => db.savings.toArray(), []) ?? [];

  const extra = (w: Wish) => [
    ...(w.status !== 'achieved' ? [{ label: 'Marcar como conseguido', icon: CircleCheck, onSelect: () => setField('wishes', w.id, { status: 'achieved' }).then(() => toast.success('¡Deseo cumplido! 🎉')) }] : []),
    w.goalId
      ? { label: 'Ver objetivo', icon: Target, onSelect: () => nav(`/objetivos/${w.goalId}`) }
      : { label: 'Convertir en objetivo', icon: Target, onSelect: () => openForm(goalDef, { title: w.title, description: w.description, photoIds: w.photoIds, category: 'Ahorro' }, (goalId) => setField('wishes', w.id, { goalId, status: 'in_progress' })) },
    w.savingsId
      ? { label: 'Ver hucha', icon: PiggyBank, onSelect: () => nav(`/huchas/${w.savingsId}`) }
      : { label: 'Crear hucha', icon: PiggyBank, onSelect: () => openForm(savingsDef, { name: w.title, target: w.price, photoIds: w.photoIds?.slice(0, 1), goalId: w.goalId }, (savingsId) => setField('wishes', w.id, { savingsId, status: 'in_progress' })) },
    { label: 'Convertir en plan', icon: Sparkles, onSelect: () => openForm(planDef, { title: w.title, description: w.description, photoIds: w.photoIds, estimatedPrice: w.price, url: w.url, category: 'Experiencias', status: 'idea' }) },
    ...(w.url ? [{ label: 'Abrir enlace', icon: ExternalLink, onSelect: () => window.open(w.url, '_blank', 'noopener') }] : []),
  ];

  const saved = (w: Wish) => {
    const s = savings.find((x) => x.id === w.savingsId);
    return s;
  };

  return (
    <Page wide>
      <PageHeader title="Lista de deseos" subtitle="Lo que quieres comprar, conseguir o vivir" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(wishDef)}>Nuevo deseo</Button>} />
      <EntityList<Wish>
        def={wishDef}
        items={items}
        viewKey="wishes"
        defaultView="grid"
        search={(w) => [w.title, w.description, w.notes, w.category]}
        filters={[
          { key: 'status', label: 'Estado', options: WISH_STATUS, get: (w) => w.status },
          { key: 'category', label: 'Categoría', options: toOptions([...new Set([...WISH_CATEGORIES, ...(items ?? []).map((w) => w.category)])]), get: (w) => w.category },
          { key: 'priority', label: 'Prioridad', options: PRIORITIES, get: (w) => w.priority },
          { key: 'fav', label: 'Favoritos', options: [{ value: '1', label: 'Solo favoritos' }], get: (w) => (w.favorite ? '1' : '0') },
        ]}
        sorts={[
          { key: 'priority', label: 'Prioridad', fn: (a, b) => PRIORITY_RANK[b.priority ?? 'medium'] - PRIORITY_RANK[a.priority ?? 'medium'] },
          { key: 'priceAsc', label: 'Precio: menor a mayor', fn: (a, b) => (a.price ?? 0) - (b.price ?? 0) },
          { key: 'priceDesc', label: 'Precio: mayor a menor', fn: (a, b) => (b.price ?? 0) - (a.price ?? 0) },
          { key: 'recent', label: 'Recientes', fn: (a, b) => b.createdAt.localeCompare(a.createdAt) },
        ]}
        extraActions={extra}
        renderCard={(w) => (
          <div>
            <div className="relative aspect-square">
              {w.photoIds?.[0] ? <BlobImage id={w.photoIds[0]} className="size-full" /> : <div className="flex size-full items-center justify-center" style={{ background: `color-mix(in oklab, ${meta.color} 18%, var(--surface))` }}><Gem size={36} style={{ color: meta.color }} /></div>}
              {w.favorite ? <Heart size={18} className="absolute top-2.5 left-2.5 fill-white text-white drop-shadow" /> : null}
              {w.status !== 'pending' && <Badge variant="solid" color={optionColor(WISH_STATUS, w.status)} className="absolute bottom-2.5 left-2.5">{optionLabel(WISH_STATUS, w.status)}</Badge>}
            </div>
            <div className="p-3">
              <h3 className="truncate font-bold">{w.title}</h3>
              <div className="flex items-center justify-between text-xs text-muted">
                <span className="truncate">{w.category}</span>
                {w.price ? <span className="font-bold text-ink tabular">{formatMoney(w.price)}</span> : null}
              </div>
              {saved(w) && <p className="mt-1 text-[11px] font-semibold text-accent-ink">Hucha: {saved(w)!.name}</p>}
            </div>
          </div>
        )}
        renderRow={(w) => (
          <RowContent
            leading={w.photoIds?.[0] ? <BlobImage id={w.photoIds[0]} className="size-11 shrink-0 rounded-xl" /> : <IconTile icon={Gem} color={meta.color} size={44} />}
            title={<>{w.favorite ? '♥ ' : ''}{w.title}</>}
            subtitle={w.category}
            meta={<><Badge color={optionColor(WISH_STATUS, w.status)}>{optionLabel(WISH_STATUS, w.status)}</Badge>{w.priority && <Badge color={optionColor(PRIORITIES, w.priority)}>{optionLabel(PRIORITIES, w.priority)}</Badge>}</>}
            trailing={w.price ? <span className="font-bold tabular">{formatMoney(w.price)}</span> : null}
          />
        )}
        empty={{ icon: Gem, title: 'Tu lista de deseos', description: 'Guarda cosas que quieres conseguir y conviértelas en objetivos, huchas o planes.', color: meta.color }}
      />
    </Page>
  );
}
