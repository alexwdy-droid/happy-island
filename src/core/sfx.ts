/** 轻量音效（Web Audio）与彩纸动效 */

let actx: AudioContext | null = null;

export function unlockAudioContext(): void {
  if (actx && actx.state === 'suspended') {
    try {
      void actx.resume();
    } catch {
      // ignore
    }
  }
}

export function beep(kind: 'ok' | 'no'): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    actx = actx || new AudioCtx();
    if (actx.state === 'suspended') void actx.resume();
    const notes = kind === 'ok' ? [523.25, 659.25, 783.99] : [233, 180];
    notes.forEach((f, i) => {
      if (!actx) return;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(g);
      g.connect(actx.destination);
      const t = actx.currentTime + i * 0.085;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(kind === 'ok' ? 0.16 : 0.1, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.start(t);
      o.stop(t + 0.24);
    });
  } catch {
    // ignore
  }
}

export function confetti(n = 30): void {
  const box = document.getElementById('fx');
  if (!box) return;
  const colors = ['#FF7A7A', '#FFC93C', '#4ECDC4', '#4DA8F5', '#9B7BEA', '#35C68A', '#FF9AC1'];
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight * 0.32;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i');
    el.className = 'confetti';
    el.style.background = colors[i % colors.length];
    el.style.left = `${cx + (Math.random() - 0.5) * 240}px`;
    el.style.top = `${cy + (Math.random() - 0.5) * 90}px`;
    el.style.setProperty('--dx', `${((Math.random() - 0.5) * 420).toFixed(0)}px`);
    el.style.setProperty('--dy', `${(160 + Math.random() * 320).toFixed(0)}px`);
    el.style.setProperty('--rot', `${(Math.random() * 720 - 360).toFixed(0)}deg`);
    el.style.animation = `fall ${(1.1 + Math.random() * 0.5).toFixed(2)}s ease-out forwards`;
    el.style.animationDelay = `${(Math.random() * 0.18).toFixed(2)}s`;
    box.appendChild(el);
    window.setTimeout(() => el.remove(), 1900);
  }
}
