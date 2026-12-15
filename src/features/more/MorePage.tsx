import { Link } from 'react-router';
import { motion } from 'motion/react';
import { MODULES, SECTIONS } from '@/constants/modules';
import { Page, PageHeader, Stagger, staggerItem } from '@/components/layout/Page';

/** Todos los módulos organizados por categorías (navegación móvil). */
export default function MorePage() {
  return (
    <Page>
      <PageHeader title="Todo VITA" subtitle="Todos tus espacios, organizados" />
      <Stagger className="space-y-7">
        {SECTIONS.map((s) => (
          <motion.section key={s} variants={staggerItem}>
            <h2 className="mb-2.5 px-1 text-xs font-bold tracking-wider text-muted uppercase">{s}</h2>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
              {MODULES.filter((m) => m.section === s).map((m) => (
                <Link key={m.key} to={m.path} className="group flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface p-3.5 text-center transition-all hover:-translate-y-0.5 hover:shadow-soft active:scale-[0.97]">
                  <span className="flex size-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-105" style={{ background: `color-mix(in oklab, ${m.color} 16%, transparent)`, color: `color-mix(in oklab, ${m.color} 85%, var(--text))` }}>
                    <m.icon size={23} />
                  </span>
                  <span className="text-[12.5px] leading-tight font-semibold text-ink">{m.short ?? m.label}</span>
                </Link>
              ))}
            </div>
          </motion.section>
        ))}
      </Stagger>
    </Page>
  );
}
