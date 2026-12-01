/** 跨模块 DOM 与数学通用工具 */

export function shuffle<T>(arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function escHtml(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escAttr(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function scrollCardIntoView(el: Element | null): void {
  if (!el) return;
  const r = el.getBoundingClientRect();
  if (r.top < 12 || r.top > window.innerHeight * 0.65) {
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch {
      el.scrollIntoView();
    }
  }
}

export function resizeCanvasPair(
  base: HTMLCanvasElement,
  ink: HTMLCanvasElement,
  bctxObj: CanvasRenderingContext2D,
  ictxObj: CanvasRenderingContext2D,
  w: number,
  h: number,
  dpr: number,
  preserveInk: boolean,
): void {
  let snap: HTMLCanvasElement | null = null;
  if (preserveInk && ink.width > 0 && ink.height > 0) {
    snap = document.createElement('canvas');
    snap.width = ink.width;
    snap.height = ink.height;
    snap.getContext('2d')?.drawImage(ink, 0, 0);
  }
  [base, ink].forEach((c) => {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  });
  bctxObj.setTransform(dpr, 0, 0, dpr, 0, 0);
  ictxObj.setTransform(dpr, 0, 0, dpr, 0, 0);
  ictxObj.clearRect(0, 0, w, h);
  if (snap) {
    ictxObj.drawImage(snap, 0, 0, snap.width, snap.height, 0, 0, w, h);
  }
}
