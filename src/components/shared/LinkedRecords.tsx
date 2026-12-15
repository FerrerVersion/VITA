import { useLiveQuery } from 'dexie-react-hooks';
import { FileText, Receipt, Download } from 'lucide-react';
import { db } from '@/database/db';
import { ChildSection } from './ChildSection';
import { RowContent, IconTile } from './EntityList';
import { expenseDef } from '@/features/finances/def';
import { documentDef } from '@/features/documents/def';
import { formatMoney } from '@/utils/money';
import { formatDate } from '@/utils/dates';
import { formatBytes, download } from '@/utils/text';
import type { RelatedType, Transaction } from '@/types/entities';

type TxField = 'tripId' | 'planId' | 'vehicleId' | 'petId' | 'maintenanceId';

/** Gastos relacionados con un registro (viaje, vehículo, mascota…). Sin duplicar: se filtra por la relación. */
export function LinkedExpenses({ field, id, defaults, title = 'Gastos' }: { field: TxField; id: string; defaults?: Partial<Transaction>; title?: string }) {
  const txs = useLiveQuery(() => db.transactions.where(field).equals(id).reverse().sortBy('date'), [field, id]);
  const total = (txs ?? []).reduce((a, t) => a + t.amount, 0);
  return (
    <ChildSection<Transaction>
      title={title}
      icon={Receipt}
      def={expenseDef}
      items={txs}
      newInitial={{ [field]: id, ...defaults }}
      addLabel="Gasto"
      emptyText="Sin gastos relacionados."
      headerExtra={total > 0 ? <span className="text-sm font-bold tabular">{formatMoney(total)}</span> : undefined}
      renderRow={(t) => <RowContent leading={<IconTile icon={Receipt} color="#D65C5C" size={36} />} title={t.title} subtitle={`${formatDate(t.date)} · ${t.category}`} trailing={<span className="font-bold tabular">{formatMoney(t.amount)}</span>} />}
    />
  );
}

export function LinkedDocuments({ type, id, title = 'Documentos', category }: { type: RelatedType; id: string; title?: string; category?: string }) {
  const docs = useLiveQuery(() => db.documents.where('[relatedType+relatedId]').equals([type, id]).toArray(), [type, id]);
  return (
    <ChildSection
      title={title}
      icon={FileText}
      def={documentDef}
      items={docs}
      newInitial={{ relatedType: type, relatedId: id, category: category ?? 'Otros' }}
      addLabel="Documento"
      emptyText="Sin documentos adjuntos."
      extraActions={(d) =>
        d.fileId
          ? [{ label: 'Descargar', icon: Download, onSelect: async () => { const f = await db.files.get(d.fileId!); if (f) download(f.blob, f.name); } }]
          : []
      }
      renderRow={(d) => <RowContent leading={<IconTile icon={FileText} color="#8C8C7A" size={36} />} title={d.name} subtitle={`${d.category}${d.fileSize ? ` · ${formatBytes(d.fileSize)}` : ''}${d.expiryDate ? ` · caduca ${formatDate(d.expiryDate)}` : ''}`} />}
    />
  );
}
