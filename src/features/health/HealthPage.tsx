import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, format } from 'date-fns';
import { motion } from 'motion/react';
import { Activity, Droplets, HeartPulse, Moon, Plus, Scale, Smile, UtensilsCrossed, Dumbbell, Settings2 } from 'lucide-react';
import { Link } from 'react-router';
import { db } from '@/database/db';
import { Page, PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/Button';
import { Badge, Segmented } from '@/components/ui/Field';
import { Stat } from '@/components/ui/Card';
import { ProgressBar, ProgressRing } from '@/components/ui/Progress';
import { BarsChart, ChartCard, TrendChart } from '@/components/ui/Charts';
import { prompt } from '@/components/ui/Prompt';
import { EntityList, IconTile, RowContent } from '@/components/shared/EntityList';
import { openForm } from '@/components/shared/formStore';
import { activityDef, foodDef, moodDef, nutritionDef, sleepDef, waterDef, weightDef } from './def';
import { MEALS, MOOD_EMOJI, addWater, dayTotals, formatMinutes } from '@/services/life/health';
import { setV2, useV2 } from '@/services/system/settings2';
import { MODULE_BY_KEY } from '@/constants/modules';
import { optionLabel } from '@/constants/options';
import { formatDate, todayISO } from '@/utils/dates';
import type { Food, HealthKind, HealthLog } from '@/types/v2';
import type { EntityDef } from '@/components/shared/types';

type Tab = 'summary' | 'weight' | 'water' | 'sleep' | 'nutrition' | 'activity' | 'mood';
const TABS: { value: Tab; label: string }[] = [
  { value: 'summary', label: 'Resumen' }, { value: 'weight', label: 'Peso y medidas' }, { value: 'water', label: 'Hidratación' }, { value: 'sleep', label: 'Sueño' },
  { value: 'nutrition', label: 'Alimentación' }, { value: 'activity', label: 'Actividad' }, { value: 'mood', label: 'Ánimo' },
];
const DEF: Record<Exclude<Tab, 'summary'>, EntityDef> = { weight: weightDef, water: waterDef, sleep: sleepDef, nutrition: nutritionDef, activity: activityDef, mood: moodDef };
const last = (n: number) => Array.from({ length: n }, (_, i) => format(addDays(new Date(), i - n + 1), 'yyyy-MM-dd'));

export default function HealthPage() {
  const meta = MODULE_BY_KEY.health;
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'summary') as Tab;
  const setTab = (t: Tab) => setParams(t === 'summary' ? {} : { tab: t }, { replace: true });
  const logs = useLiveQuery(() => db.healthLogs.toArray(), []);
  const v2 = useV2();
  const all = logs ?? [];

  return (
    <Page wide>
      <PageHeader title="Salud y bienestar" subtitle="Registros manuales, sin conexiones externas" icon={meta.icon} color={meta.color}
        actions={<>
          <Button variant="ghost" icon={Settings2} onClick={async () => {
            const v = await prompt({ title: 'Objetivos de salud', fields: [
              { name: 'weightGoal', label: 'Peso objetivo (kg)', type: 'number' }, { name: 'heightCm', label: 'Altura (cm, para el IMC)', type: 'number' }, { name: 'waterGoalMl', label: 'Agua diaria (ml)', type: 'number', required: true },
              { name: 'stepsGoal', label: 'Pasos diarios', type: 'number', required: true }, { name: 'sleepGoalMin', label: 'Sueño (minutos)', type: 'number', required: true },
              { name: 'kcalGoal', label: 'Calorías diarias', type: 'number' }, { name: 'proteinGoal', label: 'Proteínas (g)', type: 'number' },
            ], initial: { ...v2 } });
            if (v) await setV2(v as never);
          }} aria-label="Objetivos" />
          {tab !== 'summary' && <Button variant="primary" icon={Plus} onClick={() => openForm(DEF[tab])}>Registrar</Button>}
        </>} />
      <Segmented<Tab> className="mb-4" value={tab} onChange={setTab} layoutId="health-tabs" options={TABS} />
      <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        {tab === 'summary' && <Summary logs={all} onTab={setTab} />}
        {tab === 'weight' && <WeightTab logs={all.filter((l) => l.kind === 'weight')} />}
        {tab === 'water' && <WaterTab logs={all.filter((l) => l.kind === 'water')} />}
        {tab === 'sleep' && <SleepTab logs={all.filter((l) => l.kind === 'sleep')} />}
        {tab === 'nutrition' && <NutritionTab logs={all.filter((l) => l.kind === 'nutrition')} />}
        {tab === 'activity' && <ActivityTab logs={all.filter((l) => l.kind === 'activity')} />}
        {tab === 'mood' && <MoodTab logs={all.filter((l) => l.kind === 'mood')} />}
      </motion.div>
    </Page>
  );
}

