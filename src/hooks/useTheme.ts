import { useEffect } from 'react';
import { usePrefs } from './usePrefs';

/** Aplica tema claro/oscuro/automático y el color de acento con una transición suave. */
export function useThemeSync() {
  const theme = usePrefs((s) => s.theme);
  const accent = usePrefs((s) => s.accent);
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = (animate: boolean) => {
      const dark = theme === 'dark' || (theme === 'auto' && mq.matches);
      if (animate) {
        root.classList.add('theme-transition');
        window.setTimeout(() => root.classList.remove('theme-transition'), 400);
      }
      root.classList.toggle('dark', dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0E110F' : '#F7F8F5');
    };
    apply(true);
    const onChange = () => apply(true);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);
  useEffect(() => {
    document.documentElement.style.setProperty('--accent', accent);
  }, [accent]);
}
