import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Download, Eye, File, FileImage, FileText, FolderOpen, Plus, ExternalLink } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent, IconTile } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { documentDef } from './def';
import { DOCUMENT_CATEGORIES, toOptions } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { daysUntil, formatDate } from '@/utils/dates';
import { download, formatBytes } from '@/utils/text';
import { useFileUrl } from '@/storage/files';
import { toast } from '@/components/ui/Toast';
import type { DocumentRecord } from '@/types/entities';

const isImage = (d: DocumentRecord) => d.fileType?.startsWith('image/');
const isPdf = (d: DocumentRecord) => d.fileType === 'application/pdf';
const RELATED_LABEL: Record<string, string> = { trip: 'Viaje', vehicle: 'Vehículo', pet: 'Mascota', maintenance: 'Mantenimiento', transaction: 'Gasto', goal: 'Objetivo' };

export async function downloadDocument(d: DocumentRecord) {
  if (!d.fileId) return toast.info('Este documento no tiene archivo adjunto');
  const f = await db.files.get(d.fileId);
  if (!f) return toast.error('No se encontró el archivo');
  download(f.blob, f.name || d.name);
}

function expiryBadge(d: DocumentRecord) {
  const n = daysUntil(d.expiryDate);
  if (n === null) return null;
  if (n < 0) return <Badge color="#D65C5C">Caducado</Badge>;
  if (n <= 30) return <Badge color="#E5A94D">Caduca en {n} días</Badge>;
  return <Badge>Caduca {formatDate(d.expiryDate)}</Badge>;
}

