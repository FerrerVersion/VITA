/**
 * Mantiene una escala visual estable, como en una app nativa.
 *
 * - Safari iOS ignora `user-scalable=no`, así que se cancelan sus eventos de gesto (pellizco).
 * - Pellizco con dos dedos en otros navegadores: se cancela el `touchmove` multitáctil.
 * - Pellizco en trackpad (Chrome/Edge lo envían como `wheel` con Ctrl): se cancela.
 *   El zoom con teclado (Ctrl/Cmd +/−) y el zoom de accesibilidad del sistema no se tocan.
 * - Teclado virtual: añade `kb-open` a <html> y publica en `--kb-inset` cuánto tapa el teclado,
 *   para que los paneles inferiores se coloquen por encima.
 */
export function installViewportGuard(): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const root = document.documentElement;
  const opts: AddEventListenerOptions = { passive: false };

  const cancel = (e: Event) => e.preventDefault();
  const onTouchMove = (e: TouchEvent) => {
    // `scale` solo existe en Safari; en el resto basta con detectar dos dedos.
    const scale = (e as TouchEvent & { scale?: number }).scale;
    if (e.touches.length > 1 || (scale !== undefined && scale !== 1)) e.preventDefault();
  };
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey) e.preventDefault();
  };

  document.addEventListener('gesturestart', cancel, opts);
  document.addEventListener('gesturechange', cancel, opts);
  document.addEventListener('gestureend', cancel, opts);
  document.addEventListener('touchmove', onTouchMove, opts);
  window.addEventListener('wheel', onWheel, opts);

  const vv = window.visualViewport;
  const syncKeyboard = () => {
    if (!vv) return;
    const hidden = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop));
    // Un teclado ocupa bastante más que la barra de herramientas del navegador.
    const open = hidden > 120 && isEditable(document.activeElement);
    root.classList.toggle('kb-open', open);
    root.style.setProperty('--kb-inset', `${open ? Math.round(hidden) : 0}px`);
  };
  const onFocusChange = () => requestAnimationFrame(syncKeyboard);
  vv?.addEventListener('resize', syncKeyboard);
  vv?.addEventListener('scroll', syncKeyboard);
  document.addEventListener('focusin', onFocusChange);
  document.addEventListener('focusout', onFocusChange);
  syncKeyboard();

  return () => {
    document.removeEventListener('gesturestart', cancel);
    document.removeEventListener('gesturechange', cancel);
    document.removeEventListener('gestureend', cancel);
    document.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('wheel', onWheel);
    vv?.removeEventListener('resize', syncKeyboard);
    vv?.removeEventListener('scroll', syncKeyboard);
    document.removeEventListener('focusin', onFocusChange);
    document.removeEventListener('focusout', onFocusChange);
    root.classList.remove('kb-open');
  };
}

function isEditable(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return !['checkbox', 'radio', 'range', 'color', 'file', 'button', 'submit', 'reset'].includes(el.type);
  return (el as HTMLElement).isContentEditable === true;
}
