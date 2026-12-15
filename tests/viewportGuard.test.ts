import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installViewportGuard } from '@/app/viewportGuard';

/** visualViewport simulado: jsdom no lo implementa. */
class FakeVisualViewport extends EventTarget {
  height = 800;
  offsetTop = 0;
}

let uninstall: () => void;
let vv: FakeVisualViewport;

beforeEach(() => {
  vv = new FakeVisualViewport();
  Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
  uninstall = installViewportGuard();
});
afterEach(() => {
  uninstall();
  document.body.innerHTML = '';
});

const fire = (target: EventTarget, e: Event) => {
  target.dispatchEvent(e);
  return e.defaultPrevented;
};

describe('Bloqueo de zoom', () => {
  it('cancela los gestos de pellizco de Safari', () => {
    expect(fire(document, new Event('gesturestart', { cancelable: true }))).toBe(true);
    expect(fire(document, new Event('gesturechange', { cancelable: true }))).toBe(true);
  });

  it('cancela el movimiento con dos dedos pero no el desplazamiento con uno', () => {
    const two = new Event('touchmove', { cancelable: true }) as Event & { touches: unknown[] };
    Object.defineProperty(two, 'touches', { value: [{}, {}] });
    expect(fire(document, two)).toBe(true);
    const one = new Event('touchmove', { cancelable: true });
    Object.defineProperty(one, 'touches', { value: [{}] });
    expect(fire(document, one)).toBe(false);
  });

  it('cancela el pellizco de trackpad (rueda + Ctrl) y deja la rueda normal', () => {
    expect(fire(window, new WheelEvent('wheel', { ctrlKey: true, cancelable: true }))).toBe(true);
    expect(fire(window, new WheelEvent('wheel', { cancelable: true }))).toBe(false);
  });
});

describe('Teclado virtual', () => {
  it('marca kb-open y publica el espacio que ocupa el teclado al escribir', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    vv.height = 480;
    vv.dispatchEvent(new Event('resize'));
    expect(document.documentElement.classList.contains('kb-open')).toBe(true);
    expect(document.documentElement.style.getPropertyValue('--kb-inset')).toBe('320px');

    vv.height = 800;
    vv.dispatchEvent(new Event('resize'));
    expect(document.documentElement.classList.contains('kb-open')).toBe(false);
    expect(document.documentElement.style.getPropertyValue('--kb-inset')).toBe('0px');
  });

  it('no lo marca si el viewport encoge sin un campo de texto enfocado (barra del navegador)', () => {
    vv.height = 480;
    vv.dispatchEvent(new Event('resize'));
    expect(document.documentElement.classList.contains('kb-open')).toBe(false);
  });
});