export default function DocumentsPage() {
  const meta = MODULE_BY_KEY.documents;
  const docs = useLiveQuery(() => db.documents.toArray(), []);
  const [viewing, setViewing] = useState<DocumentRecord | null>(null);
  const all = docs ?? [];
  const cats = [...new Set([...DOCUMENT_CATEGORIES, ...all.map((d) => d.category)])];
  const tags = [...new Set(all.flatMap((d) => d.tags ?? []))];
  const icon = (d: DocumentRecord) => (isImage(d) ? FileImage : isPdf(d) ? FileText : File);

  return (
    <Page wide>
      <PageHeader title="Documentos" subtitle="Facturas, garantías, seguros y más, guardados en tu dispositivo" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(documentDef)}>Nuevo documento</Button>} />
      <EntityList<DocumentRecord>
        def={documentDef}
        items={docs}
        viewKey="documents"
        defaultView="list"
        gridClassName="grid-cols-2 md:grid-cols-3 xl:grid-cols-5"
        onOpen={(d) => (d.fileId ? setViewing(d) : openForm(documentDef, d))}
        search={(d) => [d.name, d.description, d.category, d.notes, ...(d.tags ?? [])]}
        filters={[
          { key: 'category', label: 'Categoría', options: toOptions(cats), get: (d) => d.category },
          ...(tags.length ? [{ key: 'tag', label: 'Etiqueta', options: toOptions(tags), get: (d: DocumentRecord) => d.tags ?? [] }] : []),
          { key: 'type', label: 'Tipo', options: [{ value: 'image', label: 'Imágenes' }, { value: 'pdf', label: 'PDF' }, { value: 'other', label: 'Otros' }, { value: 'none', label: 'Sin archivo' }], get: (d) => (!d.fileId ? 'none' : isImage(d) ? 'image' : isPdf(d) ? 'pdf' : 'other') },
          { key: 'expiry', label: 'Caducidad', options: [{ value: 'soon', label: 'Caducan pronto' }, { value: 'expired', label: 'Caducados' }], get: (d) => { const n = daysUntil(d.expiryDate); return n === null ? undefined : n < 0 ? 'expired' : n <= 30 ? 'soon' : undefined; } },
        ]}
        sorts={[
          { key: 'date', label: 'Fecha', fn: (a, b) => (b.date ?? b.createdAt).localeCompare(a.date ?? a.createdAt) },
          { key: 'name', label: 'Nombre', fn: (a, b) => a.name.localeCompare(b.name) },
          { key: 'expiry', label: 'Caducidad', fn: (a, b) => (a.expiryDate ?? '9999').localeCompare(b.expiryDate ?? '9999') },
          { key: 'size', label: 'Tamaño', fn: (a, b) => (b.fileSize ?? 0) - (a.fileSize ?? 0) },
        ]}
        extraActions={(d) => d.fileId ? [{ label: 'Ver', icon: Eye, onSelect: () => setViewing(d) }, { label: 'Descargar', icon: Download, onSelect: () => downloadDocument(d) }] : []}
        renderCard={(d) => (
          <div>
            <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-surface-2">
              {isImage(d) && d.fileId ? <BlobImage id={d.fileId} className="size-full" /> : <IconTile icon={icon(d)} color={meta.color} size={56} />}
            </div>
            <div className="p-3">
              <h3 className="truncate pr-6 text-sm font-bold">{d.name}</h3>
              <p className="truncate text-xs text-muted">{d.category}{d.fileSize ? ` · ${formatBytes(d.fileSize)}` : ''}</p>
              <div className="mt-1.5">{expiryBadge(d)}</div>
            </div>
          </div>
        )}
        renderRow={(d) => (
          <RowContent
            leading={isImage(d) && d.fileId ? <BlobImage id={d.fileId} className="size-10 rounded-xl" /> : <IconTile icon={icon(d)} color={meta.color} />}
            title={d.name}
            subtitle={[d.category, d.date && formatDate(d.date), d.fileSize && formatBytes(d.fileSize), d.relatedType && RELATED_LABEL[d.relatedType]].filter(Boolean).join(' · ')}
            meta={(d.expiryDate || d.tags?.length) ? <>{expiryBadge(d)}{d.tags?.map((t) => <Badge key={t} variant="outline">#{t}</Badge>)}</> : undefined}
          />
        )}
        empty={{ icon: FolderOpen, title: 'Sin documentos', description: 'Guarda facturas, garantías, contratos o justificantes. Se almacenan solo en este dispositivo.', color: meta.color }}
      />
      <DocumentViewer doc={viewing} onClose={() => setViewing(null)} />
    </Page>
  );
}

function DocumentViewer({ doc, onClose }: { doc: DocumentRecord | null; onClose: () => void }) {
  const url = useFileUrl(doc?.fileId, 'full', !!doc);
  return (
    <Modal
      open={!!doc}
      onClose={onClose}
      title={doc?.name}
      description={doc ? [doc.category, doc.fileSize && formatBytes(doc.fileSize)].filter(Boolean).join(' · ') : undefined}
      size="xl"
      mobile="full"
      footer={doc && <>
        <Button variant="ghost" onClick={() => { const d = doc; onClose(); openForm(documentDef, d); }}>Editar</Button>
        {url && <Button variant="secondary" icon={ExternalLink} onClick={() => window.open(url, '_blank', 'noopener')}>Abrir</Button>}
        <Button variant="primary" icon={Download} onClick={() => downloadDocument(doc)}>Descargar</Button>
      </>}
    >
      {!doc ? null : !url ? <div className="h-60 animate-pulse rounded-2xl bg-surface-2" /> : isImage(doc) ? (
        <img src={url} alt={doc.name} className="mx-auto max-h-[70vh] rounded-xl object-contain" />
      ) : isPdf(doc) ? (
        <iframe src={url} title={doc.name} className="h-[70vh] w-full rounded-xl border border-line bg-white" />
      ) : (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <IconTile icon={File} size={64} />
          <p className="text-sm text-muted">No se puede previsualizar este tipo de archivo ({doc.fileType || 'desconocido'}). Descárgalo para abrirlo.</p>
        </div>
      )}
      {doc?.description && <p className="mt-3 text-sm whitespace-pre-wrap">{doc.description}</p>}
    </Modal>
  );
}