function Summary({ logs, onTab }: { logs: HealthLog[]; onTab: (t: Tab) => void }) {
  const v2 = useV2();
  const today = todayISO();
  const t = dayTotals(logs, today);
  const weights = logs.filter((l) => l.kind === 'weight' && l.weight).sort((a, b) => a.date.localeCompare(b.date));
  const w = weights.at(-1);
  const sessions = useLiveQuery(() => db.workoutSessions.where('date').between(last(7)[0], today, true, true).filter((s) => s.status === 'finished').count(), []) ?? 0;
  const week = last(7).map((d) => ({ label: formatDate(d).slice(0, 6), ...dayTotals(logs, d) }));
  const month = last(30).map((d) => ({ label: d.slice(8), peso: logs.filter((l) => l.kind === 'weight' && l.date === d && l.weight).at(-1)?.weight }));
  const card = (tab: Tab, icon: typeof Scale, color: string, label: string, value: string, hint: string, pct?: number) => (
    <button type="button" onClick={() => onTab(tab)} className="card flex items-center gap-3 p-4 text-left transition-shadow hover:shadow-soft">
      {pct !== undefined ? <ProgressRing value={pct} size={48} stroke={5} color={color}><IconSmall icon={icon} color={color} /></ProgressRing> : <IconTile icon={icon} color={color} size={48} />}
      <span className="min-w-0"><span className="block text-xs font-semibold text-muted">{label}</span><span className="block truncate text-lg font-bold tabular">{value}</span><span className="block truncate text-[11px] text-muted">{hint}</span></span>
    </button>
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {v2.waterQuick.map((ml) => <Button key={ml} size="sm" variant="soft" icon={Droplets} onClick={() => addWater(ml)}>+{ml} ml</Button>)}
        <Button size="sm" variant="soft" icon={Scale} onClick={() => openForm(weightDef)}>Peso</Button>
        <Button size="sm" variant="soft" icon={Moon} onClick={() => openForm(sleepDef)}>Sueño</Button>
        <Button size="sm" variant="soft" icon={Smile} onClick={() => openForm(moodDef)}>Ánimo</Button>
        <Button size="sm" variant="soft" icon={UtensilsCrossed} onClick={() => openForm(nutritionDef)}>Comida</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {card('weight', Scale, '#8298C5', 'Peso actual', w?.weight ? `${w.weight} kg` : '—', v2.weightGoal ? `Objetivo ${v2.weightGoal} kg${w?.weight ? ` · faltan ${Math.abs(Math.round((w.weight - v2.weightGoal) * 10) / 10)} kg` : ''}` : 'Define un objetivo con ⚙')}
        {card('water', Droplets, '#5F95B5', 'Hidratación hoy', `${t.water} ml`, `Objetivo ${v2.waterGoalMl} ml`, Math.min(100, (t.water / v2.waterGoalMl) * 100))}
        {card('sleep', Moon, '#9A86C5', 'Sueño (última noche)', formatMinutes(t.sleep), `Objetivo ${formatMinutes(v2.sleepGoalMin)}`, t.sleep ? Math.min(100, (t.sleep / v2.sleepGoalMin) * 100) : 0)}
        {card('activity', Activity, '#36A269', 'Actividad hoy', `${t.steps.toLocaleString('es-ES')} pasos`, `${t.activityMin} min · objetivo ${v2.stepsGoal.toLocaleString('es-ES')} pasos`, Math.min(100, (t.steps / v2.stepsGoal) * 100))}
        {card('nutrition', UtensilsCrossed, '#C9A15A', 'Alimentación hoy', `${t.kcalIn} kcal`, v2.kcalGoal ? `Objetivo ${v2.kcalGoal} kcal · ${t.protein} g prot.` : `${t.protein} g de proteína`, v2.kcalGoal ? Math.min(100, (t.kcalIn / v2.kcalGoal) * 100) : undefined)}
        {card('mood', Smile, '#D07A8C', 'Estado de ánimo', t.mood ? `${MOOD_EMOJI[t.mood]} ${t.mood}/5` : 'Sin registrar', 'Hoy')}
      </div>
      <Link to="/entrenamiento" className="card flex items-center gap-3 p-4 hover:shadow-soft"><IconTile icon={Dumbbell} color="#D0834F" size={40} /><span className="flex-1 font-semibold">Entrenamientos esta semana</span><span className="text-lg font-bold tabular">{sessions}</span></Link>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Agua y pasos · 7 días"><BarsChart data={week.map((d) => ({ label: d.label, agua: d.water, pasos: d.steps }))} bars={[{ key: 'agua', name: 'Agua (ml)', color: '#5F95B5' }, { key: 'pasos', name: 'Pasos', color: '#36A269' }]} height={220} /></ChartCard>
        <ChartCard title="Peso · 30 días" empty={!month.some((m) => m.peso)}><TrendChart data={month.filter((m) => m.peso)} lines={[{ key: 'peso', name: 'kg', color: '#8298C5' }]} /></ChartCard>
      </div>
      <p className="text-xs text-muted">VITA muestra tendencias de tus propios registros. No realiza diagnósticos médicos.</p>
    </div>
  );
}

