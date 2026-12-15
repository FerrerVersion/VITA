import { useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Monitor, Moon, Sun } from 'lucide-react';
import { LogoMark } from '@/components/shared/Logo';
import { Button } from '@/components/ui/Button';
import { Field, Input, Segmented } from '@/components/ui/Field';
import { ColorPicker, EmojiPicker, PhotoPicker } from '@/components/shared/Pickers';
import { usePrefs, type ThemeMode } from '@/hooks/usePrefs';
import { saveProfile } from '@/services/profile';

const FEATURES = ['Tareas y compra', 'Calendario', 'Economía', 'Viajes', 'Recuerdos', 'Hogar'];

export default function OnboardingPage() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<string[]>([]);
  const [emoji, setEmoji] = useState<string>('');
  const prefs = usePrefs();
  const nav = useNavigate();

  const finish = async (skip = false) => {
    await saveProfile(skip ? { onboarded: true } : { name: name.trim(), photoId: photo[0], avatar: emoji || undefined, color: prefs.accent, onboarded: true });
    nav('/', { replace: true });
  };

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-bg px-5 py-10">
      {/* Fondo orgánico animado */}
      <motion.div aria-hidden className="pointer-events-none absolute -top-40 -left-40 size-[520px] rounded-full opacity-40 blur-3xl" style={{ background: 'radial-gradient(circle, var(--accent), transparent 65%)' }} animate={{ x: [0, 40, 0], y: [0, 30, 0] }} transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.div aria-hidden className="pointer-events-none absolute -right-40 -bottom-40 size-[520px] rounded-full opacity-30 blur-3xl" style={{ background: 'radial-gradient(circle, var(--sky), transparent 65%)' }} animate={{ x: [0, -30, 0], y: [0, -40, 0] }} transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }} />
      <div className="relative w-full max-w-md">
        <AnimatePresence mode="wait">
          {step === 0 ? (
            <motion.div key="welcome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -20 }} className="flex flex-col items-center text-center">
              <LogoMark size={104} animated />
              <motion.h1 initial={{ opacity: 0, y: 12, letterSpacing: '0.6em' }} animate={{ opacity: 1, y: 0, letterSpacing: '0.22em' }} transition={{ delay: 0.6, duration: 0.9, ease: [0.22, 1, 0.36, 1] }} className="mt-8 font-serif text-5xl font-semibold text-ink">
                VITA
              </motion.h1>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="mt-3 font-serif text-xl text-accent-ink italic">
                Life in harmony.
              </motion.p>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="mt-4 max-w-xs text-[15px] text-ink-2 text-balance">
                Tu vida, en un mismo lugar. Organiza tu día, tu hogar, tu dinero y tus recuerdos con calma.
              </motion.p>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.35 }} className="mt-6 flex flex-wrap justify-center gap-1.5">
                {FEATURES.map((f, i) => (
                  <motion.span key={f} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4 + i * 0.06 }} className="rounded-full border border-line bg-surface/70 px-3 py-1 text-xs font-semibold text-ink-2">
                    {f}
                  </motion.span>
                ))}
              </motion.div>
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.7 }} className="mt-10 w-full">
                <Button variant="primary" size="lg" className="w-full" iconRight={ArrowRight} onClick={() => setStep(1)}>
                  Comenzar
                </Button>
                <p className="mt-4 text-xs text-muted">Sin cuentas ni registros. Tus datos se guardan solo en este dispositivo.</p>
              </motion.div>
            </motion.div>
          ) : (
            <motion.div key="setup" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="card p-6 sm:p-8">
              <h2 className="text-2xl font-bold tracking-tight">Hagamos VITA tuya</h2>
              <p className="mt-1 text-sm text-muted">Todo es opcional y podrás cambiarlo después en Ajustes.</p>
              <div className="mt-6 space-y-5">
                <Field label="¿Cómo te llamas?">
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" autoFocus />
                </Field>
                <Field label="Fotografía o avatar">
                  <div className="space-y-3">
                    <PhotoPicker value={photo} onChange={setPhoto} max={1} />
                    {!photo.length && <EmojiPicker value={emoji} onChange={(e) => setEmoji(e === emoji ? '' : e)} />}
                  </div>
                </Field>
                <Field label="Color favorito">
                  <ColorPicker value={prefs.accent} onChange={(accent) => prefs.set({ accent })} />
                </Field>
                <Field label="Tema visual">
                  <Segmented<ThemeMode>
                    value={prefs.theme}
                    onChange={(theme) => prefs.set({ theme })}
                    className="w-full"
                    options={[
                      { value: 'light', label: <><Sun size={15} /> Claro</> },
                      { value: 'dark', label: <><Moon size={15} /> Oscuro</> },
                      { value: 'auto', label: <><Monitor size={15} /> Auto</> },
                    ]}
                  />
                </Field>
              </div>
              <div className="mt-8 flex items-center gap-3">
                <Button variant="ghost" onClick={() => finish(true)}>
                  Omitir
                </Button>
                <Button variant="primary" size="lg" className="flex-1" iconRight={ArrowRight} onClick={() => finish(false)}>
                  Entrar en VITA
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
