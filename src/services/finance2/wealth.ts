import { db } from '@/database/db';
import { balancesByAccount } from '@/services/accounts';
import { computeDebts, myDebtPosition } from '@/services/finance';
import { accountMap } from '@/services/accounts';
import { isLiability, loanStatus } from './loans';
import { uuid, nowISO } from '@/utils/id';
import { todayISO } from '@/utils/dates';

export const ASSET_KINDS = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'investment', label: 'Inversiones' },
  { value: 'property', label: 'Vivienda / inmueble' },
  { value: 'vehicle', label: 'Vehículo' },
  { value: 'personal', label: 'Bienes personales' },
  { value: 'other', label: 'Otros activos' },
];
export const LIABILITY_KINDS = [
  { value: 'loan', label: 'Préstamo' },
  { value: 'mortgage', label: 'Hipoteca' },
  { value: 'financing', label: 'Financiación' },
  { value: 'debt', label: 'Deuda' },
  { value: 'other', label: 'Otra obligación' },
];

export interface WealthLine {
  key: string;
  side: 'asset' | 'liability';
  group: string;
  name: string;
  value: number;
  link?: string;
  /** De dónde sale el valor: registro de VITA (automático) o valoración manual. */
  source: 'account' | 'vehicle' | 'home' | 'loan' | 'debt' | 'manual';
}

/**
 * Patrimonio a partir de los datos registrados.
 * Para no contar dos veces: cuentas, vehículos (valor actual), viviendas (valor) y préstamos se toman de sus
 * módulos; las valoraciones manuales enlazadas a uno de esos registros sustituyen a su valor, no se suman.
 */
export async function computeWealth(currency: string) {
  const [accounts, txs, vehicles, homes, loans, payments, manual, settlements] = await Promise.all([
    db.accounts.toArray(), db.transactions.toArray(), db.vehicles.toArray(), db.homes.toArray(), db.loans.toArray(), db.loanPayments.toArray(), db.wealthItems.toArray(), db.settlements.toArray(),
  ]);
  const lines: WealthLine[] = [];
  const overridden = new Set(manual.filter((m) => m.linkId).map((m) => m.linkId!));
  const balances = balancesByAccount(accounts, txs);
  for (const a of accounts) {
    if (a.archived || !a.includeInTotal || (a.currency ?? currency) !== currency) continue;
    const v = balances.get(a.id) ?? 0;
    lines.push({ key: `acc:${a.id}`, side: v >= 0 ? 'asset' : 'liability', group: 'Cuentas', name: a.name, value: Math.abs(v), link: `/economia/cuentas/${a.id}`, source: 'account' });
  }
  for (const v of vehicles) {
    if (!v.currentValue || overridden.has(v.id)) continue;
    lines.push({ key: `veh:${v.id}`, side: 'asset', group: 'Vehículos', name: `${v.brand} ${v.model}`.trim(), value: v.currentValue, link: `/vehiculos/${v.id}`, source: 'vehicle' });
  }
  for (const h of homes) {
    if (!h.value || overridden.has(h.id) || h.type === 'rented') continue;
    lines.push({ key: `home:${h.id}`, side: 'asset', group: 'Viviendas', name: h.name, value: h.value, link: `/viviendas/${h.id}`, source: 'home' });
  }
  for (const l of loans) {
    if (overridden.has(l.id)) continue;
    const st = loanStatus(l, payments.filter((p) => p.loanId === l.id));
    if (!st.outstanding) continue;
    lines.push({ key: `loan:${l.id}`, side: isLiability(l) ? 'liability' : 'asset', group: isLiability(l) ? 'Préstamos' : 'Dinero prestado', name: l.name, value: st.outstanding, link: `/economia/prestamos/${l.id}`, source: 'loan' });
  }
  // Deudas de gastos compartidos (lo que te deben / debes).
  const pos = myDebtPosition(computeDebts(txs, settlements, accountMap(accounts)));
  if (pos.owedToMe) lines.push({ key: 'debts:in', side: 'asset', group: 'Deudas', name: 'Te deben (gastos compartidos)', value: pos.owedToMe, link: '/economia?tab=shared', source: 'debt' });
  if (pos.iOwe) lines.push({ key: 'debts:out', side: 'liability', group: 'Deudas', name: 'Debes (gastos compartidos)', value: pos.iOwe, link: '/economia?tab=shared', source: 'debt' });
  for (const m of manual) lines.push({ key: `man:${m.id}`, side: m.side, group: m.side === 'asset' ? (ASSET_KINDS.find((k) => k.value === m.kind)?.label ?? 'Otros') : (LIABILITY_KINDS.find((k) => k.value === m.kind)?.label ?? 'Otros'), name: m.name, value: m.value, link: `/economia/patrimonio?open=${m.id}`, source: 'manual' });
  const assets = lines.filter((l) => l.side === 'asset').reduce((a, l) => a + l.value, 0);
  const liabilities = lines.filter((l) => l.side === 'liability').reduce((a, l) => a + l.value, 0);
  return { lines, assets, liabilities, net: assets - liabilities };
}

/** Guarda (o actualiza) la foto del patrimonio del día para la evolución histórica. */
export async function snapshotWealth(currency: string, date = todayISO()) {
  const w = await computeWealth(currency);
  const existing = await db.wealthSnapshots.where('date').equals(date).first();
  if (existing) await db.wealthSnapshots.update(existing.id, { assets: w.assets, liabilities: w.liabilities });
  else await db.wealthSnapshots.add({ id: uuid(), date, assets: w.assets, liabilities: w.liabilities, createdAt: nowISO() });
  return w;
}