function IconSmall({ icon: Icon, color }: { icon: typeof Scale; color: string }) {
  return <Icon size={18} style={{ color }} />;
}

function KindList({ kind, logs, render, title }: { kind: Exclude<HealthKind, never>; logs: HealthLog[]; render: (l: HealthLog) => React.ReactNode; title?: string }) {
  const def = DEF[kind as Exclude<Tab, 'summary'>];
  return (
    <section>
      {title && <h3 className="mb-2 px-1 text-xs font-bold tracking-wider text-muted uppercase">{title}</h3>}
      <EntityList<HealthLog>
        def={def}
        items={[...logs].sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? ''))}
        search={(l) => [l.notes, l.foodName, l.activityType]}
        renderRow={render}
        empty={{ icon: HeartPulse, title: 'Sin registros', description: 'Pulsa «Registrar» para añadir el primero.' }}
      />
    </section>
  );
}

const bmiLabel = (b: number) => (b < 18.5 ? 'Bajo peso' : b < 25 ? 'Normal' : b < 30 ? 'Sobrepeso' : 'Obesidad');

function WeightTab({ logs }: { logs: HealthLog[] }) {
  const v2 = useV2();
  const sorted = [...logs].filter((l) => l.weight).sort((a, b) => a.date.localeCompare(b.date));
  const cur = sorted.at(-1);
  const prev = sorted.at(-2);
  const first = sorted[0];
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const ra = logs.find((l) => l.id === a);
  const rb = logs.find((l) => l.id === b);
  const fields = [['weight', 'Peso', 'kg'], ['waist', 'Cintura', 'cm'], ['chest', 'Pecho', 'cm'], ['hips', 'Cadera', 'cm'], ['arms', 'Brazos', 'cm'], ['legs', 'Piernas', 'cm'], ['bodyFat', 'Grasa', '%']] as const;
  // Índice de masa corporal: kg / m² (solo orientativo).
  const bmi = v2.heightCm && cur?.weight ? Math.round((cur.weight / (v2.heightCm / 100) ** 2) * 10) / 10 : undefined;
  const progress = v2.weightGoal && first?.weight && cur?.weight && first.weight !== v2.weightGoal ? Math.max(0, Math.min(100, ((first.weight - cur.weight) / (first.weight - v2.weightGoal)) * 100)) : undefined;
  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Peso actual" value={cur?.weight ? `${cur.weight} kg` : '—'} hint={cur ? formatDate(cur.date) : undefined} />
        <Stat label="Respecto al anterior" value={cur?.weight && prev?.weight ? `${cur.weight - prev.weight > 0 ? '+' : ''}${Math.round((cur.weight - prev.weight) * 10) / 10} kg` : '—'} />
        <Stat label="Objetivo" value={v2.weightGoal ? `${v2.weightGoal} kg` : '—'} hint={progress !== undefined ? `${Math.round(progress)} % del camino` : undefined} />
        <Stat label="IMC" value={bmi ? bmi.toLocaleString('es-ES', { maximumFractionDigits: 1 }) : '—'} hint={bmi ? bmiLabel(bmi) : 'Indica tu altura en Objetivos'} />
      </section>
      {progress !== undefined && <ProgressBar value={progress} color="#8298C5" />}
      <ChartCard title="Evolución del peso" empty={sorted.length < 2}><TrendChart data={sorted.map((l) => ({ label: formatDate(l.date), peso: l.weight }))} lines={[{ key: 'peso', name: 'kg', color: '#8298C5' }]} /></ChartCard>
      {logs.length > 1 && (
        <section className="card p-4">
          <h3 className="mb-2 font-bold">Comparar fechas</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {[{ v: a, s: setA }, { v: b, s: setB }].map((x, i) => (
              <select key={i} value={x.v} onChange={(e) => x.s(e.target.value)} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm">
                <option value="">Elige un registro</option>
                {[...logs].sort((p, q) => q.date.localeCompare(p.date)).map((l) => <option key={l.id} value={l.id}>{formatDate(l.date)}{l.weight ? ` · ${l.weight} kg` : ''}</option>)}
              </select>
            ))}
          </div>
          {ra && rb && (
            <table className="mt-3 w-full text-sm tabular">
              <tbody>{fields.filter(([k]) => ra[k] || rb[k]).map(([k, label, unit]) => <tr key={k} className="border-b border-line last:border-0"><td className="py-1.5">{label}</td><td className="text-right">{ra[k] ?? '—'}</td><td className="text-right">{rb[k] ?? '—'}</td><td className="text-right font-semibold">{ra[k] && rb[k] ? `${Math.round(((rb[k] as number) - (ra[k] as number)) * 10) / 10} ${unit}` : ''}</td></tr>)}</tbody>
            </table>
          )}
        </section>
      )}
      <KindList kind="weight" logs={logs} render={(l) => <RowContent leading={<IconTile icon={Scale} color="#8298C5" size={38} />} title={l.weight ? `${l.weight} kg` : 'Medidas'} subtitle={[formatDate(l.date), l.waist && `cintura ${l.waist} cm`, l.bodyFat && `${l.bodyFat} % grasa`].filter(Boolean).join(' · ')} meta={l.photoIds?.length ? <Badge>{l.photoIds.length} fotos</Badge> : null} />} />
    </div>
  );
}

