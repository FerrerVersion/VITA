import { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Field, Select, Switch } from '@/components/ui/Field';
import { toast } from '@/components/ui/Toast';
import { IMPORT_TARGETS, autoMap, commitImport, parseCSV, prepareImport, type PreparedRow } from '@/services/csv';
import { cn } from '@/utils/cn';

/** Importación CSV en 3 pasos: archivo → columnas → revisión (errores y duplicados). */
export function CsvImport({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tableKey, setTableKey] = useState(IMPORT_TARGETS[0].table);
  const [rows, setRows] = useState<string[][] | null>(null);
  const [fileName, setFileName] = useState('');
  const [map, setMap] = useState<Record<string, number>>({});
  const [prepared, setPrepared] = useState<PreparedRow[] | null>(null);
  const [skipDup, setSkipDup] = useState(true);
  const [busy, setBusy] = useState(false);
  const target = IMPORT_TARGETS.find((t) => t.table === tableKey)!;
  const headers = rows?.[0] ?? [];
  const reset = () => (setRows(null), setPrepared(null), setMap({}), setFileName(''));
  const close = () => (reset(), onClose());
  const load = async (f?: File) => {
    if (!f) return;
    const parsed = parseCSV(await f.text());
    if (parsed.length < 2) return toast.error('El archivo no tiene filas de datos');
    setRows(parsed);
    setFileName(f.name);
    setMap(autoMap(target, parsed[0]));
    setPrepared(null);
  };
  const review = async () => setPrepared(await prepareImport(target, rows!, map));
  const stats = useMemo(() => prepared && { ok: prepared.filter((r) => !r.errors.length && !r.duplicate).length, dup: prepared.filter((r) => !r.errors.length && r.duplicate).length, err: prepared.filter((r) => r.errors.length).length }, [prepared]);
  const run = async () => {
    if (!prepared) return;
    setBusy(true);
    try {
      const n = await commitImport(target, prepared, { skipDuplicates: skipDup });
      toast.success(`${n} registros importados`);
      close();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={close} title="Importar CSV" size="lg"
      footer={<><Button variant="ghost" onClick={close}>Cancelar</Button>{rows && !prepared && <Button variant="primary" onClick={review}>Revisar</Button>}{prepared && <Button variant="primary" loading={busy} disabled={!stats?.ok && !(stats?.dup && !skipDup)} onClick={run}>Importar</Button>}</>}>
      <div className="space-y-4">
        <Field label="Importar en"><Select value={tableKey} onChange={(e) => (setTableKey(e.target.value), reset())} options={IMPORT_TARGETS.map((t) => ({ value: t.table, label: t.label }))} /></Field>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line p-4 text-sm hover:bg-surface-2">
          <Upload size={16} /> {fileName || 'Elegir archivo .csv (separado por comas, punto y coma o tabuladores)'}
          <input type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={(e) => load(e.target.files?.[0])} />
        </label>
        {rows && !prepared && (
          <div className="space-y-2">
            <p className="text-sm font-semibold">Relaciona las columnas ({rows.length - 1} filas)</p>
            {target.fields.map((f) => (
              <div key={f.key} className="grid grid-cols-[1fr_1.4fr] items-center gap-2">
                <span className="text-sm">{f.label}{f.required ? ' *' : ''}</span>
                <Select aria-label={f.label} value={map[f.key] === undefined ? '' : String(map[f.key])} onChange={(e) => setMap({ ...map, [f.key]: e.target.value === '' ? (undefined as unknown as number) : Number(e.target.value) })} options={[{ value: '', label: '— No importar —' }, ...headers.map((h, i) => ({ value: String(i), label: h || `Columna ${i + 1}` }))]} />
              </div>
            ))}
            {target.table === 'transactions' && <p className="text-xs text-muted">Sin columna de tipo, los importes negativos se importan como gastos y los positivos como ingresos. Se cargan en tu cuenta por defecto.</p>}
          </div>
        )}
        {prepared && stats && (
          <div className="space-y-3">
            <p className="text-sm"><b className="text-success">{stats.ok}</b> listas · <b className="text-[#C98A2E]">{stats.dup}</b> posibles duplicados · <b className="text-danger">{stats.err}</b> con errores (no se importan)</p>
            <Switch checked={skipDup} onChange={setSkipDup} label="Omitir duplicados" />
            <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-xl border border-line text-xs">
              {prepared.slice(0, 200).map((r) => (
                <li key={r.line} className={cn('flex gap-2 px-3 py-1.5', r.errors.length ? 'text-danger' : r.duplicate ? 'text-[#C98A2E]' : '')}>
                  <span className="w-10 shrink-0 text-muted">#{r.line}</span>
                  <span className="min-w-0 flex-1 truncate">{Object.values(r.data).map(String).join(' · ')}</span>
                  {r.errors.length ? <span>{r.errors.join(', ')}</span> : r.duplicate ? <span>Duplicado</span> : null}
                </li>
              ))}
            </ul>
            <Button size="sm" variant="ghost" onClick={() => setPrepared(null)}>Volver a las columnas</Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
