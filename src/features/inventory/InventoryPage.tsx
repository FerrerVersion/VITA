import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, Boxes, CalendarClock, Minus, Plus, ShoppingCart, PackageX } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button, IconButton } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { inventoryDef } from './def';
import { addToShopping } from '@/features/shopping/AddToShoppingModal';
import { INVENTORY_CATEGORIES, toOptions } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { daysUntil, formatDate } from '@/utils/dates';
import { updateRecord } from '@/database/repositories/base';
import type { InventoryItem } from '@/types/entities';

export const isLow = (i: InventoryItem) => i.minQuantity !== undefined && i.minQuantity !== null && i.quantity <= i.minQuantity;
export const expiryState = (i: InventoryItem): 'expired' | 'soon' | null => {
  const d = daysUntil(i.expiryDate);
  if (d === null) return null;
  if (d < 0) return 'expired';
  return d <= 7 ? 'soon' : null;
};

const toShopping = (items: InventoryItem[]) =>
  addToShopping(
    items.map((i) => ({ name: i.name, unit: i.unit, quantity: i.minQuantity && i.minQuantity > i.quantity ? i.minQuantity - i.quantity : 1, category: undefined })),
    'Reponer del inventario',
  );

export default function InventoryPage() {
  const meta = MODULE_BY_KEY.inventory;
  const items = useLiveQuery(() => db.inventory.toArray(), []);
  const all = items ?? [];
  const low = all.filter(isLow);
  const expiring = all.filter((i) => expiryState(i));
  const cats = [...new Set([...INVENTORY_CATEGORIES, ...all.map((i) => i.category)])];
  const locations = [...new Set(all.map((i) => i.location).filter(Boolean) as string[])];

  const step = (i: InventoryItem, delta: number) => updateRecord('inventory', i.id, { quantity: Math.max(0, Math.round((i.quantity + delta) * 100) / 100) });

  return (
    <Page wide>
      <PageHeader title="Inventario" subtitle="Lo que tienes en casa" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(inventoryDef)}>Nuevo artículo</Button>} />
      {all.length > 0 && (
        <div className="mb-5 grid grid-cols-3 gap-3">
          <Stat label="Artículos" value={all.length} icon={Boxes} color={meta.color} />
          <Stat label="Stock bajo" value={low.length} icon={PackageX} color="#E5A94D" hint={low.length ? <button type="button" className="font-semibold text-accent-strong" onClick={() => toShopping(low)}>Reponer</button> : undefined} />
          <Stat label="Caducan pronto" value={expiring.length} icon={CalendarClock} color="#D65C5C" />
        </div>
      )}
      <EntityList<InventoryItem>
        def={inventoryDef}
        items={items}
        viewKey="inventory"
        search={(i) => [i.name, i.category, i.location, i.description]}
        groupBy={(i) => i.category}
        filters={[
          { key: 'category', label: 'Categoría', options: toOptions(cats), get: (i) => i.category },
          ...(locations.length ? [{ key: 'location', label: 'Ubicación', options: toOptions(locations), get: (i: InventoryItem) => i.location }] : []),
          { key: 'state', label: 'Estado', options: [{ value: 'low', label: 'Stock bajo' }, { value: 'soon', label: 'Caduca pronto' }, { value: 'expired', label: 'Caducado' }], get: (i) => [isLow(i) ? 'low' : '', expiryState(i) ?? ''].filter(Boolean) },
        ]}
        sorts={[
          { key: 'name', label: 'Nombre', fn: (a, b) => a.name.localeCompare(b.name) },
          { key: 'expiry', label: 'Caducidad', fn: (a, b) => (a.expiryDate ?? '9999').localeCompare(b.expiryDate ?? '9999') },
          { key: 'qty', label: 'Cantidad', fn: (a, b) => a.quantity - b.quantity },
        ]}
        extraActions={(i) => [{ label: 'Añadir a la compra', icon: ShoppingCart, onSelect: () => toShopping([i]) }]}
        bulkActions={(ids) => [{ label: 'A la compra', icon: ShoppingCart, onSelect: () => toShopping(all.filter((i) => ids.includes(i.id))) }]}
        renderRow={(i) => {
          const exp = expiryState(i);
          return (
            <RowContent
              leading={i.photoIds?.[0] ? <BlobImage id={i.photoIds[0]} className="size-10 rounded-xl" /> : <IconTile icon={Boxes} color={meta.color} />}
              title={i.name}
              subtitle={[i.location, i.expiryDate && `Caduca ${formatDate(i.expiryDate)}`].filter(Boolean).join(' · ') || undefined}
              meta={(isLow(i) || exp) ? <>
                {isLow(i) && <Badge color="#E5A94D"><AlertTriangle size={11} className="mr-1 inline" />Stock bajo</Badge>}
                {exp === 'soon' && <Badge color="#D08A5C">Caduca pronto</Badge>}
                {exp === 'expired' && <Badge color="#D65C5C">Caducado</Badge>}
              </> : undefined}
              trailing={
                <div className="flex items-center gap-0.5 rounded-xl bg-surface-2 p-0.5" onClick={(e) => e.stopPropagation()}>
                  <IconButton icon={Minus} label="Restar" size="sm" onClick={() => step(i, -1)} disabled={i.quantity <= 0} />
                  <span className="min-w-12 text-center text-sm font-bold tabular">{i.quantity} <span className="text-xs font-medium text-muted">{i.unit}</span></span>
                  <IconButton icon={Plus} label="Sumar" size="sm" onClick={() => step(i, 1)} />
                </div>
              }
            />
          );
        }}
        empty={{ icon: Boxes, title: 'Inventario vacío', description: 'Controla despensa, nevera, productos de limpieza y más. Recibe avisos de caducidad y stock bajo.', color: meta.color }}
      />
    </Page>
  );
}