function WaterTab({ logs }: { logs: HealthLog[] }) {
  const v2 = useV2();
  const days = last(14).map((d) => ({ label: d.slice(8), date: d, ml: logs.filter((l) => l.date === d).reduce((a, l) => a + (l.ml ?? 0), 0) }));
  const today = days.at(-1)!.ml;
  const week = days.slice(-7);
  const avg = Math.round(week.reduce((a, d) => a + d.ml, 0) / 7);
  const met = week.filter((d) => d.ml >= v2.waterGoalMl).length;
  return (
    <div className="space-y-4">
      <section className="card flex flex-wrap items-center gap-4 p-4">
        <ProgressRing value={Math.min(100, (today / v2.waterGoalMl) * 100)} size={72} stroke={7} color="#5F95B5"><span className="text-xs font-bold tabular">{Math.round((today / v2.waterGoalMl) * 100)}%</span></ProgressRing>
        <div className="flex-1"><p className="text-2xl font-bold tabular">{today} ml</p><p className="text-sm text-muted">de {v2.waterGoalMl} ml hoy</p></div>
        <div className="flex flex-wrap gap-2">{v2.waterQuick.map((ml) => <Button key={ml} size="sm" variant="soft" onClick={() => addWater(ml)}>+{ml}</Button>)}
          <Button size="sm" variant="ghost" onClick={async () => { const v = await prompt({ title: 'Cantidades rápidas', fields: [{ name: 'q', label: 'Separadas por comas (ml)', type: 'text', required: true }], initial: { q: v2.waterQuick.join(', ') } }); if (v) await setV2({ waterQuick: String(v.q).split(',').map((x) => Number(x.trim())).filter((x) => x > 0).slice(0, 5) }); }}>Editar</Button></div>
      </section>
      <section className="grid grid-cols-2 gap-3"><Stat label="Media diaria (7 días)" value={`${avg} ml`} /><Stat label="Objetivo cumplido" value={`${met}/7 días`} /></section>
      <ChartCard title="Últimos 14 días"><BarsChart data={days} bars={[{ key: 'ml', name: 'ml', color: '#5F95B5' }]} height={200} /></ChartCard>
      <KindList kind="water" logs={logs} render={(l) => <RowContent leading={<IconTile icon={Droplets} color="#5F95B5" size={36} />} title={`${l.ml} ml`} subtitle={`${formatDate(l.date)}${l.time ? ` · ${l.time}` : ''}`} />} />
    </div>
  );
}

