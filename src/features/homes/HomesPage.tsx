import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Home as HomeIcon, Plus } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { HOME_TYPES, homeDef } from './def';
import { MODULE_BY_KEY } from '@/constants/modules';
import { optionLabel } from '@/constants/options';
import { formatMoney } from '@/utils/money';
import type { Home } from '@/types/v2';

export default function HomesPage() {
  const meta = MODULE_BY_KEY.homes;
  const nav = useNavigate();
  const homes = useLiveQuery(() => db.homes.toArray(), []);
  const year = new Date().getFullYear().toString();
  const spent = useLiveQuery(async () => {
    const txs = await db.transactions.where('homeId').above('').filter((t) => t.type === 'expense' && t.date.startsWith(year)).toArray();
    return txs.reduce<Record<string, number>>((m, t) => ({ ...m, [t.homeId!]: (m[t.homeId!] ?? 0) + t.amount }), {});
  }, [year]) ?? {};
  return (
    <Page wide>
      <PageHeader title="Viviendas" subtitle="Casas, estancias, facturas y electrodomésticos" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(homeDef)}>Nueva vivienda</Button>} />
      <EntityList<Home>
        def={homeDef}
        items={homes}
        defaultView="grid"
        viewKey="homes"
        onOpen={(h) => nav(`/viviendas/${h.id}`)}
        search={(h) => [h.name, h.address, h.notes]}
        renderCard={(h) => (
          <div>
            <div className="relative h-28 bg-surface-2">{h.photoIds?.[0] ? <BlobImage id={h.photoIds[0]} className="size-full" /> : <div className="flex size-full items-center justify-center text-4xl">🏠</div>}<Badge variant="solid" color={meta.color} className="absolute top-2 left-2">{optionLabel(HOME_TYPES, h.type)}</Badge></div>
            <div className="p-3"><h3 className="truncate font-bold">{h.name}</h3><p className="truncate text-xs text-muted">{h.address || (h.area ? `${h.area} m²` : '')}</p><p className="mt-1 text-xs">Gastos {year}: <b className="tabular">{formatMoney(spent[h.id] ?? 0)}</b></p></div>
          </div>
        )}
        renderRow={(h) => <RowContent title={h.name} subtitle={[optionLabel(HOME_TYPES, h.type), h.address].filter(Boolean).join(' · ')} trailing={<span className="text-sm tabular">{formatMoney(spent[h.id] ?? 0)}</span>} />}
        empty={{ icon: HomeIcon, title: 'Sin viviendas', description: 'Añade tu casa para organizar estancias, facturas, electrodomésticos, garantías y reformas.', color: meta.color }}
      />
    </Page>
  );
}
