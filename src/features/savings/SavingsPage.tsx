import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { PiggyBank, Plus } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { ProgressBar } from '@/components/ui/Progress';
import { Stat } from '@/components/ui/Card';
import { EntityList, RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { savingsDef, movementDef } from './def';
import { savedAmount } from './service';
import { SAVINGS_STATUS, optionColor, optionLabel } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { formatMoney } from '@/utils/money';
import { formatDate } from '@/utils/dates';
import type { Savings } from '@/types/entities';

export default function SavingsPage() {
  const meta = MODULE_BY_KEY.savings;
  const nav = useNavigate();
  const savings = useLiveQuery(() => db.savings.toArray(), []);
  const movs = useLiveQuery(() => db.savingsMovements.toArray(), []) ?? [];
  const totalSaved = (savings ?? []).reduce((a, s) => a + savedAmount(movs, s.id), 0);
  const totalTarget = (savings ?? []).filter((s) => s.status !== 'completed').reduce((a, s) => a + s.target, 0);
  return (
    <Page wide>
      <PageHeader title="Huchas virtuales" subtitle="Registros de ahorro para tus metas (no mueven dinero real)" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(savingsDef, undefined, (id) => nav(`/huchas/${id}`))}>Nueva hucha</Button>} />
      {(savings?.length ?? 0) > 0 && (
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Ahorro acumulado" value={formatMoney(totalSaved)} color={meta.color} icon={PiggyBank} />
          <Stat label="Objetivo de huchas activas" value={formatMoney(totalTarget)} />
          <Stat label="Huchas activas" value={(savings ?? []).filter((s) => s.status === 'active').length} />
        </div>
      )}
      <EntityList<Savings>
        def={savingsDef}
        items={savings}
        viewKey="savings"
        defaultView="grid"
        gridClassName="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        onOpen={(s) => nav(`/huchas/${s.id}`)}
        search={(s) => [s.name, s.description]}
        filters={[{ key: 'status', label: 'Estado', options: SAVINGS_STATUS, get: (s) => s.status }]}
        sorts={[
          { key: 'progress', label: 'Progreso', fn: (a, b) => savedAmount(movs, b.id) / (b.target || 1) - savedAmount(movs, a.id) / (a.target || 1) },
          { key: 'date', label: 'Fecha objetivo', fn: (a, b) => (a.targetDate ?? '9999').localeCompare(b.targetDate ?? '9999') },
          { key: 'name', label: 'Nombre', fn: (a, b) => a.name.localeCompare(b.name) },
        ]}
        extraActions={(s) => [{ label: 'Registrar aportación', icon: Plus, onSelect: () => openForm(movementDef, { savingsId: s.id }) }]}
        renderCard={(s) => {
          const saved = savedAmount(movs, s.id);
          const pct = (saved / (s.target || 1)) * 100;
          return (
            <div className="p-4">
              <div className="flex items-center gap-3 pr-8">
                <span className="flex size-12 items-center justify-center rounded-2xl text-2xl" style={{ background: `color-mix(in oklab, ${s.color ?? meta.color} 20%, transparent)` }}>{s.icon ?? '🐷'}</span>
                <div className="min-w-0">
                  <h3 className="truncate font-bold">{s.name}</h3>
                  <Badge color={optionColor(SAVINGS_STATUS, s.status)}>{optionLabel(SAVINGS_STATUS, s.status)}</Badge>
                </div>
              </div>
              <p className="mt-4 text-2xl font-bold tabular">{formatMoney(saved)}</p>
              <p className="text-xs text-muted">de {formatMoney(s.target)}{s.targetDate ? ` · para el ${formatDate(s.targetDate)}` : ''}</p>
              <ProgressBar value={pct} color={s.color ?? meta.color} className="mt-3" />
              <p className="mt-1.5 text-right text-xs font-semibold text-muted">{Math.round(pct)}% · faltan {formatMoney(Math.max(0, s.target - saved))}</p>
            </div>
          );
        }}
        renderRow={(s) => {
          const saved = savedAmount(movs, s.id);
          return <RowContent leading={<span className="text-2xl">{s.icon ?? '🐷'}</span>} title={s.name} subtitle={`${formatMoney(saved)} de ${formatMoney(s.target)}`} meta={<ProgressBar value={(saved / (s.target || 1)) * 100} color={s.color ?? meta.color} height={5} className="max-w-xs" />} />;
        }}
        empty={{ icon: PiggyBank, title: 'Crea tu primera hucha', description: 'Registra aportaciones y retiradas para ver cuánto te falta para tu meta.', color: meta.color }}
      />
    </Page>
  );
}
