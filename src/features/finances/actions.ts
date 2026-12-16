import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, HandCoins, Landmark, SlidersHorizontal, Users } from 'lucide-react';
import { openForm } from '@/components/shared/formStore';
import type { MenuEntry } from '@/components/ui/Menu';
import { adjustmentDef, expenseDef, incomeDef, withdrawalDef } from './def';
import { openContributionForm, openSharedExpense, openTransferForm } from './dialogs';

/** Acciones para crear movimientos, con la cuenta ya elegida si se indica. */
export function newMovementItems(accountId?: string): MenuEntry[] {
  const pre = accountId ? { accountId } : undefined;
  return [
    { label: 'Ingreso', icon: ArrowDownLeft, onSelect: () => openForm(incomeDef, pre) },
    { label: 'Gasto', icon: ArrowUpRight, onSelect: () => openForm(expenseDef, pre) },
    { label: 'Transferencia', icon: ArrowLeftRight, onSelect: () => openTransferForm(accountId ? { fromAccountId: accountId } : {}) },
    { label: 'Aportación', icon: HandCoins, onSelect: () => openContributionForm(accountId ? { toAccountId: accountId } : {}) },
    { label: 'Retirada', icon: Landmark, onSelect: () => openForm(withdrawalDef, pre) },
    { label: 'Ajuste de saldo', icon: SlidersHorizontal, onSelect: () => openForm(adjustmentDef, pre) },
    'divider' as const,
    { label: 'Gasto compartido', icon: Users, onSelect: () => openSharedExpense(pre ?? {}) },
  ];
}