function SleepTab({ logs }: { logs: HealthLog[] }) {
  const nights = [...logs].filter((l) => !l.nap).sort((a, b) => a.date.localeCompare(b.date));
  const recent = nights.slice(-7);
  const avg = recent.length ? Math.round(recent.reduce((a, l) => a + (l.sleepMinutes ?? 0), 0) / recent.length) : undefined;
  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3"><Stat label="Media (7 noches)" value={formatMinutes(avg)} /><Stat label="Calidad media" value={recent.length ? `${Math.round((recent.reduce((a, l) => a + (l.quality ?? 0), 0) / recent.length) * 10) / 10}/5` : '—'} /><Stat label="Siestas" value={logs.filter((l) => l.nap).length} /></section>
      <ChartCard title="Horas de sueño" empty={!nights.length}><BarsChart data={nights.slice(-21).map((l) => ({ label: formatDate(l.date), horas: Math.round(((l.sleepMinutes ?? 0) / 60) * 10) / 10 }))} bars={[{ key: 'horas', name: 'Horas', color: '#9A86C5' }]} height={200} /></ChartCard>
      <KindList kind="sleep" logs={logs} render={(l) => <RowContent leading={<IconTile icon={Moon} color="#9A86C5" size={38} />} title={formatMinutes(l.sleepMinutes)} subtitle={`${formatDate(l.date)} · ${l.bedTime} → ${l.wakeTime}${l.interruptions ? ` · ${l.interruptions} interrupciones` : ''}`} meta={<>{l.nap ? <Badge>Siesta</Badge> : null}{l.quality ? <Badge>Calidad {l.quality}/5</Badge> : null}</>} />} />
    </div>
  );
}

function NutritionTab({ logs }: { logs: HealthLog[] }) {
  const v2 = useV2();
  const foods = useLiveQuery(() => db.foods.orderBy('name').toArray(), []);
  const today = todayISO();
  const t = dayTotals(logs, today);
  const week = last(7).map((d) => ({ label: d.slice(8), kcal: dayTotals(logs, d).kcalIn }));
  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Calorías hoy" value={`${t.kcalIn}`} hint={v2.kcalGoal ? `de ${v2.kcalGoal} kcal` : 'kcal'} />
        <Stat label="Proteínas" value={`${Math.round(t.protein)} g`} hint={v2.proteinGoal ? `de ${v2.proteinGoal} g` : undefined} />
        <Stat label="Carbohidratos" value={`${Math.round(t.carbs)} g`} />
        <Stat label="Grasas" value={`${Math.round(t.fat)} g`} />
      </section>
      <ChartCard title="Calorías · 7 días" empty={!week.some((w) => w.kcal)}><BarsChart data={week} bars={[{ key: 'kcal', name: 'kcal', color: '#C9A15A' }]} height={200} /></ChartCard>
      <p className="text-xs text-muted">Los valores salen de lo que introduces tú o de tu biblioteca de alimentos; VITA no inventa datos nutricionales.</p>
      <KindList kind="nutrition" logs={logs} render={(l) => <RowContent leading={<IconTile icon={UtensilsCrossed} color="#C9A15A" size={38} />} title={l.foodName || 'Comida'} subtitle={`${formatDate(l.date)} · ${optionLabel(MEALS, l.meal ?? '')}${l.grams ? ` · ${l.grams} g` : ''}`} trailing={l.kcal ? <b className="tabular">{l.kcal} kcal</b> : null} />} />
      <section>
        <div className="mb-2 flex items-center justify-between px-1"><h3 className="text-xs font-bold tracking-wider text-muted uppercase">Biblioteca de alimentos</h3><Button size="sm" variant="soft" icon={Plus} onClick={() => openForm(foodDef)}>Alimento</Button></div>
        <EntityList<Food> def={foodDef} items={foods} search={(f) => [f.name, f.brand]} renderRow={(f) => <RowContent title={f.name} subtitle={[f.brand, f.portion && `ración ${f.portion} g`].filter(Boolean).join(' · ')} trailing={f.kcal !== undefined ? <span className="text-sm tabular">{f.kcal} kcal/100 g</span> : null} />} empty={{ icon: UtensilsCrossed, title: 'Biblioteca vacía', description: 'Guarda alimentos con sus valores por 100 g para registrar comidas más rápido.' }} />
      </section>
    </div>
  );
}

