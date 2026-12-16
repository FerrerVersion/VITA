import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, Equal, Trash2 } from 'lucide-react';
import { db } from '@/database/db';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Field, Input, Segmented, Select, Switch, Textarea } from '@/components/ui/Field';
import { toast } from '@/components/ui/Toast';
import { openForm } from '@/components/shared/formStore';
import { deleteWithUndo } from '@/components/shared/actions';
import { AccountSelect } from '@/components/shared/AccountPicker';
import { CategorySelect, ColorPicker, ContactsPicker, EmojiPicker, PersonChip, PersonPicker, PhotoPicker } from '@/components/shared/Pickers';
import { AccountCard } from './components';
import { MOVEMENT_DEFS } from './def';
import { ACCOUNT_COLORS, ACCOUNT_TYPES, ACCOUNT_TYPE_BY_VALUE, getDefaultAccountId, saveAccount, saveContribution, saveSettlement, saveTransfer, setDefaultAccount, type AccountInput } from '@/services/accounts';
import { computeDebts, computeSplits, expensePayers, ME } from '@/services/finance';
import { usePeople } from '@/services/people';
import { saveProfile } from '@/services/profile';
import { saveRecord } from '@/database/repositories/base';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '@/constants/options';
import { usePrefs } from '@/hooks/usePrefs';
import { centsToInput, formatMoney, toCents } from '@/utils/money';
import { todayISO } from '@/utils/dates';
import { cn } from '@/utils/cn';
import type { Account, Settlement, Transaction, Transfer } from '@/types/entities';

export const CURRENCIES = [
  { value: 'EUR', label: 'Euro (€)' },
  { value: 'USD', label: 'Dólar estadounidense ($)' },
  { value: 'GBP', label: 'Libra esterlina (£)' },
  { value: 'MXN', label: 'Peso mexicano (MX$)' },
  { value: 'ARS', label: 'Peso argentino (ARS)' },
  { value: 'COP', label: 'Peso colombiano (COP)' },
  { value: 'CLP', label: 'Peso chileno (CLP)' },
  { value: 'CHF', label: 'Franco suizo (CHF)' },
];

// ——— Estado de los diálogos (se abren desde cualquier pantalla) ———

type TransferDraft = Partial<Transfer> & { mode: 'transfer' | 'contribution' };
interface DialogState {
  account: Partial<Account> | null;
  transfer: TransferDraft | null;
  settlement: Partial<Settlement> | null;
  shared: Partial<Transaction> | null;
  set: (patch: Partial<Omit<DialogState, 'set'>>) => void;
}
const useDialogs = create<DialogState>((set) => ({ account: null, transfer: null, settlement: null, shared: null, set: (p) => set(p) }));

export const openAccountForm = (initial: Partial<Account> = {}) => useDialogs.getState().set({ account: initial });
export const openTransferForm = (initial: Partial<Transfer> = {}) => useDialogs.getState().set({ transfer: { ...initial, mode: 'transfer' } });
export const openContributionForm = (initial: Partial<Transfer> = {}) => useDialogs.getState().set({ transfer: { ...initial, mode: 'contribution' } });
export const openSettlementForm = (initial: Partial<Settlement> = {}) => useDialogs.getState().set({ settlement: initial });
export const openSharedExpense = (initial: Partial<Transaction> = {}) => useDialogs.getState().set({ shared: initial });

/** Abre el formulario adecuado para cualquier movimiento (gasto, transferencia, aportación, liquidación…). */
export async function openMovement(t: Transaction) {
  if (t.transferId) {
    const tr = await db.transfers.get(t.transferId);
    if (tr?.settlementId) {
      const st = await db.settlements.get(tr.settlementId);
      if (st) return openSettlementForm(st);
    }
    if (tr) return tr.kind === 'contribution' ? openContributionForm(tr) : openTransferForm(tr);
  }
  if (t.shared) return openSharedExpense(t);
  const def = MOVEMENT_DEFS[t.type];
  if (def) openForm(def, t as unknown as Record<string, unknown>);
}

export function FinanceDialogsHost() {
  const s = useDialogs();
  return (
    <>
      <AccountForm initial={s.account} onClose={() => s.set({ account: null })} />
      <TransferForm initial={s.transfer} onClose={() => s.set({ transfer: null })} />
      <SettlementForm initial={s.settlement} onClose={() => s.set({ settlement: null })} />
      <SharedExpenseForm initial={s.shared} onClose={() => s.set({ shared: null })} />
    </>
  );
}

