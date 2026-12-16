import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { FolderKanban, Plus } from 'lucide-react';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Field';
import { ProgressBar } from '@/components/ui/Progress';
import { EntityList, RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { BlobImage } from '@/components/ui/Media';
import { PROJECT_STATUS, projectDef } from './def';
import { projectProgress } from '@/services/life/projects';
import { MODULE_BY_KEY } from '@/constants/modules';
import { PRIORITIES, PRIORITY_RANK, optionColor, optionLabel } from '@/constants/options';
import { countdownLabel, daysUntil } from '@/utils/dates';
import type { Project } from '@/types/v2';

export default function ProjectsPage() {
  const meta = MODULE_BY_KEY.projects;
  const nav = useNavigate();
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const tasks = useLiveQuery(() => db.tasks.where('projectId').above('').toArray(), []) ?? [];
  const phases = useLiveQuery(() => db.projectPhases.toArray(), []) ?? [];
  const prog = (p: Project) => projectProgress(p, tasks.filter((t) => t.projectId === p.id), phases.filter((x) => x.projectId === p.id));
  return (
    <Page wide>
      <PageHeader title="Proyectos" subtitle="Ideas grandes, divididas en pasos" icon={meta.icon} color={meta.color} actions={<Button variant="primary" icon={Plus} onClick={() => openForm(projectDef)}>Nuevo proyecto</Button>} />
      <EntityList<Project>
        def={projectDef}
        items={projects}
        viewKey="projects"
        defaultView="grid"
        onOpen={(p) => nav(`/proyectos/${p.id}`)}
        search={(p) => [p.name, p.description, p.category, p.notes]}
        filters={[{ key: 'status', label: 'Estado', options: PROJECT_STATUS, get: (p) => p.status }, { key: 'priority', label: 'Prioridad', options: PRIORITIES, get: (p) => p.priority }]}
        sorts={[
          { key: 'deadline', label: 'Fecha límite', fn: (a, b) => (a.deadline ?? '9').localeCompare(b.deadline ?? '9') },
          { key: 'priority', label: 'Prioridad', fn: (a, b) => PRIORITY_RANK[(b.priority ?? 'medium') as keyof typeof PRIORITY_RANK] - PRIORITY_RANK[(a.priority ?? 'medium') as keyof typeof PRIORITY_RANK] },
          { key: 'progress', label: 'Progreso', fn: (a, b) => prog(b) - prog(a) },
          { key: 'recent', label: 'Recientes', fn: (a, b) => b.updatedAt.localeCompare(a.updatedAt) },
        ]}
        renderCard={(p) => (
          <div>
            <div className="relative h-24" style={{ background: `linear-gradient(135deg, ${p.color}, color-mix(in oklab, ${p.color} 55%, #000))` }}>
              {p.photoIds?.[0] && <BlobImage id={p.photoIds[0]} className="absolute inset-0 size-full opacity-70" />}
              <span className="absolute bottom-2 left-3 text-3xl drop-shadow">{p.icon}</span>
              <Badge variant="solid" color={optionColor(PROJECT_STATUS, p.status)} className="absolute top-2 right-2">{optionLabel(PROJECT_STATUS, p.status)}</Badge>
            </div>
            <div className="space-y-2 p-3">
              <h3 className="truncate font-bold">{p.name}</h3>
              <ProgressBar value={prog(p)} color={p.color} height={6} />
              <p className="flex justify-between text-xs text-muted"><span>{prog(p)}%</span><span>{p.deadline ? countdownLabel(daysUntil(p.deadline)) : p.category}</span></p>
            </div>
          </div>
        )}
        renderRow={(p) => (
          <RowContent leading={<span className="flex size-11 shrink-0 items-center justify-center rounded-2xl text-xl" style={{ background: `color-mix(in oklab, ${p.color} 18%, transparent)` }}>{p.icon}</span>} title={p.name} subtitle={`${p.category ?? ''}${p.deadline ? ` · ${countdownLabel(daysUntil(p.deadline))}` : ''}`} meta={<><Badge color={optionColor(PROJECT_STATUS, p.status)}>{optionLabel(PROJECT_STATUS, p.status)}</Badge><div className="w-24"><ProgressBar value={prog(p)} color={p.color} height={5} /></div></>} trailing={<span className="text-sm font-bold tabular">{prog(p)}%</span>} />
        )}
        empty={{ icon: FolderKanban, title: 'Sin proyectos', description: 'Organiza una reforma, un viaje largo, unos estudios o cualquier meta con fases, hitos, tareas y presupuesto.', color: meta.color }}
      />
    </Page>
  );
}