function ActivityTab({ logs }: { logs: HealthLog[] }) {
  const week = last(14).map((d) => ({ label: d.slice(8), pasos: dayTotals(logs, d).steps, minutos: dayTotals(logs, d).activityMin }));
  const total = logs.filter((l) => l.date >= last(7)[0]);
  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3"><Stat label="Pasos (7 días)" value={total.reduce((a, l) => a + (l.steps ?? 0), 0).toLocaleString('es-ES')} /><Stat label="Minutos (7 días)" value={total.reduce((a, l) => a + (l.minutes ?? 0), 0)} /><Stat label="Distancia (7 días)" value={`${Math.round(total.reduce((a, l) => a + (l.distanceKm ?? 0), 0) * 10) / 10} km`} /></section>
      <ChartCard title="Pasos · 14 días"><BarsChart data={week} bars={[{ key: 'pasos', name: 'Pasos', color: '#36A269' }]} height={200} /></ChartCard>
      <KindList kind="activity" logs={logs} render={(l) => <RowContent leading={<IconTile icon={Activity} color="#36A269" size={38} />} title={l.activityType ?? 'Actividad'} subtitle={[formatDate(l.date), l.steps && `${l.steps.toLocaleString('es-ES')} pasos`, l.distanceKm && `${l.distanceKm} km`, l.minutes && `${l.minutes} min`].filter(Boolean).join(' · ')} trailing={l.calories ? <span className="text-sm tabular">{l.calories} kcal</span> : null} />} />
    </div>
  );
}

function MoodTab({ logs }: { logs: HealthLog[] }) {
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  const recent = sorted.filter((l) => l.date >= last(30)[0]);
  const avg = (k: 'mood' | 'energy' | 'stress' | 'motivation') => {
    const xs = recent.filter((l) => l[k]);
    return xs.length ? Math.round((xs.reduce((a, l) => a + (l[k] ?? 0), 0) / xs.length) * 10) / 10 : undefined;
  };
  const byAct = new Map<string, number[]>();
  for (const l of recent) for (const a of l.activities ?? []) byAct.set(a, [...(byAct.get(a) ?? []), l.mood ?? 0]);
  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Ánimo medio (30 días)" value={avg('mood') ? `${MOOD_EMOJI[Math.round(avg('mood')!)]} ${avg('mood')}` : '—'} />
        <Stat label="Energía" value={avg('energy') ?? '—'} /><Stat label="Estrés" value={avg('stress') ?? '—'} /><Stat label="Motivación" value={avg('motivation') ?? '—'} />
      </section>
      <ChartCard title="Tendencia" empty={sorted.length < 2}><TrendChart data={sorted.slice(-30).map((l) => ({ label: formatDate(l.date), animo: l.mood, energia: l.energy, estres: l.stress }))} lines={[{ key: 'animo', name: 'Ánimo', color: '#D07A8C' }, { key: 'energia', name: 'Energía', color: '#E5A94D' }, { key: 'estres', name: 'Estrés', color: '#7D8A99' }]} /></ChartCard>
      {byAct.size > 0 && (
        <section className="card p-4">
          <h3 className="mb-2 font-bold">Ánimo medio según actividad</h3>
          <ul className="space-y-1 text-sm">{[...byAct.entries()].map(([a, ms]) => <li key={a} className="flex justify-between"><span>{a}</span><span className="tabular">{Math.round((ms.reduce((x, y) => x + y, 0) / ms.length) * 10) / 10} · {ms.length} registros</span></li>)}</ul>
          <p className="mt-2 text-xs text-muted">Basado solo en tus registros. No es un diagnóstico.</p>
        </section>
      )}
      <KindList kind="mood" logs={logs} render={(l) => <RowContent leading={<span className="flex size-10 items-center justify-center rounded-xl bg-surface-2 text-xl">{MOOD_EMOJI[l.mood ?? 3]}</span>} title={`Ánimo ${l.mood}/5`} subtitle={[formatDate(l.date), l.energy && `energía ${l.energy}`, l.stress && `estrés ${l.stress}`].filter(Boolean).join(' · ')} meta={l.activities?.length ? <>{l.activities.map((a) => <Badge key={a}>{a}</Badge>)}</> : null} />} />
    </div>
  );
}
