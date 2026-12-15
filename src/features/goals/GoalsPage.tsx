import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { Plus, Target, CircleCheck } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { ProgressBar, ProgressRing } from '@/components/ui/Progress';
import { BlobImage } from '@/components/ui/Media';
import { EntityList, RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { setField } from '@/components/shared/actions';
import { goalDef } from './def';
import { goalProgress } from './service';
import { GOAL_STATUS, PRIORITY_RANK, optionColor, optionLabel } from '@/constants/options';
import { MODULE_BY_KEY } from '@/constants/modules';
import { countdownLabel, daysUntil, formatDate } from '@/utils/dates';
import type { Goal } from '@/types/entities';

export default function GoalsPage() {
  const meta = MODULE_BY_KEY.goals;
  const nav = useNavigate();
  const goals = useLiveQuery(() => db.goals.toArray(), []);
  const milestones = useLiveQuery(() => db.goalMilestones.toArray(), []) ?? [];
  const categories = [...new Set((goals ?? []).map((g) => g.category).filter(Boolean))] as string[];
  return (
    <Page wide>
      <PageHeader title="Objetivos" subtitle="Metas personales con hitos y progreso" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(goalDef, undefined, (id) => nav(`/objetivos/${id}`))}>Nuevo objetivo</Button>} />
      <EntityList<Goal>
        def={goalDef}
        items={goals}
        viewKey="goals"
        defaultView="grid"
        gridClassName="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        onOpen={(g) => nav(`/objetivos/${g.id}`)}
        search={(g) => [g.title, g.description, g.category, g.notes]}
        filters={[
          { key: 'status', label: 'Estado', options: GOAL_STATUS, get: (g) => g.status },
          { key: 'category', label: 'Categoría', options: categories.map((c) => ({ value: c, label: c })), get: (g) => g.category },
        ]}
        sorts={[
          { key: 'deadline', label: 'Fecha objetivo', fn: (a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999') },
          { key: 'progress', label: 'Progreso', fn: (a, b) => goalProgress(b, milestones) - goalProgress(a, milestones) },
          { key: 'priority', label: 'Prioridad', fn: (a, b) => PRIORITY_RANK[b.priority ?? 'medium'] - PRIORITY_RANK[a.priority ?? 'medium'] },
        ]}
        extraActions={(g) => (g.status !== 'completed' ? [{ label: 'Marcar como completado', icon: CircleCheck, onSelect: () => setField('goals', g.id, { status: 'completed', completedAt: new Date().toISOString() }) }] : [])}
        renderCard={(g) => {
          const pct = goalProgress(g, milestones);
          return (
            <div>
              {g.photoIds?.[0] && <BlobImage id={g.photoIds[0]} className="h-32 w-full" />}
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <ProgressRing value={pct} size={54} color={g.status === 'completed' ? 'var(--success)' : meta.color} />
                  <div className="min-w-0 flex-1 pr-8">
                    <h3 className="truncate font-bold">{g.title}</h3>
                    <p className="truncate text-xs text-muted">{g.category ?? 'Sin categoría'}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge color={optionColor(GOAL_STATUS, g.status)}>{optionLabel(GOAL_STATUS, g.status)}</Badge>
                      {g.deadline && g.status === 'active' && <Badge color={(daysUntil(g.deadline) ?? 99) < 14 ? 'var(--warning)' : 'var(--sky)'}>{countdownLabel(daysUntil(g.deadline))}</Badge>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        }}
        renderRow={(g) => {
          const pct = goalProgress(g, milestones);
          return (
            <RowContent
              leading={<ProgressRing value={pct} size={44} stroke={5} color={meta.color} />}
              title={g.title}
              subtitle={`${g.category ?? 'Sin categoría'}${g.deadline ? ` · hasta ${formatDate(g.deadline)}` : ''}`}
              meta={<ProgressBar value={pct} color={meta.color} height={5} className="max-w-xs" />}
            />
          );
        }}
        empty={{ icon: Target, title: 'Define tu primer objetivo', description: 'Ahorrar, aprender un idioma, un proyecto… con hitos, subobjetivos y huchas relacionadas.', color: meta.color }}
      />
    </Page>
  );
}
