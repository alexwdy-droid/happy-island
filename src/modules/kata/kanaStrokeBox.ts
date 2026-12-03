import { beep, confetti } from '../../core/sfx';
import { addStars } from '../../core/stars';

export interface KanaStrokeEntry {
  paths: string[];
  nums: Array<[number, number]>;
  starts: Array<[number, number]>;
}

export type KanaStrokeMap = Record<string, KanaStrokeEntry>;

const STROKE_COLORS = ['#e11d48', '#2563eb', '#16a34a', '#d97706', '#7c3aed', '#0891b2'];

let cachedStrokes: KanaStrokeMap | null = null;
let inflight: Promise<KanaStrokeMap> | null = null;
const rewardedThisSession = new Set<string>();

export function loadKanaStrokes(): Promise<KanaStrokeMap> {
  if (cachedStrokes) return Promise.resolve(cachedStrokes);
  if (inflight) return inflight;
  inflight = fetch('/data/kana-strokes.json', { credentials: 'same-origin' })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as KanaStrokeMap;
      cachedStrokes = data;
      return data;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function getCachedKanaStrokes(): KanaStrokeMap | null {
  return cachedStrokes;
}

export interface KanaStrokeMountHandle {
  destroy: () => void;
}

export function mountKanaStrokeBox(
  container: HTMLElement,
  kana: string,
  romaji: string,
  entry: KanaStrokeEntry | null,
): KanaStrokeMountHandle {
  const timers: number[] = [];
  let destroyed = false;
  let mode: 'demo' | 'trace' = 'demo';
  let showNums = true;
  let stepIdx = -1; // -1 表示全部展示，>=0 表示显示到第 stepIdx 笔
  let playing = false;
  let hasDrawn = false;

  const clearTimers = () => {
    while (timers.length) {
      const id = timers.pop();
      if (id !== undefined) window.clearTimeout(id);
    }
    playing = false;
  };

  if (!entry || !entry.paths.length) {
    container.innerHTML =
      '<div class="ka-stroke-loading">✍️ 正在加载标准笔顺数据…</div>';
    return { destroy: clearTimers };
  }

  const total = entry.paths.length;

  const renderSvgContent = (visibleUpTo: number, animateIdx: number) => {
    const ghostPaths = entry.paths
      .map(
        (d) =>
          `<path d="${d}" fill="none" stroke="#cfd8e3" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>`,
      )
      .join('');

    const activePaths = entry.paths
      .map((d, i) => {
        if (visibleUpTo >= 0 && i > visibleUpTo) return '';
        const color = STROKE_COLORS[i % STROKE_COLORS.length];
        const cls = i === animateIdx ? 'ka-st-path animating' : 'ka-st-path';
        return `<path class="${cls}" data-si="${i}" d="${d}" fill="none" stroke="${color}" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>`;
      })
      .join('');

    const startDots =
      mode === 'trace' || showNums
        ? entry.starts
            .map(([sx, sy], i) => {
              if (mode === 'demo' && visibleUpTo >= 0 && i > visibleUpTo) return '';
              const color = STROKE_COLORS[i % STROKE_COLORS.length];
              const isFocus = i === animateIdx;
              return `<circle cx="${sx}" cy="${sy}" r="${isFocus ? 4.4 : 2.8}" fill="${color}" stroke="#fff" stroke-width="1.2" opacity="${mode === 'trace' ? 0.78 : 0.95}"/>`;
            })
            .join('')
        : '';

    const numBadges = showNums
      ? entry.paths
          .map((_, i) => {
            if (mode === 'demo' && visibleUpTo >= 0 && i > visibleUpTo) return '';
            const pos = entry.nums[i] || entry.starts[i] || [14, 18];
            const nx = Math.min(99, Math.max(9, pos[0]));
            const ny = Math.min(99, Math.max(12, pos[1]));
            const color = STROKE_COLORS[i % STROKE_COLORS.length];
            return (
              `<g class="ka-st-num">` +
              `<circle cx="${nx}" cy="${ny - 3}" r="5.6" fill="${color}"/>` +
              `<text x="${nx}" y="${ny}" text-anchor="middle" font-size="7.4" font-weight="900" fill="#fff">${i + 1}</text>` +
              `</g>`
            );
          })
          .join('')
      : '';

    return `
      <svg class="ka-stroke-svg" viewBox="0 0 109 109" aria-label="${kana} 标准笔顺图（共 ${total} 画）">
        <line x1="54.5" y1="4" x2="54.5" y2="105" stroke="#d9e4ee" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="4" y1="54.5" x2="105" y2="54.5" stroke="#d9e4ee" stroke-width="1" stroke-dasharray="3 3"/>
        ${ghostPaths}
        ${mode === 'demo' ? activePaths : ''}
        ${startDots}
        ${numBadges}
      </svg>
    `;
  };

  container.innerHTML = `
    <div class="ka-stroke-wrap">
      <div class="ka-stroke-top">
        <div class="ka-stroke-info">
          <span class="ka-stroke-count">${kana}（${romaji}）· 共 <b>${total}</b> 画</span>
          <span class="ka-stroke-status" id="kaStrokeStatus">按红→蓝→绿顺序书写</span>
        </div>
        <div class="ka-stroke-mode-pills">
          <button type="button" class="ka-st-tab on" data-st-act="mode-demo">🎬 看笔顺</button>
          <button type="button" class="ka-st-tab" data-st-act="mode-trace">✍️ 我来描红</button>
        </div>
      </div>

      <div class="ka-stroke-body">
        <div class="ka-stroke-gridbox" id="kaStrokeStage">
          <div class="ka-stroke-svg-host" id="kaStrokeSvgHost"></div>
          <canvas class="ka-trace-canvas" id="kaTraceCanvas" hidden></canvas>
        </div>

        <div class="ka-stroke-side">
          <div class="ka-stroke-pills" id="kaStrokePills">
            ${entry.paths
              .map(
                (_, i) =>
                  `<button type="button" class="ka-st-step-pill" data-st-act="jump" data-si="${i}" style="--sc:${STROKE_COLORS[i % STROKE_COLORS.length]}">第 ${i + 1} 画</button>`,
              )
              .join('')}
          </div>

          <div class="ka-stroke-btns" id="kaDemoBtns">
            <button type="button" class="btn primary sm" data-st-act="play">▶ 演示笔顺</button>
            <button type="button" class="btn ghost sm" data-st-act="next">⏭ 逐笔看</button>
            <button type="button" class="btn ghost sm" data-st-act="toggle-nums" id="kaNumToggle">🔢 编号：开</button>
          </div>

          <div class="ka-stroke-btns" id="kaTraceBtns" hidden>
            <button type="button" class="btn mint sm" data-st-act="trace-done">✅ 写好打卡</button>
            <button type="button" class="btn ghost sm" data-st-act="trace-clear">🧹 清空重写</button>
            <button type="button" class="btn ghost sm" data-st-act="toggle-nums" id="kaNumToggle2">🔢 提示：开</button>
          </div>

          <div class="ka-stroke-msg" id="kaStrokeMsg">点「▶ 演示笔顺」看每一画的起笔方向，再切到「✍️ 我来描红」动手练写！</div>
        </div>
      </div>
    </div>
  `;

  const svgHost = container.querySelector('#kaStrokeSvgHost') as HTMLElement;
  const statusEl = container.querySelector('#kaStrokeStatus') as HTMLElement;
  const msgEl = container.querySelector('#kaStrokeMsg') as HTMLElement;
  const demoBtns = container.querySelector('#kaDemoBtns') as HTMLElement;
  const traceBtns = container.querySelector('#kaTraceBtns') as HTMLElement;
  const canvas = container.querySelector('#kaTraceCanvas') as HTMLCanvasElement;
  const pillsWrap = container.querySelector('#kaStrokePills') as HTMLElement;

  const updatePillsHighlight = (activeIdx: number) => {
    pillsWrap.querySelectorAll<HTMLButtonElement>('.ka-st-step-pill').forEach((btn, i) => {
      btn.classList.toggle('on', activeIdx === i);
      btn.classList.toggle('done', activeIdx >= 0 && i < activeIdx);
    });
  };

  const animatePathElement = (idx: number, durationMs = 680) => {
    const pathEl = svgHost.querySelector<SVGPathElement>(`path[data-si="${idx}"]`);
    if (!pathEl) return;
    try {
      const len = pathEl.getTotalLength();
      pathEl.style.strokeDasharray = `${len}`;
      pathEl.style.strokeDashoffset = `${len}`;
      pathEl.getBoundingClientRect();
      pathEl.style.transition = `stroke-dashoffset ${durationMs}ms cubic-bezier(0.32, 0.08, 0.24, 1)`;
      pathEl.style.strokeDashoffset = '0';
    } catch {
      // ignore SVG length fallback
    }
  };

  const renderSvg = (visibleUpTo: number, animateIdx = -1) => {
    svgHost.innerHTML = renderSvgContent(visibleUpTo, animateIdx);
    if (animateIdx >= 0) {
      animatePathElement(animateIdx);
    }
    updatePillsHighlight(animateIdx >= 0 ? animateIdx : visibleUpTo);
  };

  const playAnimation = () => {
    clearTimers();
    mode = 'demo';
    syncModeUi();
    playing = true;
    stepIdx = 0;
    const strokeMs = 700;
    const gapMs = 260;

    for (let i = 0; i < total; i++) {
      const t = window.setTimeout(() => {
        if (destroyed) return;
        stepIdx = i;
        statusEl.textContent = `正在演示：第 ${i + 1} / ${total} 画`;
        renderSvg(i, i);
      }, i * (strokeMs + gapMs));
      timers.push(t);
    }

    const doneTimer = window.setTimeout(() => {
      if (destroyed) return;
      playing = false;
      stepIdx = -1;
      statusEl.textContent = `演示完成（共 ${total} 画）`;
      msgEl.textContent = '✨ 看清楚每一笔方向了吗？点「✍️ 我来描红」亲自写一遍吧！';
    }, total * (strokeMs + gapMs) + 120);
    timers.push(doneTimer);
  };

  /* ---------- 手写描红 Canvas ---------- */
  let ctx: CanvasRenderingContext2D | null = null;
  let drawing = false;
  let lastPt: { x: number; y: number } | null = null;

  const initCanvasSize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = Math.max(180, Math.round(rect.width || 190));
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(8, size * 0.056);
      ctx.strokeStyle = '#0f766e';
    }
    hasDrawn = false;
  };

  const clearCanvas = () => {
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    hasDrawn = false;
  };

  const getLocalPt = (ev: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  };

  const onPointerDown = (ev: PointerEvent) => {
    if (mode !== 'trace') return;
    ev.preventDefault();
    if (!ctx) initCanvasSize();
    if (!ctx) return;
    canvas.setPointerCapture?.(ev.pointerId);
    drawing = true;
    hasDrawn = true;
    lastPt = getLocalPt(ev);
    ctx.beginPath();
    ctx.moveTo(lastPt.x, lastPt.y);
    ctx.lineTo(lastPt.x + 0.1, lastPt.y + 0.1);
    ctx.stroke();
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (!drawing || !ctx || !lastPt) return;
    ev.preventDefault();
    const pt = getLocalPt(ev);
    ctx.beginPath();
    ctx.moveTo(lastPt.x, lastPt.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPt = pt;
  };

  const onPointerUp = (ev: PointerEvent) => {
    if (!drawing) return;
    drawing = false;
    lastPt = null;
    try {
      canvas.releasePointerCapture?.(ev.pointerId);
    } catch {
      // ignore
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  const syncModeUi = () => {
    container.querySelectorAll<HTMLButtonElement>('.ka-st-tab').forEach((b) => {
      const isDemoBtn = b.dataset.stAct === 'mode-demo';
      b.classList.toggle('on', (mode === 'demo') === isDemoBtn);
    });
    demoBtns.hidden = mode !== 'demo';
    traceBtns.hidden = mode !== 'trace';
    canvas.hidden = mode !== 'trace';
    if (mode === 'trace') {
      statusEl.textContent = '跟着浅灰字模和彩色起笔点描红';
      msgEl.textContent = '✍️ 用手指或触控笔在田字格里按 1→2→3 顺序描红，写完点「✅ 写好打卡」！';
      renderSvg(-1, -1);
      window.requestAnimationFrame(() => {
        if (!destroyed) initCanvasSize();
      });
    } else {
      statusEl.textContent = '按红→蓝→绿顺序书写';
      renderSvg(stepIdx, -1);
    }
  };

  const onClick = (ev: Event) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-st-act]');
    if (!btn || !container.contains(btn)) return;
    const act = btn.dataset.stAct;
    if (act === 'mode-demo') {
      clearTimers();
      mode = 'demo';
      stepIdx = -1;
      syncModeUi();
      return;
    }
    if (act === 'mode-trace') {
      clearTimers();
      mode = 'trace';
      syncModeUi();
      return;
    }
    if (act === 'play') {
      playAnimation();
      return;
    }
    if (act === 'next') {
      clearTimers();
      mode = 'demo';
      syncModeUi();
      const next = stepIdx < 0 || stepIdx >= total - 1 ? 0 : stepIdx + 1;
      stepIdx = next;
      statusEl.textContent = `逐笔学习：第 ${next + 1} / ${total} 画`;
      renderSvg(next, next);
      return;
    }
    if (act === 'jump') {
      clearTimers();
      const si = parseInt(btn.dataset.si || '0', 10) || 0;
      mode = 'demo';
      stepIdx = si;
      syncModeUi();
      statusEl.textContent = `查看第 ${si + 1} / ${total} 画`;
      renderSvg(si, si);
      return;
    }
    if (act === 'toggle-nums') {
      showNums = !showNums;
      const t1 = container.querySelector('#kaNumToggle');
      const t2 = container.querySelector('#kaNumToggle2');
      if (t1) t1.textContent = showNums ? '🔢 编号：开' : '🔢 编号：关';
      if (t2) t2.textContent = showNums ? '🔢 提示：开' : '🔢 提示：关';
      if (!playing) renderSvg(mode === 'trace' ? -1 : stepIdx, -1);
      return;
    }
    if (act === 'trace-clear') {
      clearCanvas();
      msgEl.textContent = '🧹 已清空，再按数字编号顺序漂亮地写一遍吧！';
      return;
    }
    if (act === 'trace-done') {
      if (!hasDrawn) {
        msgEl.textContent = '✏️ 先在左边田字格里写一遍这个假名，再打卡哦！';
        beep('no');
        return;
      }
      beep('ok');
      const key = `kana-trace-${kana}`;
      if (!rewardedThisSession.has(key)) {
        rewardedThisSession.add(key);
        addStars(1);
        confetti(16);
        msgEl.textContent = `🌟 太棒了！「${kana}」描红打卡成功，奖励 +1 ⭐！`;
      } else {
        msgEl.textContent = `👏 越写越工整啦！可以点「清空重写」再练一遍或看下一个假名！`;
      }
    }
  };

  container.addEventListener('click', onClick);

  // 初始静态展示全部彩色笔顺（带起笔编号）
  renderSvg(-1, -1);

  return {
    destroy: () => {
      destroyed = true;
      clearTimers();
      container.removeEventListener('click', onClick);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    },
  };
}
