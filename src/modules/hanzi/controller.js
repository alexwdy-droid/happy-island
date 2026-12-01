import { speakZh } from '../../core/speech';
import { resizeCanvasPair, scrollCardIntoView } from '../../core/dom';
import {
  ensureStrokeForChar,
  getCachedGradeHanzi,
  getCachedHanziIndex,
  getCachedStroke,
  loadGradeHanzi,
  loadHanziIndex,
  loadSavedCustomHanziText,
  loadTermStrokes,
  parseCustomHanziChars,
  saveCustomHanziText,
  stripPinyinTone,
} from '../../core/hanziData';

const GRADE_CN = ['', '一', '二', '三', '四', '五', '六'];
const PAGE_SIZE = 60;
const CUSTOM_DEMO = '找哪宽眼睛肚皮孩跳';

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function mount(root) {
  let mounted = true;
  let loadSeq = 0;

  const hzDetail = root.querySelector('#hzDetail');
  const hzGrid = root.querySelector('#hzGrid');
  const hzPages = root.querySelector('#hzPages');
  const hzBase = root.querySelector('#hzBase');
  const hzInk = root.querySelector('#hzInk');
  const hzSearch = root.querySelector('#hzSearch');
  const hzSearchClear = root.querySelector('#hzSearchClear');
  const hzSubRow = root.querySelector('#hzSubRow');
  const hzCustomPanel = root.querySelector('#hzCustomPanel');
  const hzCustomInput = root.querySelector('#hzCustomInput');

  const HZ = { ctx: null, ictx: null, w: 0, h: 0, dpr: 0, hasInk: false, box: { x: 0, y: 0, side: 0 } };

  // 默认进入二年级上册（贴合二年级日常使用）
  let hzGrade = 2; // 1..6 | 'custom'
  let hzTerm = '上'; // '上' | '下' | 'all'
  let hzType = '0'; // '0' | '1' | '2'
  let searchQuery = '';
  let hzIdx = 0;

  let currentGradeList = getCachedGradeHanzi(2) || [];
  let hanziIndex = getCachedHanziIndex();
  let customText = loadSavedCustomHanziText();
  let customList = [];
  let isLoadingGrade = !currentGradeList.length;
  let loadError = '';

  if (hzCustomInput && customText) {
    hzCustomInput.value = customText;
  }

  function rebuildCustomList() {
    customList = parseCustomHanziChars(customText, hanziIndex);
  }

  function getSearchResults(rawQuery) {
    const q = rawQuery.trim();
    if (!q) return [];
    const idxMap = hanziIndex;
    if (!idxMap) return [];

    // 1. 若包含汉字，直接按输入顺序精确匹配这些汉字
    const hanChars = [...q].filter((c) => /[\u4e00-\u9fff]/.test(c));
    if (hanChars.length) {
      const seen = new Set();
      const hits = [];
      for (const ch of hanChars) {
        if (seen.has(ch)) continue;
        seen.add(ch);
        const meta = idxMap[ch];
        if (meta) {
          hits.push({ c: ch, py: meta.py, words: meta.words, g: meta.g, term: meta.term, t: meta.t });
        } else {
          hits.push({ c: ch, py: '课外字', words: [ch], g: 2, term: '上', t: '1', custom: true });
        }
      }
      return hits;
    }

    // 2. 否则按拼音搜索（忽略声调）
    const normQ = stripPinyinTone(q).replace(/[^a-z]/g, '');
    if (!normQ) return [];
    const exact = [];
    const prefix = [];
    for (const [c, meta] of Object.entries(idxMap)) {
      const normPy = stripPinyinTone(meta.py);
      if (normPy === normQ) {
        exact.push({ c, py: meta.py, words: meta.words, g: meta.g, term: meta.term, t: meta.t });
      } else if (normPy.startsWith(normQ)) {
        prefix.push({ c, py: meta.py, words: meta.words, g: meta.g, term: meta.term, t: meta.t });
      }
    }
    const sortByGrade = (a, b) => a.g - b.g || (a.term === '上' ? 0 : 1) - (b.term === '上' ? 0 : 1);
    exact.sort(sortByGrade);
    prefix.sort(sortByGrade);
    return [...exact, ...prefix].slice(0, 120);
  }

  function hzList() {
    if (searchQuery.trim()) {
      return getSearchResults(searchQuery);
    }
    if (hzGrade === 'custom') {
      return customList;
    }
    return currentGradeList.filter(
      (h) => (hzTerm === 'all' || h.term === hzTerm) && (hzType === '0' || h.t === hzType),
    );
  }

  function syncFilterChips() {
    const isSearching = Boolean(searchQuery.trim());
    const isCustom = hzGrade === 'custom';

    root.querySelectorAll('#hzGrades .hz-chip').forEach((b) => {
      const val = b.dataset.g;
      b.classList.toggle('on', !isSearching && (val === 'custom' ? isCustom : Number(val) === hzGrade));
    });
    root.querySelectorAll('#hzTerms .hz-chip').forEach((b) => {
      b.classList.toggle('on', b.dataset.term === hzTerm);
    });
    root.querySelectorAll('#hzTypes .hz-chip').forEach((b) => {
      b.classList.toggle('on', b.dataset.t === hzType);
    });

    if (hzSubRow) hzSubRow.hidden = isCustom || isSearching;
    if (hzCustomPanel) hzCustomPanel.hidden = !isCustom || isSearching;
    if (hzSearchClear) hzSearchClear.hidden = !isSearching;
  }

  function renderPagesAndGrid(list) {
    if (!hzGrid) return;
    if (!list.length) {
      hzGrid.innerHTML = '';
      if (hzPages) {
        hzPages.hidden = true;
        hzPages.innerHTML = '';
      }
      return;
    }

    const totalPages = Math.ceil(list.length / PAGE_SIZE);
    const curPage = Math.floor(hzIdx / PAGE_SIZE);
    const start = curPage * PAGE_SIZE;
    const end = Math.min(list.length, start + PAGE_SIZE);

    if (hzPages) {
      if (totalPages > 1) {
        hzPages.hidden = false;
        const pageBtns = [];
        for (let p = 0; p < totalPages; p++) {
          const from = p * PAGE_SIZE + 1;
          const to = Math.min(list.length, (p + 1) * PAGE_SIZE);
          pageBtns.push(
            '<button type="button" class="hz-page-btn' +
              (p === curPage ? ' on' : '') +
              '" data-act="hz-page" data-p="' +
              p +
              '">' +
              from +
              '-' +
              to +
              '</button>',
          );
        }
        hzPages.innerHTML = pageBtns.join('');
      } else {
        hzPages.hidden = true;
        hzPages.innerHTML = '';
      }
    }

    const frag = document.createDocumentFragment();
    for (let i = start; i < end; i++) {
      const h = list[i];
      const b = document.createElement('button');
      b.type = 'button';
      b.className =
        'hz-tile' +
        (i === hzIdx ? ' active' : '') +
        (h.t === '2' ? ' t2' : '');
      b.dataset.act = 'hz-open';
      b.dataset.i = String(i);
      const badge =
        hzType === '0' && !h.custom
          ? '<span class="ht-badge ' + (h.t === '1' ? 'b1' : 'b2') + '">' + (h.t === '1' ? '写' : '认') + '</span>'
          : '';
      b.innerHTML =
        badge +
        '<span class="ht-char">' +
        esc(h.c) +
        '</span><span class="ht-py">' +
        esc(h.py) +
        '</span>';
      frag.appendChild(b);
    }
    hzGrid.innerHTML = '';
    hzGrid.appendChild(frag);
  }

  function renderHanzi() {
    syncFilterChips();
    const list = hzList();
    if (hzIdx >= list.length) hzIdx = 0;
    if (hzIdx < 0) hzIdx = 0;

    renderPagesAndGrid(list);
    updateHanziDetail(list);
  }

  function updateHanziDetail(cachedList) {
    const list = cachedList || hzList();
    const cntEl = root.querySelector('#hzCount');
    const isSearching = Boolean(searchQuery.trim());

    if (isLoadingGrade && !isSearching && hzGrade !== 'custom') {
      if (cntEl) cntEl.textContent = '加载中...';
      if (hzDetail) {
        hzDetail.innerHTML = '<div class="hz-empty">⏳ 正在加载人教版完整生字库...</div>';
      }
      renderStroke(null);
      return;
    }

    if (loadError && !list.length) {
      if (cntEl) cntEl.textContent = '加载失败';
      if (hzDetail) {
        hzDetail.innerHTML = '<div class="hz-empty">⚠️ 字库加载失败，请检查网络后刷新重试。</div>';
      }
      renderStroke(null);
      return;
    }

    if (!list.length) {
      if (cntEl) cntEl.textContent = '共 0 字';
      if (hzDetail) {
        if (hzGrade === 6 && hzType === '2' && !isSearching) {
          hzDetail.innerHTML =
            '<div class="hz-empty">' +
              '<div>📚 人教版（统编版）六年级已学完小学 3,000 识字表，不再单独设二类字，全册均为一类会写字（上册 180 字、下册 120 字）。</div>' +
              '<button type="button" class="btn primary sm" data-act="hz-type" data-t="1" style="margin-top:8px">查看六年级一类字</button>' +
            '</div>';
        } else if (hzGrade === 'custom') {
          hzDetail.innerHTML =
            '<div class="hz-empty">✍️ 在上方输入框粘贴老师布置的生字或词语，点击「✅ 应用字单」即可开始描红、看笔顺，并同步到自动报听写！</div>';
        } else if (isSearching) {
          hzDetail.innerHTML =
            '<div class="hz-empty">🔍 没有找到匹配「' + esc(searchQuery.trim()) + '」的小学课本生字，试试输入汉字或无声调拼音（如 jing）。</div>';
        } else {
          hzDetail.innerHTML = '<div class="hz-empty">当前筛选下暂无生字。</div>';
        }
      }
      renderStroke(null);
      requestAnimationFrame(() => fitHz(true));
      return;
    }

    const h = list[hzIdx];
    const isOne = h.t === '1';
    const gradeTag = h.custom
      ? '✍️ 自定义字单'
      : (GRADE_CN[h.g] || h.g) + '年级' + (h.term || '') + '册';
    const typeTag = h.custom
      ? '自由练习'
      : isOne
        ? '一类字 · 会写'
        : '二类字 · 会认';
    const polyTag = h.poly
      ? '<span class="hz-tag poly">🔵 课本多音字' + (h.pyAll ? ' · ' + esc(h.pyAll) : '') + '</span>'
      : '';

    hzDetail.innerHTML =
      '<div class="hz-tags">' +
        '<span class="hz-tag">' + esc(gradeTag) + '</span>' +
        '<span class="hz-tag' + (isOne ? '' : ' type2') + '">' + esc(typeTag) + '</span>' +
        polyTag +
      '</div>' +
      '<div class="hz-big">' + esc(h.c) + '</div>' +
      '<div class="hz-info">' +
        '<div class="hz-py">' + esc(h.py) + '</div>' +
        '<div class="hz-wordlabel">常用组词（点词语听发音）</div>' +
        '<div class="hz-words">' +
          h.words
            .map((w) => '<button type="button" class="hz-word-chip" data-act="hz-word" data-w="' + esc(w) + '">' + esc(w) + '</button>')
            .join('') +
        '</div>' +
        '<div class="hz-actions"><button type="button" class="btn primary" data-act="hz-say">🔊 读一读</button></div>' +
      '</div>';

    if (cntEl) {
      const scopeLabel = isSearching
        ? '搜索结果'
        : hzGrade === 'custom'
          ? '自定义'
          : (hzTerm === 'all' ? '全学年' : hzTerm + '册') +
            (hzType === '1' ? '一类' : hzType === '2' ? '二类' : '');
      cntEl.textContent = scopeLabel + ' ' + list.length + ' 字 · 第 ' + (hzIdx + 1) + ' 个';
    }

    // Update active tile highlight or switch page if needed
    const expectedPage = Math.floor(hzIdx / PAGE_SIZE);
    const activeTile = hzGrid ? hzGrid.querySelector('.hz-tile.active') : null;
    const targetTile = hzGrid ? hzGrid.querySelector('.hz-tile[data-i="' + hzIdx + '"]') : null;
    if (targetTile) {
      if (activeTile && activeTile !== targetTile) activeTile.classList.remove('active');
      targetTile.classList.add('active');
    } else if (list.length > PAGE_SIZE || !hzGrid?.children.length) {
      renderPagesAndGrid(list);
    }
    if (hzPages && !hzPages.hidden) {
      hzPages.querySelectorAll('.hz-page-btn').forEach((btn) => {
        btn.classList.toggle('on', Number(btn.dataset.p) === expectedPage);
      });
    }

    renderStroke(h);
    requestAnimationFrame(() => {
      fitHz(false);
    });
  }

  /* ---------- 笔顺（按学期按需加载 2,997 字全量标准笔顺，横排分步显示） ---------- */
  let strokeRenderToken = 0;

  function drawStrokeSteps(h, strokeList) {
    const strip = root.querySelector('#hzSteps');
    const info = root.querySelector('#hzStrokeInfo');
    if (!strip) return;
    strip.innerHTML = '';

    if (!strokeList || !strokeList.length) {
      if (info) info.textContent = '';
      strip.innerHTML = '<div class="hz-stroke-loading">这个字暂时没有笔顺数据（仍可在下方田字格自由描红）</div>';
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    strokeList.forEach((p) => {
      const nums = p.match(/-?\d+(?:\.\d+)?/g) || [];
      for (let k = 0; k + 1 < nums.length; k += 2) {
        const x = +nums[k], y = +nums[k + 1];
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    });

    const n = strokeList.length;
    const avail = strip.clientWidth || 330;
    const gap = 5;
    const cap = n <= 3 ? 76 : n <= 5 ? 60 : 52;
    const fitSize = Math.floor((avail - (n - 1) * gap) / n);
    const size = Math.max(42, Math.min(cap, fitSize));
    const totalW = n * size + (n - 1) * gap;
    const overflow = totalW > avail;
    strip.style.justifyContent = overflow ? 'flex-start' : 'center';
    strip.scrollLeft = 0;
    if (info) info.textContent = '共 ' + n + ' 画' + (overflow ? ' · 可左右滑动' : '');

    strokeList.forEach((_, i) => {
      const box = document.createElement('div');
      box.className = 'hz-step';
      box.style.width = size + 'px';
      const cv = document.createElement('canvas');
      cv.width = size * dpr;
      cv.height = size * dpr;
      cv.style.width = size + 'px';
      cv.style.height = size + 'px';
      box.appendChild(cv);
      const lab = document.createElement('b');
      lab.textContent = String(i + 1);
      box.appendChild(lab);
      strip.appendChild(box);

      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pad = size * 0.08;
      const gw = Math.max(x1 - x0, 1);
      const gh = Math.max(y1 - y0, 1);
      const sc = Math.min((size - pad * 2) / gw, (size - pad * 2) / gh);
      const ox = (size - gw * sc) / 2 - x0 * sc;
      const oy = (size - gh * sc) / 2 + y1 * sc;

      strokeList.forEach((pathStr, j) => {
        if (j > i) return;
        const path = new Path2D(pathStr);
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(sc, -sc);
        ctx.fillStyle = j === i ? '#B4661B' : '#E5D6C1';
        ctx.fill(path);
        ctx.restore();
      });
    });
  }

  function renderStroke(h) {
    const strip = root.querySelector('#hzSteps');
    const info = root.querySelector('#hzStrokeInfo');
    if (!strip) return;
    const token = ++strokeRenderToken;

    if (!h) {
      if (info) info.textContent = '';
      strip.innerHTML = '';
      return;
    }

    const cached = getCachedStroke(h.c);
    if (cached) {
      drawStrokeSteps(h, cached);
      return;
    }

    if (info) info.textContent = '笔顺按需加载中...';
    strip.innerHTML = '<div class="hz-stroke-loading">正在加载标准笔顺...</div>';

    ensureStrokeForChar(h.c, h.g, h.term)
      .then((strokes) => {
        if (!mounted || token !== strokeRenderToken) return;
        drawStrokeSteps(h, strokes);
      })
      .catch(() => {
        if (!mounted || token !== strokeRenderToken) return;
        if (info) info.textContent = '';
        strip.innerHTML = '<div class="hz-stroke-loading">笔顺数据加载失败，请刷新重试</div>';
      });
  }

  function fitHz(clearInk) {
    const wrap = root.querySelector('#hzWrap');
    if (!wrap || !hzBase || !hzInk) return;
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!HZ.ctx) HZ.ctx = hzBase.getContext('2d');
    if (!HZ.ictx) HZ.ictx = hzInk.getContext('2d');
    const changed = w !== HZ.w || h !== HZ.h || dpr !== HZ.dpr;
    if (changed) {
      resizeCanvasPair(hzBase, hzInk, HZ.ctx, HZ.ictx, w, h, dpr, !clearInk && HZ.hasInk);
      HZ.w = w;
      HZ.h = h;
      HZ.dpr = dpr;
    } else if (clearInk) {
      HZ.ictx.clearRect(0, 0, w, h);
    }
    if (clearInk) HZ.hasInk = false;
    drawHzBase();
  }

  function calcHzBox(w, h) {
    const side = Math.min(h * 0.86, w * 0.72);
    return { x: (w - side) / 2, y: (h - side) / 2, side };
  }

  function isInsideHzBox(p, pad = 0) {
    const b = HZ.box;
    return (
      b.side > 0 &&
      p.x >= b.x + pad &&
      p.x <= b.x + b.side - pad &&
      p.y >= b.y + pad &&
      p.y <= b.y + b.side - pad
    );
  }

  function clampToHzBox(p, pad = 1.5) {
    const b = HZ.box;
    return {
      x: Math.max(b.x + pad, Math.min(b.x + b.side - pad, p.x)),
      y: Math.max(b.y + pad, Math.min(b.y + b.side - pad, p.y)),
    };
  }

  let outWarnTimer = null;
  function flashOutOfBoxWarn() {
    const wrap = root.querySelector('#hzWrap');
    if (!wrap) return;
    wrap.classList.add('hz-out-warn');
    clearTimeout(outWarnTimer);
    outWarnTimer = setTimeout(() => {
      wrap.classList.remove('hz-out-warn');
    }, 520);
  }

  function drawHzBase() {
    if (!HZ.ctx) return;
    const ctx = HZ.ctx, w = HZ.w, h = HZ.h;
    ctx.clearRect(0, 0, w, h);

    const box = calcHzBox(w, h);
    HZ.box = box;
    const { x, y, side } = box;

    // 框外柔和底色，明确区分可写区域与不可写边距
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, w, h);

    // 红框田字格内部纯白书写区
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, side, side);

    // 田字格中心红色虚线
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = 'rgba(224, 90, 71, 0.36)';
    ctx.beginPath(); ctx.moveTo(x + side / 2, y); ctx.lineTo(x + side / 2, y + side); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + side / 2); ctx.lineTo(x + side, y + side / 2); ctx.stroke();
    ctx.restore();

    // 标准小学红框田字格外框
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#E05A47';
    ctx.strokeRect(x, y, side, side);

    const cur = hzList()[hzIdx];
    if (!cur) return;
    const fs = side * 0.8;
    ctx.font = '600 ' + fs + 'px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2.5, side * 0.014);
    ctx.strokeStyle = '#E6D5BE';
    ctx.strokeText(cur.c, w / 2, h / 2);
  }

  function clearHzInk() {
    if (HZ.ictx) HZ.ictx.clearRect(0, 0, HZ.w, HZ.h);
    HZ.hasInk = false;
  }

  function withHzBoxClip(drawFn) {
    const b = HZ.box;
    if (!HZ.ictx || b.side <= 0) return;
    const inset = 1.5;
    HZ.ictx.save();
    HZ.ictx.beginPath();
    HZ.ictx.rect(b.x + inset, b.y + inset, b.side - inset * 2, b.side - inset * 2);
    HZ.ictx.clip();
    drawFn(HZ.ictx);
    HZ.ictx.restore();
  }

  // Pointer drawing strictly inside red Tianzige box (cannot escape outside)
  let down = false;
  let last = null;
  let leftBox = false;
  const getPos = (e) => {
    const r = hzInk.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const strokeWidthFor = (e) => {
    const side = HZ.box.side || Math.min(HZ.w, HZ.h);
    const baseW = Math.max(5.5, Math.min(11, side * 0.056));
    return e.pointerType === 'pen' ? baseW * 0.78 : baseW;
  };
  const onTouchMove = (e) => e.preventDefault();
  const onPointerDown = (e) => {
    if (!HZ.ictx) return;
    const p = getPos(e);
    if (!isInsideHzBox(p, 1.5)) {
      flashOutOfBoxWarn();
      return;
    }
    e.preventDefault();
    down = true;
    leftBox = false;
    HZ.hasInk = true;
    last = p;
    try { hzInk.setPointerCapture(e.pointerId); } catch {}
    const lw = strokeWidthFor(e);
    withHzBoxClip((ctx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, lw / 2, 0, Math.PI * 2);
      ctx.fillStyle = '#D98A4E';
      ctx.fill();
    });
  };
  const onPointerMove = (e) => {
    if (!down) return;
    e.preventDefault();
    const p = getPos(e);
    const inside = isInsideHzBox(p, 1.5);
    if (!inside) {
      if (!leftBox && last) {
        // 笔触刚滑出红框：仅补画到红框内缘即停笔，绝不越界
        const edge = clampToHzBox(p, 1.5);
        const lw = strokeWidthFor(e);
        withHzBoxClip((ctx) => {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.lineWidth = lw;
          ctx.strokeStyle = '#D98A4E';
          ctx.beginPath();
          ctx.moveTo(last.x, last.y);
          ctx.lineTo(edge.x, edge.y);
          ctx.stroke();
        });
        flashOutOfBoxWarn();
      }
      leftBox = true;
      last = null;
      return;
    }
    if (leftBox || !last) {
      // 从框外重新滑回红框内时另起新笔段，不连线穿框
      leftBox = false;
      last = p;
      return;
    }
    const lw = strokeWidthFor(e);
    withHzBoxClip((ctx) => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = lw;
      ctx.strokeStyle = '#D98A4E';
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    });
    last = p;
  };
  const onPointerEnd = () => {
    down = false;
    last = null;
    leftBox = false;
  };

  if (hzInk) {
    hzInk.addEventListener('touchmove', onTouchMove, { passive: false });
    hzInk.addEventListener('pointerdown', onPointerDown);
    hzInk.addEventListener('pointermove', onPointerMove);
    hzInk.addEventListener('pointerup', onPointerEnd);
    hzInk.addEventListener('pointercancel', onPointerEnd);
    hzInk.addEventListener('pointerleave', onPointerEnd);
  }

  function switchToGrade(grade) {
    const seq = ++loadSeq;
    hzGrade = grade;
    hzIdx = 0;
    searchQuery = '';
    if (hzSearch) hzSearch.value = '';
    loadError = '';

    if (grade === 'custom') {
      isLoadingGrade = false;
      if (!hanziIndex) {
        loadHanziIndex()
          .then((idx) => {
            if (!mounted) return;
            hanziIndex = idx;
            rebuildCustomList();
            if (hzGrade === 'custom') renderHanzi();
          })
          .catch(() => {});
      }
      rebuildCustomList();
      renderHanzi();
      clearHzInk();
      requestAnimationFrame(() => fitHz(true));
      return;
    }

    const cached = getCachedGradeHanzi(grade);
    if (cached) {
      currentGradeList = cached;
      isLoadingGrade = false;
      renderHanzi();
      clearHzInk();
      requestAnimationFrame(() => fitHz(true));
    } else {
      currentGradeList = [];
      isLoadingGrade = true;
      renderHanzi();
      clearHzInk();
      loadGradeHanzi(grade)
        .then((list) => {
          if (!mounted || seq !== loadSeq) return;
          currentGradeList = list;
          isLoadingGrade = false;
          renderHanzi();
          requestAnimationFrame(() => fitHz(true));
        })
        .catch(() => {
          if (!mounted || seq !== loadSeq) return;
          isLoadingGrade = false;
          loadError = 'load-failed';
          renderHanzi();
        });
    }

    // 预加载当前学期笔顺包（静默缓存）
    const prefTerm = hzTerm === '下' ? '下' : '上';
    loadTermStrokes(grade, prefTerm).catch(() => {});
  }

  let searchTimer = null;
  const onSearchInput = () => {
    searchQuery = hzSearch ? hzSearch.value : '';
    hzIdx = 0;
    if (searchQuery.trim() && !hanziIndex) {
      syncFilterChips();
      loadHanziIndex()
        .then((idx) => {
          if (!mounted) return;
          hanziIndex = idx;
          renderHanzi();
          clearHzInk();
          requestAnimationFrame(() => fitHz(true));
        })
        .catch(() => {});
      return;
    }
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (!mounted) return;
      renderHanzi();
      clearHzInk();
      requestAnimationFrame(() => fitHz(true));
    }, 80);
  };
  if (hzSearch) {
    hzSearch.addEventListener('input', onSearchInput);
  }

  const onClick = (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;

    switch (act) {
      case 'hz-grade': {
        const raw = t.dataset.g;
        if (raw === 'custom') switchToGrade('custom');
        else switchToGrade(parseInt(raw, 10) || 2);
        break;
      }
      case 'hz-term': {
        hzTerm = t.dataset.term || '上';
        hzIdx = 0;
        renderHanzi();
        clearHzInk();
        requestAnimationFrame(() => fitHz(true));
        if (typeof hzGrade === 'number' && (hzTerm === '上' || hzTerm === '下')) {
          loadTermStrokes(hzGrade, hzTerm).catch(() => {});
        }
        break;
      }
      case 'hz-type': {
        hzType = t.dataset.t || '0';
        hzIdx = 0;
        renderHanzi();
        clearHzInk();
        requestAnimationFrame(() => fitHz(true));
        break;
      }
      case 'hz-search-clear': {
        searchQuery = '';
        if (hzSearch) hzSearch.value = '';
        hzIdx = 0;
        renderHanzi();
        clearHzInk();
        requestAnimationFrame(() => fitHz(true));
        break;
      }
      case 'hz-custom-apply': {
        customText = hzCustomInput ? hzCustomInput.value.trim() : '';
        saveCustomHanziText(customText);
        window.dispatchEvent(new CustomEvent('hi-custom-hanzi-changed', { detail: customText }));
        hzIdx = 0;
        if (!hanziIndex) {
          loadHanziIndex()
            .then((idx) => {
              if (!mounted) return;
              hanziIndex = idx;
              rebuildCustomList();
              renderHanzi();
              clearHzInk();
              requestAnimationFrame(() => fitHz(true));
            })
            .catch(() => {
              rebuildCustomList();
              renderHanzi();
            });
        } else {
          rebuildCustomList();
          renderHanzi();
          clearHzInk();
          requestAnimationFrame(() => fitHz(true));
        }
        break;
      }
      case 'hz-custom-demo': {
        if (hzCustomInput) hzCustomInput.value = CUSTOM_DEMO;
        customText = CUSTOM_DEMO;
        saveCustomHanziText(customText);
        window.dispatchEvent(new CustomEvent('hi-custom-hanzi-changed', { detail: customText }));
        hzIdx = 0;
        rebuildCustomList();
        renderHanzi();
        clearHzInk();
        requestAnimationFrame(() => fitHz(true));
        break;
      }
      case 'hz-custom-clear': {
        if (hzCustomInput) hzCustomInput.value = '';
        customText = '';
        saveCustomHanziText('');
        window.dispatchEvent(new CustomEvent('hi-custom-hanzi-changed', { detail: '' }));
        hzIdx = 0;
        rebuildCustomList();
        renderHanzi();
        clearHzInk();
        requestAnimationFrame(() => fitHz(true));
        break;
      }
      case 'hz-page': {
        const p = parseInt(t.dataset.p, 10) || 0;
        const list = hzList();
        hzIdx = Math.min(list.length - 1, p * PAGE_SIZE);
        renderPagesAndGrid(list);
        updateHanziDetail(list);
        clearHzInk();
        requestAnimationFrame(() => fitHz(true));
        break;
      }
      case 'hz-open': {
        const list = hzList();
        hzIdx = parseInt(t.dataset.i, 10) || 0;
        updateHanziDetail(list);
        clearHzInk();
        requestAnimationFrame(() => fitHz(true));
        scrollCardIntoView(hzDetail);
        const h = list[hzIdx];
        if (h) speakZh(h.c + '，' + h.words.join('，'), 0.85);
        break;
      }
      case 'hz-say': {
        const h = hzList()[hzIdx];
        if (h) speakZh(h.c + '，' + h.words.join('，'), 0.85);
        break;
      }
      case 'hz-prev': {
        const list = hzList();
        if (!list.length) break;
        hzIdx = (hzIdx - 1 + list.length) % list.length;
        updateHanziDetail(list);
        clearHzInk();
        requestAnimationFrame(() => fitHz(true));
        break;
      }
      case 'hz-next': {
        const list = hzList();
        if (!list.length) break;
        hzIdx = (hzIdx + 1) % list.length;
        updateHanziDetail(list);
        clearHzInk();
        requestAnimationFrame(() => fitHz(true));
        break;
      }
      case 'hz-word': {
        if (t.dataset.w) speakZh(t.dataset.w, 0.85);
        break;
      }
      case 'hz-clear': {
        clearHzInk();
        break;
      }
    }
  };
  root.addEventListener('click', onClick);

  let rzTimer = null;
  const relayout = () => {
    const cur = hzList()[hzIdx];
    if (cur) renderStroke(cur);
    fitHz(false);
  };
  const onResize = () => {
    clearTimeout(rzTimer);
    rzTimer = setTimeout(relayout, 180);
  };
  const onOrient = () => {
    setTimeout(relayout, 320);
    setTimeout(relayout, 680);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onOrient);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', onResize);
  }

  // 启动：立即加载二年级字库 + 二年级上册笔顺
  switchToGrade(2);

  return () => {
    mounted = false;
    clearTimeout(rzTimer);
    clearTimeout(searchTimer);
    clearTimeout(outWarnTimer);
    root.removeEventListener('click', onClick);
    if (hzSearch) hzSearch.removeEventListener('input', onSearchInput);
    if (hzInk) {
      hzInk.removeEventListener('touchmove', onTouchMove);
      hzInk.removeEventListener('pointerdown', onPointerDown);
      hzInk.removeEventListener('pointermove', onPointerMove);
      hzInk.removeEventListener('pointerup', onPointerEnd);
      hzInk.removeEventListener('pointercancel', onPointerEnd);
      hzInk.removeEventListener('pointerleave', onPointerEnd);
    }
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onOrient);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', onResize);
    }
  };
}
