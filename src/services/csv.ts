import { db } from '@/database/db';
import { createRecord } from '@/database/repositories/base';
import { getDefaultAccountId } from '@/services/accounts';
import { ME } from '@/services/finance';

/** Campos de importe (en céntimos en la base de datos; en CSV se escriben con decimales). */
export const MONEY_FIELDS = new Set(['amount', 'price', 'cost', 'budget', 'target', 'principal', 'estimatedPrice', 'realPrice', 'initialBalance', 'purchasePrice', 'currentValue', 'value', 'estimate', 'fees', 'payment', 'dailyBudget', 'interest', 'originalAmount']);

const BOM = String.fromCharCode(0xfeff);
const esc = (v: string) => (/[",;\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

function cell(key: string, v: unknown): string {
  if (v === undefined || v === null) return '';
  if (MONEY_FIELDS.has(key) && typeof v === 'number') return (v / 100).toFixed(2);
  if (Array.isArray(v)) return v.every((x) => typeof x !== 'object') ? v.join('|') : JSON.stringify(v);
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** CSV con todas las columnas presentes (separador «;» para abrirlo bien en Excel en español). */
export function toCSV(rows: Record<string, unknown>[], sep = ';'): string {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const lines = [cols.join(sep), ...rows.map((r) => cols.map((c) => esc(cell(c, r[c]))).join(sep))];
  return `${BOM}${lines.join('\r\n')}`;
}

export async function exportTableCSV(table: string): Promise<Blob> {
  return new Blob([toCSV(await db.table(table).toArray())], { type: 'text/csv;charset=utf-8' });
}

/** Lector de CSV: comillas, saltos de línea en celdas y separador «,» «;» o tabulador (detectado). */
export function parseCSV(text: string): string[][] {
  const src = text.startsWith(BOM) ? text.slice(1) : text;
  const first = src.split(/\r?\n/, 1)[0] ?? '';
  const sep = [';', ',', '\t'].map((s) => ({ s, n: first.split(s).length })).sort((a, b) => b.n - a.n)[0].s;
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cur += '"';
        i++;
      }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cur);
      cur = '';
    }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cur);
      cur = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

/** «12,50», «-1.234,56 €», «1,234.56» → céntimos. */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[^\d,.-]/g, '');
  if (!s || !/\d/.test(s)) return null;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