function ErrorNote({ error }: { error: string }) {
  return (
    <AnimatePresence>
      {error && (
        <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="alert" className="mt-3 rounded-xl bg-[color-mix(in_oklab,var(--danger)_12%,transparent)] px-3 py-2 text-sm font-semibold text-danger">
          {error}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

const num = (s: string | undefined) => Number((s ?? '').replace(',', '.')) || 0;

/** Importe principal, grande y visible. */
function AmountInput({ value, onChange, label = 'Importe', currency, id }: { value: string; onChange: (v: string) => void; label?: string; currency?: string; id: string }) {
  const cur = currency ?? usePrefs.getState().currency;
  return (
    <div className="rounded-2xl bg-surface-2 p-4">
      <label htmlFor={id} className="block text-[13px] font-semibold text-ink-2">{label}</label>
      <div className="mt-1 flex items-baseline gap-2">
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          inputMode="decimal"
          placeholder="0,00"
          data-autofocus
          className="w-full min-w-0 bg-transparent text-[34px] leading-tight font-bold tracking-tight text-ink tabular outline-none placeholder:text-line-strong"
        />
        <span className="shrink-0 text-xl font-bold text-muted">{cur === 'EUR' ? '€' : cur}</span>
      </div>
    </div>
  );
}

// ——— Cuenta ———

const emptyAccount = (): AccountInput => ({ name: '', description: '', icon: '', color: ACCOUNT_COLORS[0], initialBalance: 0, openedAt: todayISO(), type: 'personal', holders: [{ personId: ME, share: 100 }], currency: usePrefs.getState().currency, includeInTotal: 1 });

function AccountForm({ initial, onClose }: { initial: Partial<Account> | null; onClose: () => void }) {
  const open = !!initial;
  const [a, setA] = useState<AccountInput>(emptyAccount());
  const [balance, setBalance] = useState('');
  const [shares, setShares] = useState<Record<string, string>>({});
  const [makeDefault, setMakeDefault] = useState(false);
  const [error, setError] = useState('');
  const { name } = usePeople();

  useEffect(() => {
    if (!initial) return;
    const base = { ...emptyAccount(), ...initial } as AccountInput;
    setA(base);
    setBalance(initial.initialBalance ? centsToInput(initial.initialBalance) : '');
    setShares(Object.fromEntries(base.holders.map((h) => [h.personId, String(h.share)])));
    setMakeDefault(!!initial.isDefault);
    setError('');
  }, [initial]);

  const ids = a.holders.map((h) => h.personId);
  const setHolders = (next: string[]) => {
    const eq = next.length ? Math.floor((100 / next.length) * 100) / 100 : 0;
    const parts = next.map((_, i) => (i === next.length - 1 ? Math.round((100 - eq * (next.length - 1)) * 100) / 100 : eq));
    setShares(Object.fromEntries(next.map((id, i) => [id, String(parts[i])])));
    setA((x) => {
      const type = next.length > 1 && x.type === 'personal' ? 'shared' : x.type;
      const color = type !== x.type && x.color === ACCOUNT_TYPE_BY_VALUE[x.type].color ? ACCOUNT_TYPE_BY_VALUE[type].color : x.color;
      return { ...x, holders: next.map((id, i) => ({ personId: id, share: parts[i] })), type, color };
    });
  };
  const holders = ids.map((id) => ({ personId: id, share: num(shares[id]) }));
  const shareSum = holders.reduce((s, h) => s + h.share, 0);

  const save = async () => {
    try {
      const id = await saveAccount({ ...a, holders, initialBalance: balance ? toCents(balance) : 0 });
      if (makeDefault) await setDefaultAccount(id);
      toast.success(initial?.id ? 'Cuenta actualizada' : 'Cuenta creada');
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const preview: Account = { ...(a as Account), id: 'preview', holders, initialBalance: balance ? toCents(balance) : 0, archived: 0, isDefault: makeDefault ? 1 : 0, createdAt: '', updatedAt: '', name: a.name || 'Nueva cuenta' };
  return (
    <Modal open={open} onClose={onClose} title={initial?.id ? 'Editar cuenta' : 'Nueva cuenta'} size="lg" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
      <div className="space-y-4">
        <AccountCard account={preview} balance={preview.initialBalance} compact className="mx-auto max-w-sm" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre de la cuenta" htmlFor="acc-name" className="sm:col-span-2"><Input id="acc-name" value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} placeholder="Cuenta compartida" /></Field>
          <Field label="Tipo de cuenta" className="sm:col-span-2">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ACCOUNT_TYPES.map((t) => (
                <button key={t.value} type="button" aria-pressed={a.type === t.value} onClick={() => setA({ ...a, type: t.value, color: initial?.id || a.color !== ACCOUNT_TYPE_BY_VALUE[a.type].color ? a.color : t.color })} className={cn('flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-[13px] font-semibold transition-colors', a.type === t.value ? 'border-transparent bg-accent-soft text-accent-ink ring-2 ring-accent' : 'border-line text-ink-2 hover:bg-surface-2')}>
                  <t.icon size={16} className="shrink-0" /> <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>
          </Field>
          <Field label="Saldo inicial" htmlFor="acc-bal" hint="Lo que había en la cuenta en la fecha de creación"><Input id="acc-bal" value={balance} onChange={(e) => setBalance(e.target.value)} inputMode="decimal" placeholder="0,00" trailing={a.currency === 'EUR' ? '€' : a.currency} /></Field>
          <Field label="Fecha de creación" htmlFor="acc-date"><Input id="acc-date" type="date" value={a.openedAt} onChange={(e) => setA({ ...a, openedAt: e.target.value })} /></Field>
          <Field label="Moneda" htmlFor="acc-cur"><Select id="acc-cur" value={a.currency} onChange={(e) => setA({ ...a, currency: e.target.value })} options={CURRENCIES} /></Field>
          <Field label="Descripción" htmlFor="acc-desc" optional><Input id="acc-desc" value={a.description ?? ''} onChange={(e) => setA({ ...a, description: e.target.value })} /></Field>
          <Field label="Titulares" className="sm:col-span-2" hint={ids.length > 1 ? 'Participación de cada titular (por defecto, a partes iguales)' : undefined}>
            <ContactsPicker value={ids} onChange={setHolders} includeMe />
            {ids.length > 1 && (
              <div className="mt-2 space-y-2">
                {ids.map((id) => (
                  <div key={id} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{name(id)}</span>
                    <Input value={shares[id] ?? ''} onChange={(e) => setShares({ ...shares, [id]: e.target.value })} inputMode="decimal" className="h-9 w-24 text-right" trailing="%" aria-label={`Participación de ${name(id)}`} />
                  </div>
                ))}
                <div className="flex items-center justify-between">
                  <Button size="sm" variant="ghost" icon={Equal} onClick={() => setHolders(ids)}>A partes iguales</Button>
                  <span className={cn('text-xs font-semibold', Math.abs(shareSum - 100) < 0.01 ? 'text-success' : 'text-warning')}>Suma: {Math.round(shareSum * 100) / 100} %</span>
                </div>
              </div>
            )}
          </Field>
          <Field label="Color" className="sm:col-span-2"><ColorPicker value={a.color} onChange={(color) => setA({ ...a, color })} swatches={ACCOUNT_COLORS} /></Field>
          <Field label="Icono" optional className="sm:col-span-2"><EmojiPicker value={a.icon} onChange={(icon) => setA({ ...a, icon: icon === a.icon ? '' : icon })} /></Field>
          <Field label="Fotografía" optional className="sm:col-span-2"><PhotoPicker value={a.photoId ? [a.photoId] : []} onChange={(p) => setA({ ...a, photoId: p[0] })} max={1} /></Field>
          <div className="space-y-1 sm:col-span-2">
            <Switch checked={!!a.includeInTotal} onChange={(v) => setA({ ...a, includeInTotal: v ? 1 : 0 })} label="Incluir en el balance general" description="Suma en el saldo total y en los resúmenes" />
            <Switch checked={makeDefault} onChange={setMakeDefault} label="Cuenta por defecto" description="Se propone al registrar movimientos nuevos" />
          </div>
        </div>
        <ErrorNote error={error} />
      </div>
    </Modal>
  );
}

// ——— Transferencia / aportación ———

function TransferForm({ initial, onClose }: { initial: TransferDraft | null; onClose: () => void }) {
  const open = !!initial;
  const contribution = initial?.mode === 'contribution';
  const [from, setFrom] = useState<string | undefined>();
  const [to, setTo] = useState<string | undefined>();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [person, setPerson] = useState(ME);
  const [error, setError] = useState('');
  const toAccount = useLiveQuery(async () => (to ? db.accounts.get(to) : undefined), [to]);

  useEffect(() => {
    if (!initial) return;
    setFrom(initial.fromAccountId);
    setTo(initial.toAccountId);
    setAmount(initial.amount ? centsToInput(initial.amount) : '');
    setDate(initial.date ?? todayISO());
    setTitle(initial.title ?? '');
    setNotes(initial.notes ?? '');
    setPerson(initial.personId ?? ME);
    setError('');
  }, [initial]);

  const save = async () => {
    try {
      const input = { id: initial?.id, fromAccountId: from, toAccountId: to, amount: toCents(amount), date, title, notes, personId: person };
      if (contribution) {
        if (!to) throw new Error('Elige la cuenta que recibe la aportación');
        await saveContribution({ ...input, toAccountId: to });
      } else await saveTransfer({ ...input, kind: 'transfer' });
      toast.success(initial?.id ? 'Cambios guardados' : contribution ? 'Aportación registrada' : 'Transferencia registrada');
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const remove = initial?.id ? () => deleteWithUndo('transfers', [initial.id!], { label: contribution ? 'esta aportación' : 'esta transferencia', onDone: onClose }) : undefined;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial?.id ? (contribution ? 'Editar aportación' : 'Editar transferencia') : contribution ? 'Registrar aportación' : 'Transferir entre cuentas'}
      description={contribution ? 'Dinero que un titular pone en una cuenta. No cuenta como ingreso ni gasto.' : 'Mueve dinero entre tus cuentas. No cuenta como ingreso ni gasto.'}
      size="lg"
      footer={<>{remove && <Button variant="ghost" icon={Trash2} className="mr-auto text-danger" onClick={remove}>Eliminar</Button>}<Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}
    >
      <div className="space-y-4">
        <AmountInput id="tr-amount" value={amount} onChange={setAmount} />
        {contribution ? (
          <>
            <Field label="Cuenta que recibe la aportación"><AccountSelect value={to} onChange={setTo} /></Field>
            <Field label="¿Quién aporta?"><PersonPicker value={person} onChange={setPerson} ids={toAccount && toAccount.holders.length > 1 ? toAccount.holders.map((h) => h.personId) : undefined} /></Field>
            <Field label="¿De dónde sale el dinero?" hint="Si sale de otra cuenta de VITA, su saldo baja en la misma operación"><AccountSelect value={from} onChange={setFrom} allowExternal externalLabel="Aportación externa" exclude={to ? [to] : undefined} /></Field>
          </>
        ) : (
          <>
            <Field label="Cuenta de origen"><AccountSelect value={from} onChange={setFrom} exclude={to ? [to] : undefined} /></Field>
            <div className="flex justify-center text-muted"><ArrowDown size={18} /></div>
            <Field label="Cuenta de destino"><AccountSelect value={to} onChange={setTo} allowExternal={false} exclude={from ? [from] : []} /></Field>
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Concepto" htmlFor="tr-title" optional><Input id="tr-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={contribution ? 'Aportación mensual' : 'Transferencia'} /></Field>
          <Field label="Fecha" htmlFor="tr-date"><Input id="tr-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Notas" htmlFor="tr-notes" optional className="sm:col-span-2"><Textarea id="tr-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        </div>
        <ErrorNote error={error} />
      </div>
    </Modal>
  );
}

// ——— Liquidación de deudas ———

function SettlementForm({ initial, onClose }: { initial: Partial<Settlement> | null; onClose: () => void }) {
  const open = !!initial;
  const { name } = usePeople();
  const [fromId, setFromId] = useState(ME);
  const [toId, setToId] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [fromAcc, setFromAcc] = useState<string | undefined>();
  const [toAcc, setToAcc] = useState<string | undefined>();
  const [error, setError] = useState('');
  const pending = useLiveQuery(async () => {
    if (!fromId || !toId) return 0;
    const [txs, sts, accs] = await Promise.all([db.transactions.filter((t) => !!t.shared).toArray(), db.settlements.toArray(), db.accounts.toArray()]);
    const debts = computeDebts(txs, sts.filter((s) => s.id !== initial?.id), new Map(accs.map((a) => [a.id, a])));
    return debts.find((d) => d.fromId === fromId && d.toId === toId)?.amount ?? 0;
  }, [fromId, toId, initial?.id]);

  useEffect(() => {
    if (!initial) return;
    setFromId(initial.fromId ?? ME);
    setToId(initial.toId ?? '');
    setAmount(initial.amount ? centsToInput(initial.amount) : '');
    setDate(initial.date ?? todayISO());
    setNotes(initial.notes ?? '');
    setFromAcc(initial.fromAccountId);
    setToAcc(initial.toAccountId);
    setError('');
  }, [initial]);

  const save = async () => {
    try {
      await saveSettlement({ id: initial?.id, fromId, toId, amount: toCents(amount), date, notes, fromAccountId: fromAcc, toAccountId: toAcc });
      toast.success(initial?.id ? 'Liquidación actualizada' : 'Liquidación registrada');
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const remove = initial?.id ? () => deleteWithUndo('settlements', [initial.id!], { label: 'esta liquidación', onDone: onClose }) : undefined;

  return (
    <Modal open={open} onClose={onClose} title={initial?.id ? 'Editar liquidación' : 'Registrar liquidación'} description="Pago total o parcial de una deuda entre dos personas." size="lg" footer={<>{remove && <Button variant="ghost" icon={Trash2} className="mr-auto text-danger" onClick={remove}>Eliminar</Button>}<Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
      <div className="space-y-4">
        <Field label="¿Quién paga?"><PersonPicker value={fromId} onChange={setFromId} /></Field>
        <Field label="¿A quién?"><PersonPicker value={toId} onChange={setToId} /></Field>
        <AmountInput id="st-amount" value={amount} onChange={setAmount} />
        {!!fromId && !!toId && fromId !== toId && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
            <span>{pending ? <>Pendiente: <b>{name(fromId)}</b> debe <b className="tabular">{formatMoney(pending)}</b> a <b>{name(toId)}</b></> : `No hay deuda pendiente de ${name(fromId)} con ${name(toId)}`}</span>
            {!!pending && <Button size="sm" variant="soft" onClick={() => setAmount(centsToInput(pending))}>Liquidar todo</Button>}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha" htmlFor="st-date"><Input id="st-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Notas" htmlFor="st-notes" optional><Input id="st-notes" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        </div>
        <Field label="Sale de la cuenta" hint="Opcional: si el dinero sale de una cuenta de VITA, su saldo se actualiza"><AccountSelect value={fromAcc} onChange={setFromAcc} allowExternal externalLabel="Ninguna cuenta" exclude={toAcc ? [toAcc] : undefined} /></Field>
        <Field label="Entra en la cuenta" hint="Opcional: se registra como transferencia vinculada, sin duplicar ingresos ni gastos"><AccountSelect value={toAcc} onChange={setToAcc} allowExternal externalLabel="Ninguna cuenta" exclude={fromAcc ? [fromAcc] : undefined} /></Field>
        <ErrorNote error={error} />
      </div>
    </Modal>
  );
}

// ——— Gasto compartido ———

function SharedExpenseForm({ initial, onClose }: { initial: Partial<Transaction> | null; onClose: () => void }) {
  const open = !!initial;
  const peopleApi = usePeople();
  const { get, me, hasName } = peopleApi;
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState('Alimentación');
  const [accountId, setAccountId] = useState<string | undefined>();
  const [payer, setPayer] = useState<string>(ME);
  const [people, setPeople] = useState<string[]>([ME]);
  const [mode, setMode] = useState<'equal' | 'percent' | 'amount'>('equal');
  const [values, setValues] = useState<Record<string, string>>({});
  const [method, setMethod] = useState('Tarjeta');
  const [notes, setNotes] = useState('');
  const [receipts, setReceipts] = useState<string[]>([]);
  const [myName, setMyName] = useState('');
  const [error, setError] = useState('');
  const account = useLiveQuery(async () => (accountId ? db.accounts.get(accountId) : undefined), [accountId]);
  // Mientras escribes tu nombre, el resultado ya lo usa.
  const name = (id?: string) => (id === ME && !hasName && myName.trim() ? myName.trim() : peopleApi.name(id));

  useEffect(() => {
    if (!initial) return;
    setTitle(initial.title ?? '');
    setAmount(initial.amount ? centsToInput(initial.amount) : '');
    setDate(initial.date ?? todayISO());
    setCategory(initial.category ?? 'Alimentación');
    setAccountId(initial.accountId);
    if (!initial.id && !initial.accountId) getDefaultAccountId().then(setAccountId);
    setPayer(initial.payerId ?? ME);
    setPeople(initial.splits?.map((s) => s.personId) ?? [ME]);
    setMode(initial.splitMode ?? 'equal');
    setMethod(initial.paymentMethod ?? 'Tarjeta');
    setNotes(initial.notes ?? '');
    setReceipts(initial.receiptIds ?? []);
    const total = initial.amount ?? 0;
    setValues(Object.fromEntries((initial.splits ?? []).map((s) => [s.personId, initial.splitMode === 'percent' ? String(total ? Math.round((s.amount / total) * 10000) / 100 : 0) : centsToInput(s.amount)])));
    setError('');
    setMyName('');
  }, [initial]);

  // Con una cuenta de un solo titular, paga ese titular.
  useEffect(() => {
    if (account && account.holders.length === 1) setPayer(account.holders[0].personId);
  }, [account]);

  const total = toCents(amount);
  const splits = useMemo(() => {
    const ppl = people.map((p) => ({ personId: p, value: mode === 'percent' ? num(values[p]) : mode === 'amount' ? toCents(values[p] ?? '0') : undefined }));
    return computeSplits(total, mode, ppl);
  }, [people, mode, values, total]);
  const sum = splits.reduce((a, s) => a + s.amount, 0);
  const pctSum = people.reduce((a, p) => a + num(values[p]), 0);
  const multiHolder = !!account && account.holders.length > 1;

  // Resultado del reparto: quién paga, cuánto le corresponde a cada uno y quién debe a quién.
  const preview = useMemo(() => {
    if (!total || people.length < 1) return null;
    const draft = { id: 'draft', type: 'expense', shared: true, amount: total, accountId, payerId: payer, splits } as Transaction;
    const accs = new Map(account ? [[account.id, account]] : []);
    return { paid: [...expensePayers(draft, accs)], debts: computeDebts([draft], [], accs).filter((d) => d.amount > 0) };
  }, [total, people.length, accountId, payer, splits, account]);

  const save = async () => {
    if (total <= 0) return setError('Introduce el importe total');
    if (!title.trim()) return setError('Indica un concepto');
    if (people.length < 2) return setError('Selecciona al menos dos participantes');
    if (mode === 'percent' && Math.abs(pctSum - 100) > 0.01) return setError(`Los porcentajes suman ${pctSum} %, deben sumar 100 %`);
    if (mode === 'amount' && sum !== total) return setError(`Las cantidades suman ${formatMoney(sum)}, deben sumar ${formatMoney(total)}`);
    if (!hasName && myName.trim()) await saveProfile({ name: myName.trim() });
    await saveRecord('transactions', {
      ...(initial ?? {}), type: 'expense', title: title.trim(), amount: total, date, category, accountId, personId: payer, payerId: payer,
      shared: true, splitMode: mode, splits, contactIds: people.filter((p) => p !== ME), paymentMethod: method, notes: notes || undefined, receiptIds: receipts,
    });
    toast.success(initial?.id ? 'Gasto compartido actualizado' : 'Gasto compartido registrado');
    onClose();
  };
  const remove = initial?.id ? () => deleteWithUndo('transactions', [initial.id!], { onDone: onClose }) : undefined;

  return (
    <Modal open={open} onClose={onClose} title={initial?.id ? 'Editar gasto compartido' : 'Gasto compartido'} size="lg" footer={<>{remove && <Button variant="ghost" icon={Trash2} className="mr-auto text-danger" onClick={remove}>Eliminar</Button>}<Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={save}>Guardar</Button></>}>
      <div className="space-y-4">
        <AmountInput id="sh-amount" label="Importe total" value={amount} onChange={setAmount} currency={account?.currency} />
        {!hasName && (
          <Field label="¿Cómo te llamas?" htmlFor="sh-myname" hint="Aparecerás con este nombre en lugar de «Tú». Puedes cambiarlo en Ajustes → Perfil.">
            <Input id="sh-myname" value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="Tu nombre" />
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Concepto" htmlFor="sh-title"><Input id="sh-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Cena" /></Field>
          <Field label="Fecha" htmlFor="sh-date"><Input id="sh-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Categoría"><CategorySelect scope="expense" base={EXPENSE_CATEGORIES} value={category} onChange={setCategory} /></Field>
          <Field label="Método de pago" htmlFor="sh-method"><Select id="sh-method" value={method} onChange={(e) => setMethod(e.target.value)} options={PAYMENT_METHODS.map((m) => ({ value: m, label: m }))} /></Field>
        </div>
        <Field label="Cuenta desde la que se ha pagado" hint="El gasto se descuenta una sola vez de esta cuenta. «Fuera de VITA» si pagó otra persona con su dinero.">
          <AccountSelect value={accountId} onChange={setAccountId} allowExternal externalLabel="Fuera de VITA" />
        </Field>
        {multiHolder ? (
          <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-ink-2">Pagado desde una cuenta compartida: cada titular aporta según su participación ({account!.holders.map((h) => `${name(h.personId)} ${h.share} %`).join(' · ')}).</p>
        ) : (
          <Field label="¿Quién ha pagado?">
            <PersonPicker
              value={payer}
              onChange={(p) => {
                setPayer(p);
                // Una cuenta de un solo titular solo puede pagarla su titular.
                if (account && account.holders.length === 1 && account.holders[0].personId !== p) setAccountId(undefined);
              }}
            />
          </Field>
        )}
        <Field label="Participantes"><ContactsPicker value={people} onChange={setPeople} includeMe /></Field>
        <Field label="Método de reparto">
          <Segmented value={mode} onChange={setMode} options={[{ value: 'equal', label: 'A partes iguales' }, { value: 'percent', label: 'Porcentajes' }, { value: 'amount', label: 'Cantidades' }]} />
        </Field>
        <div className="space-y-2">
          {people.map((p, i) => {
            const person = get(p) ?? me;
            return (
              <div key={p} className="flex min-w-0 items-center gap-2 rounded-xl bg-surface-2 px-2 py-2 sm:gap-3 sm:px-3">
                <span className="min-w-0 flex-1"><PersonChip person={person} /></span>
                {mode !== 'equal' && (
                  <Input value={values[p] ?? ''} onChange={(e) => setValues({ ...values, [p]: e.target.value })} inputMode="decimal" className="h-9 w-24 text-right" trailing={mode === 'percent' ? '%' : '€'} aria-label={`Parte de ${person.name}`} />
                )}
                <span className="w-20 shrink-0 text-right text-sm font-bold tabular">{formatMoney(splits[i]?.amount ?? 0)}</span>
              </div>
            );
          })}
          {mode !== 'equal' && (
            <p className={cn('text-right text-xs font-semibold', (mode === 'percent' ? Math.abs(pctSum - 100) < 0.01 : sum === total) ? 'text-success' : 'text-warning')}>
              {mode === 'percent' ? `Suma: ${pctSum} %` : `Suma: ${formatMoney(sum)} de ${formatMoney(total)}`}
            </p>
          )}
        </div>
        {preview && people.length >= 2 && (
          <motion.div layout className="rounded-2xl border border-line p-3 text-sm">
            <p className="mb-1.5 text-xs font-bold tracking-wide text-muted uppercase">Resultado</p>
            <ul className="space-y-1">
              {preview.paid.map(([id, v]) => <li key={`p-${id}`}><b>{name(id)}</b> ha pagado <b className="tabular">{formatMoney(v)}</b></li>)}
              {splits.map((s) => <li key={`s-${s.personId}`}>A <b>{name(s.personId)}</b> le corresponden <b className="tabular">{formatMoney(s.amount)}</b></li>)}
              {preview.debts.length === 0 ? <li className="font-semibold text-success">Nadie debe nada</li> : preview.debts.map((d) => <li key={`d-${d.fromId}-${d.toId}`} className="font-semibold text-accent-ink"><b>{name(d.fromId)}</b> debe <b className="tabular">{formatMoney(d.amount)}</b> a <b>{name(d.toId)}</b></li>)}
            </ul>
          </motion.div>
        )}
        <Field label="Notas" htmlFor="sh-notes" optional><Textarea id="sh-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <Field label="Justificante" optional><PhotoPicker value={receipts} onChange={setReceipts} max={4} /></Field>
        <ErrorNote error={error} />
      </div>
    </Modal>
  );
}