/** «31/12/2026», «31-12-26», «2026-12-31» → ISO. */
export function parseDateCell(raw: string): string | null {
  const s = raw.trim();
  let y: string, mo: number, d: number;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) [y, mo, d] = [m[1], Number(m[2]), Number(m[3])];
  else {
    m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
    if (!m) return null;
    [y, mo, d] = [m[3].length === 2 ? `20${m[3]}` : m[3], Number(m[2]), Number(m[1])];
  }
  // Fecha real (descarta 31/02, mes 13…).
  const dt = new Date(Date.UTC(Number(y), mo - 1, d));
  if (dt.getUTCFullYear() !== Number(y) || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export interface ImportField {
  key: string;
  label: string;
  type: 'text' | 'money' | 'date' | 'number';
  required?: boolean;
  aliases: string[];
}

export interface ImportTarget {
  table: string;
  label: string;
  fields: ImportField[];
  /** Clave para detectar duplicados. */
  dupKey: (r: Record<string, unknown>) => string;
  /** Completa los datos con valores por defecto obligatorios. */
  finalize: (r: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

export const IMPORT_TARGETS: ImportTarget[] = [
  {
    table: 'transactions', label: 'Movimientos (gastos e ingresos)',
    fields: [
      { key: 'date', label: 'Fecha', type: 'date', required: true, aliases: ['fecha', 'date', 'fechaoperacion', 'fechavalor'] },
      { key: 'title', label: 'Concepto', type: 'text', required: true, aliases: ['concepto', 'descripcion', 'title', 'titulo', 'detalle'] },
      { key: 'amount', label: 'Importe', type: 'money', required: true, aliases: ['importe', 'amount', 'cantidad', 'valor'] },
      { key: 'category', label: 'Categoría', type: 'text', aliases: ['categoria', 'category'] },
      { key: 'type', label: 'Tipo (gasto/ingreso)', type: 'text', aliases: ['tipo', 'type'] },
      { key: 'notes', label: 'Notas', type: 'text', aliases: ['notas', 'notes', 'observaciones'] },
    ],
    dupKey: (r) => `${r.date}|${r.amount}|${norm(String(r.title ?? ''))}`,
    finalize: async (r) => {
      const amount = Number(r.amount);
      const t = norm(String(r.type ?? ''));
      // Sin columna de tipo: los importes negativos son gastos y los positivos ingresos (formato bancario).
      const type = t.startsWith('ing') || t === 'income' ? 'income' : t.startsWith('gas') || t === 'expense' ? 'expense' : amount < 0 ? 'expense' : 'income';
      return { ...r, type, amount: Math.abs(amount), category: r.category || (type === 'expense' ? 'Otros' : 'Otros'), payerId: ME, personId: ME, accountId: await getDefaultAccountId(), paymentMethod: 'Tarjeta' };
    },
  },
  {
    table: 'tasks', label: 'Tareas',
    fields: [
      { key: 'title', label: 'Nombre', type: 'text', required: true, aliases: ['nombre', 'tarea', 'title', 'titulo'] },
      { key: 'dueDate', label: 'Fecha', type: 'date', aliases: ['fecha', 'vence', 'duedate', 'fechalimite'] },
      { key: 'category', label: 'Categoría', type: 'text', aliases: ['categoria', 'category'] },
      { key: 'description', label: 'Descripción', type: 'text', aliases: ['descripcion', 'description', 'notas'] },
    ],
    dupKey: (r) => `${norm(String(r.title ?? ''))}|${r.dueDate ?? ''}`,
    finalize: async (r) => ({ ...r, status: 'pending', priority: 'medium' }),
  },
  {
    table: 'contacts', label: 'Personas',
    fields: [
      { key: 'name', label: 'Nombre', type: 'text', required: true, aliases: ['nombre', 'name', 'firstname'] },
      { key: 'lastName', label: 'Apellidos', type: 'text', aliases: ['apellidos', 'apellido', 'lastname'] },
      { key: 'phone', label: 'Teléfono', type: 'text', aliases: ['telefono', 'phone', 'movil'] },
      { key: 'email', label: 'Correo', type: 'text', aliases: ['email', 'correo', 'mail'] },
      { key: 'birthday', label: 'Cumpleaños', type: 'date', aliases: ['cumpleanos', 'birthday', 'nacimiento', 'fechanacimiento'] },
      { key: 'relation', label: 'Relación', type: 'text', aliases: ['relacion', 'relation', 'grupo'] },
    ],
    dupKey: (r) => `${norm(String(r.name ?? ''))}|${norm(String(r.lastName ?? ''))}`,
    finalize: async (r) => r,
  },
  {
    table: 'inventory', label: 'Inventario',
    fields: [
      { key: 'name', label: 'Producto', type: 'text', required: true, aliases: ['producto', 'nombre', 'name'] },
      { key: 'quantity', label: 'Cantidad', type: 'number', aliases: ['cantidad', 'quantity', 'unidades'] },
      { key: 'category', label: 'Categoría', type: 'text', aliases: ['categoria', 'category'] },
      { key: 'location', label: 'Ubicación', type: 'text', aliases: ['ubicacion', 'location', 'lugar'] },
      { key: 'expiryDate', label: 'Caducidad', type: 'date', aliases: ['caducidad', 'expiry', 'expirydate'] },
    ],
    dupKey: (r) => norm(String(r.name ?? '')),
    finalize: async (r) => ({ ...r, quantity: r.quantity ?? 1, category: r.category || 'Despensa' }),
  },
];

export function autoMap(target: ImportTarget, headers: string[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const f of target.fields) {
    const i = headers.findIndex((h) => f.aliases.includes(norm(h)) || norm(h) === norm(f.label));
    if (i >= 0) map[f.key] = i;
  }
  return map;
}

export interface PreparedRow {
  line: number;
  data: Record<string, unknown>;
  errors: string[];
  duplicate: boolean;
}

/** Convierte y valida cada fila; marca duplicados frente a lo existente y dentro del propio archivo. */
export async function prepareImport(target: ImportTarget, rows: string[][], map: Record<string, number>, hasHeader = true): Promise<PreparedRow[]> {
  const body = hasHeader ? rows.slice(1) : rows;
  const existing = new Set((await db.table(target.table).toArray()).map((r) => target.dupKey(r as Record<string, unknown>)));
  const seen = new Set<string>();
  return body.map((cells, idx) => {
    const data: Record<string, unknown> = {};
    const errors: string[] = [];
    for (const f of target.fields) {
      const i = map[f.key];
      const raw = i === undefined ? '' : (cells[i] ?? '').trim();
      if (!raw) {
        if (f.required) errors.push(`Falta «${f.label}»`);
        continue;
      }
      if (f.type === 'money') {
        const c = parseAmount(raw);
        if (c === null) errors.push(`Importe no válido: ${raw}`);
        else data[f.key] = c;
      } else if (f.type === 'date') {
        const d = parseDateCell(raw);
        if (!d) errors.push(`Fecha no válida: ${raw}`);
        else data[f.key] = d;
      } else if (f.type === 'number') {
        const n = Number(raw.replace(',', '.'));
        if (!Number.isFinite(n)) errors.push(`Número no válido: ${raw}`);
        else data[f.key] = n;
      } else data[f.key] = raw;
    }
    if (target.table === 'transactions' && data.amount === 0) errors.push('Importe 0');
    const key = target.dupKey(target.table === 'transactions' && typeof data.amount === 'number' ? { ...data, amount: Math.abs(data.amount) } : data);
    const duplicate = existing.has(key) || seen.has(key);
    seen.add(key);
    return { line: idx + (hasHeader ? 2 : 1), data, errors, duplicate };
  });
}

export async function commitImport(target: ImportTarget, rows: PreparedRow[], opts: { skipDuplicates: boolean }): Promise<number> {
  let n = 0;
  for (const r of rows) {
    if (r.errors.length || (opts.skipDuplicates && r.duplicate)) continue;
    await createRecord(target.table, await target.finalize(r.data), { log: false });
    n++;
  }
  return n;
}
