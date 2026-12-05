import { addStars } from '../../core/stars';
import { beep, confetti } from '../../core/sfx';
import { speakSeq, stopAllSpeech } from '../../core/speech';
import { clearAppTimers, onClearTimers, scheduleTask } from '../../core/timers';
import { resizeCanvasPair, shuffle } from '../../core/dom';
import { recordEvent, recordWrong } from '../../core/telemetry';

/* ===================== 数据 ===================== */
const DATA = [
  {u:'A',l:'a',word:'Apple',zh:'苹果',emoji:'🍎',ipa:'/eɪ/'},
  {u:'B',l:'b',word:'Bear',zh:'小熊',emoji:'🐻',ipa:'/biː/'},
  {u:'C',l:'c',word:'Cat',zh:'小猫',emoji:'🐱',ipa:'/siː/'},
  {u:'D',l:'d',word:'Dog',zh:'小狗',emoji:'🐶',ipa:'/diː/'},
  {u:'E',l:'e',word:'Elephant',zh:'大象',emoji:'🐘',ipa:'/iː/'},
  {u:'F',l:'f',word:'Fish',zh:'小鱼',emoji:'🐟',ipa:'/ef/'},
  {u:'G',l:'g',word:'Giraffe',zh:'长颈鹿',emoji:'🦒',ipa:'/dʒiː/'},
  {u:'H',l:'h',word:'Hat',zh:'帽子',emoji:'🎩',ipa:'/eɪtʃ/'},
  {u:'I',l:'i',word:'Ice cream',zh:'冰淇淋',emoji:'🍦',ipa:'/aɪ/'},
  {u:'J',l:'j',word:'Juice',zh:'果汁',emoji:'🧃',ipa:'/dʒeɪ/'},
  {u:'K',l:'k',word:'Kite',zh:'风筝',emoji:'🪁',ipa:'/keɪ/'},
  {u:'L',l:'l',word:'Lion',zh:'狮子',emoji:'🦁',ipa:'/el/'},
  {u:'M',l:'m',word:'Monkey',zh:'猴子',emoji:'🐵',ipa:'/em/'},
  {u:'N',l:'n',word:'Nest',zh:'鸟窝',emoji:'🪺',ipa:'/en/'},
  {u:'O',l:'o',word:'Orange',zh:'橙子',emoji:'🍊',ipa:'/oʊ/'},
  {u:'P',l:'p',word:'Pig',zh:'小猪',emoji:'🐷',ipa:'/piː/'},
  {u:'Q',l:'q',word:'Queen',zh:'女王',emoji:'👑',ipa:'/kjuː/'},
  {u:'R',l:'r',word:'Rabbit',zh:'兔子',emoji:'🐰',ipa:'/ɑːr/'},
  {u:'S',l:'s',word:'Sun',zh:'太阳',emoji:'☀️',ipa:'/es/'},
  {u:'T',l:'t',word:'Tiger',zh:'老虎',emoji:'🐯',ipa:'/tiː/'},
  {u:'U',l:'u',word:'Umbrella',zh:'雨伞',emoji:'☂️',ipa:'/juː/'},
  {u:'V',l:'v',word:'Violin',zh:'小提琴',emoji:'🎻',ipa:'/viː/'},
  {u:'W',l:'w',word:'Watermelon',zh:'西瓜',emoji:'🍉',ipa:'/ˈdʌbəljuː/'},
  {u:'X',l:'x',word:'Xylophone',zh:'木琴',emoji:'🎹',ipa:'/eks/'},
  {u:'Y',l:'y',word:'Yo-yo',zh:'悠悠球',emoji:'🪀',ipa:'/waɪ/'},
  {u:'Z',l:'z',word:'Zebra',zh:'斑马',emoji:'🦓',ipa:'/ziː/'}
];
const COLORS = ['#FF7A7A','#FFA94D','#F5B71E','#3FBFB2','#4DA8F5','#9B7BEA'];
const TINTS  = ['#FFE9E9','#FFF1DF','#FFF8D9','#E1F8F5','#E3F1FE','#F1EBFF'];


const SAY = {
  A:'ay', B:'bee', C:'see', D:'dee', E:'ee', F:'eff', G:'gee', H:'aitch',
  I:'eye', J:'jay', K:'kay', L:'ell', M:'em', N:'en', O:'oh', P:'pee',
  Q:'cue', R:'are', S:'ess', T:'tee', U:'you', V:'vee', W:'double you',
  X:'ex', Y:'why', Z:'zee'
};

function sayLetter(i, withWord){
  const d = DATA[i];
  if (withWord) speakSeq([{ text: SAY[d.u], rate: 0.85 }, { text: d.word, rate: 0.9 }]);
  else speakSeq([{ text: SAY[d.u], rate: 0.85 }]);
}
function sayWord(i){
  speakSeq([{ text: DATA[i].word, rate: 0.9 }]);
}
function sayAlphabet(){
  speakSeq([{ text: DATA.map(d => SAY[d.u]).join(', '), rate: 0.95 }]);
}


export function mount(root) {
  const state = {
    letter: 0,
    traceIdx: 0,
    showGuide: true,
    view: 'learn',
  };

/* ===================== 视图切换 ===================== */
const views = {
  learn: document.getElementById('view-learn'),
  trace: document.getElementById('view-trace'),
  listen: document.getElementById('view-listen'),
  match: document.getElementById('view-match'),
  quiz: document.getElementById('view-quiz')
};
const tabs = document.getElementById('tabs');

function setView(name){
  stopAllSpeech();
  clearAppTimers();
  state.view = name;
  Object.keys(views).forEach(k => views[k].classList.toggle('active', k === name));
  Array.from(tabs.children).forEach(b => {
    const on = b.dataset.view === name;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  if (name === 'trace'){
    requestAnimationFrame(() => { fitCanvases(false); });
  }
  if (name === 'listen'){
    if (!L.started){ L.started = true; startListen(1); }
    else if (L.pendingNext){ L.pendingNext = false; startListen(1); }
  }
  if (name === 'match' && !M.started){ M.started = true; startMatch(); }
  if (name === 'quiz'){
    if (!T.started && !T.done){ quizIntro(); }
    else if (T.started && !T.done && T.locked){ T.locked = false; renderQuiz(); }
  }
}

/* ===================== 学一学 ===================== */
const stageEl = document.getElementById('learnStage');
const gridEl = document.getElementById('alphaGrid');

DATA.forEach((d, i) => {
  const b = document.createElement('button');
  b.className = 'tile';
  b.dataset.act = 'letter';
  b.dataset.i = i;
  b.style.setProperty('--c', COLORS[i % 6]);
  b.setAttribute('aria-label', d.u + ' ' + d.word);
  b.innerHTML = '<span class="tu">' + d.u + '</span><span class="tl">' + d.l + '</span>';
  gridEl.appendChild(b);
});

function renderLearn(){
  const d = DATA[state.letter];
  const c = COLORS[state.letter % 6];
  const t = TINTS[state.letter % 6];
  stageEl.style.background = 'linear-gradient(135deg,' + t + ' 0%, #ffffff 72%)';
  stageEl.innerHTML =
    '<div class="stage-letter" style="color:' + c + '">' +
      '<span class="sl-up">' + d.u + '</span><span class="sl-low">' + d.l + '</span>' +
    '</div>' +
    '<div class="stage-detail">' +
      '<div class="emoji">' + d.emoji + '</div>' +
      '<div class="word">' + d.word + '</div>' +
      '<div class="zh">' + d.zh + '　·　美式读音 <span class="ipa">' + d.ipa + '</span></div>' +
      '<div class="row">' +
        '<button class="btn primary" data-act="speak-letter">🔊 读一读</button>' +
        '<button class="btn ghost" data-act="go-trace">✍️ 描一描</button>' +
      '</div>' +
    '</div>';
  Array.from(gridEl.children).forEach((b, i) => {
    b.classList.toggle('active', i === state.letter);
  });
}

/* ===================== 描一描 ===================== */
const baseCanvas = document.getElementById('baseCanvas');
const inkCanvas  = document.getElementById('inkCanvas');
const bctx = baseCanvas.getContext('2d');
const ictx = inkCanvas.getContext('2d');
const traceName = document.getElementById('traceName');
const traceWord = document.getElementById('traceWord');
let traceSize = { w: 0, h: 0, dpr: 0 };
let traceHasInk = false, traceLocked = false;

function fitCanvases(clearInk){
  const wrap = document.getElementById('canvasWrap');
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const changed = w !== traceSize.w || h !== traceSize.h || dpr !== traceSize.dpr;
  if (changed){
    resizeCanvasPair(baseCanvas, inkCanvas, bctx, ictx, w, h, dpr, !clearInk && traceHasInk);
    traceSize = { w, h, dpr };
  } else if (clearInk){
    ictx.clearRect(0, 0, w, h);
  }
  if (clearInk){
    traceHasInk = false;
    const msg = document.getElementById('traceMsg');
    if (msg) msg.textContent = '';
  }
  drawBase();
}

function letterFont(size){
  return "700 " + size + "px 'Andika','Century Gothic','PingFang SC','Helvetica Neue',Arial,sans-serif";
}

let traceBox = { x: 14, y: 12, w: 0, h: 0 };
let traceWarnTimer = null;

function isInsideTraceBox(p, pad = 2){
  if (!traceBox.w || !traceBox.h) return true;
  return (
    p.x >= traceBox.x + pad &&
    p.x <= traceBox.x + traceBox.w - pad &&
    p.y >= traceBox.y + pad &&
    p.y <= traceBox.y + traceBox.h - pad
  );
}

function clampToTraceBox(p, pad = 2){
  if (!traceBox.w || !traceBox.h) return p;
  return {
    x: Math.max(traceBox.x + pad, Math.min(traceBox.x + traceBox.w - pad, p.x)),
    y: Math.max(traceBox.y + pad, Math.min(traceBox.y + traceBox.h - pad, p.y)),
  };
}

function withTraceBoxClip(fn){
  ictx.save();
  if (traceBox.w && traceBox.h){
    ictx.beginPath();
    ictx.rect(traceBox.x, traceBox.y, traceBox.w, traceBox.h);
    ictx.clip();
  }
  fn(ictx);
  ictx.restore();
}

function flashTraceOutWarn(){
  const msg = document.getElementById('traceMsg');
  if (!msg) return;
  msg.textContent = '✏️ 请在四线三格字母框内描红哦～';
  clearTimeout(traceWarnTimer);
  traceWarnTimer = setTimeout(() => {
    if (msg.textContent === '✏️ 请在四线三格字母框内描红哦～') msg.textContent = '';
  }, 1500);
}

function drawBase(){
  const wrap = document.getElementById('canvasWrap');
  const w = wrap.clientWidth;
  const h = wrap.clientHeight;
  if (!w || !h) return;
  bctx.clearRect(0, 0, w, h);

  const L1 = h * 0.15;
  const L2 = h * 0.39;
  const L3 = h * 0.78;
  const L4 = h * 0.955;
  bctx.lineWidth = 1.6;
  bctx.strokeStyle = '#dfe9f7';
  [L1, L3, L4].forEach(y => {
    bctx.beginPath(); bctx.moveTo(14, y); bctx.lineTo(w - 14, y); bctx.stroke();
  });
  bctx.setLineDash([9, 8]);
  bctx.strokeStyle = '#eaf1fc';
  bctx.beginPath(); bctx.moveTo(14, L2); bctx.lineTo(w - 14, L2); bctx.stroke();
  bctx.setLineDash([]);

  const d = DATA[state.traceIdx];
  bctx.textAlign = 'center';
  bctx.textBaseline = 'alphabetic';

  let fs = (L3 - L1) / 0.72;
  const gap = 0.14;
  const fitW = w * 0.84;

  function pairWidth(size){
    bctx.font = letterFont(size);
    return bctx.measureText(d.u).width + bctx.measureText(d.l).width + size * gap;
  }
  let total = pairWidth(fs);
  if (total > fitW){
    fs = fs * fitW / total;
    total = pairWidth(fs);
  }
  bctx.font = letterFont(fs);
  const uw = bctx.measureText(d.u).width;
  const lw = bctx.measureText(d.l).width;
  const gapPx = fs * gap;
  const startX = (w - (uw + gapPx + lw)) / 2;
  const xU = startX + uw / 2;
  const xL = startX + uw + gapPx + lw / 2;

  // 划定四线三格内的字母书写框（左右略留呼吸边距，禁止满屏乱画）
  const padX = Math.max(18, fs * 0.18);
  const bx = Math.max(14, startX - padX);
  const bw = Math.min(w - 28, (uw + gapPx + lw) + padX * 2);
  const by = Math.max(8, L1 - 10);
  const bh = Math.min(h - by - 6, (L4 - L1) + 18);
  traceBox = { x: bx, y: by, w: bw, h: bh };

  bctx.save();
  bctx.setLineDash([7, 6]);
  bctx.lineWidth = 1.6;
  bctx.strokeStyle = 'rgba(184, 197, 220, 0.85)';
  bctx.strokeRect(bx, by, bw, bh);
  bctx.restore();

  if (!state.showGuide) return;

  // 使用正规字帖单层实心浅色临摹底字，彻底消除 strokeText 双边虚线造成的重影
  bctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
  bctx.fillText(d.u, xU, L3);
  bctx.fillStyle = 'rgba(167, 139, 250, 0.32)';
  bctx.fillText(d.l, xL, L3);
}

if (document.fonts && document.fonts.ready){
  document.fonts.ready.then(() => {
    if (views.trace && views.trace.classList.contains('active')) drawBase();
  });
}

function renderTrace(){
  const d = DATA[state.traceIdx];
  traceName.textContent = d.u + ' ' + d.l;
  const tag = document.querySelector('#view-trace .trace-tag');
  if (tag) tag.textContent = '✏️ 大写 ' + d.u + ' 和小写 ' + d.l + ' 一起描';
  traceWord.textContent = d.u + ' · ' + d.word + ' ' + d.zh;
  document.getElementById('guideBtn').style.opacity = state.showGuide ? 1 : 0.55;
  if (views.trace.classList.contains('active')) drawBase();
}

/* 画笔（限制在四线三格字母框内，越界自动截断并轻提示） */
let drawing = false;
let leftTraceBox = false;
let lastPt = null;
function ptFrom(e){
  const r = inkCanvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function traceLineWidth(e){
  const baseW = Math.max(8, inkCanvas.getBoundingClientRect().width * 0.032);
  return e.pointerType === 'pen' ? baseW * 0.8 : baseW;
}
inkCanvas.addEventListener('touchmove', e => { e.preventDefault(); }, { passive: false });
inkCanvas.addEventListener('pointerdown', e => {
  const p = ptFrom(e);
  if (!isInsideTraceBox(p, 2)){
    flashTraceOutWarn();
    return;
  }
  e.preventDefault();
  drawing = true;
  leftTraceBox = false;
  traceHasInk = true;
  const msg = document.getElementById('traceMsg');
  if (msg) msg.textContent = '';
  lastPt = p;
  if (inkCanvas.setPointerCapture) { try { inkCanvas.setPointerCapture(e.pointerId); } catch (err) {} }
  const lw = traceLineWidth(e);
  withTraceBoxClip((ctx) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, lw / 2, 0, Math.PI * 2);
    ctx.fillStyle = COLORS[state.traceIdx % 6];
    ctx.fill();
  });
});
inkCanvas.addEventListener('pointermove', e => {
  if (!drawing) return;
  e.preventDefault();
  const p = ptFrom(e);
  if (!isInsideTraceBox(p, 2)){
    if (!leftTraceBox && lastPt){
      const edge = clampToTraceBox(p, 2);
      const lw = traceLineWidth(e);
      withTraceBoxClip((ctx) => {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = lw;
        ctx.strokeStyle = COLORS[state.traceIdx % 6];
        ctx.beginPath();
        ctx.moveTo(lastPt.x, lastPt.y);
        ctx.lineTo(edge.x, edge.y);
        ctx.stroke();
      });
      flashTraceOutWarn();
    }
    leftTraceBox = true;
    lastPt = null;
    return;
  }
  if (leftTraceBox || !lastPt){
    leftTraceBox = false;
    lastPt = p;
    return;
  }
  const lw = traceLineWidth(e);
  withTraceBoxClip((ctx) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = lw;
    ctx.strokeStyle = COLORS[state.traceIdx % 6];
    ctx.beginPath();
    ctx.moveTo(lastPt.x, lastPt.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  });
  lastPt = p;
});
['pointerup','pointercancel','pointerleave'].forEach(ev => {
  inkCanvas.addEventListener(ev, () => { drawing = false; leftTraceBox = false; lastPt = null; });
});

/* ===================== 听一听 ===================== */
const listenOptions = document.getElementById('listenOptions');
const listenFeedback = document.getElementById('listenFeedback');
const streakNum = document.getElementById('streakNum');
const listenRoundEl = document.getElementById('listenRound');

const L = { target: -1, locked: false, pendingNext: false, streak: 0, round: 0, started: false };

function startListen(incr){
  if (incr) L.round += 1;
  L.target = Math.floor(Math.random() * 26);
  L.locked = false;
  L.pendingNext = false;
  const pool = new Set([L.target]);
  while (pool.size < 4) pool.add(Math.floor(Math.random() * 26));
  const opts = shuffle(Array.from(pool));

  listenOptions.innerHTML = '';
  opts.forEach(i => {
    const b = document.createElement('button');
    b.className = 'option';
    b.dataset.act = 'listen-choose';
    b.dataset.i = i;
    b.textContent = DATA[i].u;
    b.setAttribute('aria-label', '字母 ' + DATA[i].u);
    listenOptions.appendChild(b);
  });
  listenFeedback.textContent = '';
  listenRoundEl.textContent = '第 ' + L.round + ' 题';
  sayLetter(L.target);
}

function onListenChoose(btn){
  if (L.locked) return;
  const i = parseInt(btn.dataset.i, 10);
  if (i === L.target){
    L.locked = true;
    L.pendingNext = true;
    btn.classList.add('right');
    L.streak += 1;
    streakNum.textContent = L.streak;
    listenFeedback.textContent = '✅ 太棒了！这就是 ' + DATA[i].u + '（' + DATA[i].word + '）';
    beep('ok');
    addStars(2);
    confetti(22);
    scheduleTask(() => sayWord(i), 600);
    scheduleTask(() => startListen(1), 2000);
  } else {
    btn.classList.add('wrong');
    btn.disabled = true;
    L.streak = 0;
    streakNum.textContent = 0;
    listenFeedback.textContent = '😊 不是这个，再听一听';
    beep('no');
    scheduleTask(() => {
      listenFeedback.textContent = '再听一听，注意开头的音哦';
      sayLetter(L.target);
    }, 380);
  }
}

/* ===================== 配一配 ===================== */
const matchGrid = document.getElementById('matchGrid');
const matchMsg = document.getElementById('matchMsg');
const M = { selected: [], matched: 0, locked: false, started: false, done: false };

function startMatch(){
  M.selected = [];
  M.matched = 0;
  M.locked = false;
  M.done = false;
  matchMsg.textContent = '';
  const picks = shuffle(DATA.map((d, i) => i)).slice(0, 6);
  const tiles = [];
  picks.forEach(i => {
    tiles.push({ i: i, c: 'upper' });
    tiles.push({ i: i, c: 'lower' });
  });
  const mixed = shuffle(tiles);

  matchGrid.innerHTML = '';
  mixed.forEach(t => {
    const el = document.createElement('button');
    el.className = 'mtile';
    el.dataset.act = 'match-tile';
    el.dataset.i = t.i;
    el.dataset.c = t.c;
    el.textContent = t.c === 'upper' ? DATA[t.i].u : DATA[t.i].l;
    matchGrid.appendChild(el);
  });
}

function onMatchTile(el){
  if (M.locked || M.done) return;
  if (el.classList.contains('matched')) return;
  const idx = M.selected.indexOf(el);
  if (idx >= 0){
    el.classList.remove('pending');
    M.selected.splice(idx, 1);
    return;
  }
  if (M.selected.length >= 2) return;
  el.classList.add('pending');
  M.selected.push(el);
  beep('ok');

  if (M.selected.length === 2){
    const a = M.selected[0];
    const b = M.selected[1];
    const same = a.dataset.i === b.dataset.i && a.dataset.c !== b.dataset.c;
    const t = parseInt(a.dataset.i, 10);
    if (same){
      M.selected = [];
      a.classList.remove('pending');
      b.classList.remove('pending');
      a.classList.add('matched');
      b.classList.add('matched');
      M.matched += 1;
      addStars(1);
      confetti(18);
      matchMsg.textContent = '✅ ' + DATA[t].u + ' ' + DATA[t].l + ' 配对成功！';
      sayWord(t);
      if (M.matched === 6){
        M.done = true;
        addStars(4);
        confetti(50);
        matchMsg.textContent = '🎉 全部配对成功！你太厉害了，再点“换一局”挑战新字母吧';
      }
    } else {
      M.locked = true;
      a.classList.add('bad');
      b.classList.add('bad');
      matchMsg.textContent = '🤔 再看看，它们不是一对哦';
      beep('no');
      scheduleTask(() => {
        a.classList.remove('pending', 'bad');
        b.classList.remove('pending', 'bad');
        M.selected = [];
        M.locked = false;
      }, 700);
    }
  }
}


/* ===================== 测一测 ===================== */
const quizStage = document.getElementById('quizStage');
const quizIdxEl = document.getElementById('quizIdx');
const quizScoreEl = document.getElementById('quizScore');
const quizBarFill = document.getElementById('quizBarFill');
const QUIZ_LEN = 10;
const T = { list: [], idx: 0, score: 0, wrong: [], locked: false, done: false, started: false };
let bestScore = 0;
try { bestScore = parseInt(localStorage.getItem('abc-best') || '0', 10) || 0; } catch (e) {}

function quizIntro(){
  T.started = false; T.done = false; T.locked = false;
  quizIdxEl.textContent = '共 ' + QUIZ_LEN + ' 题';
  quizScoreEl.textContent = '0';
  quizBarFill.style.width = '0%';
  quizStage.innerHTML =
    '<div class="result-emoji">📝</div>' +
    '<div class="result-title">字母小测试</div>' +
    '<div class="result-msg">一共 10 道题，考考你：<br>听读音选字母 · 大写找小写 · 看图猜首字母 · 听音默写</div>' +
    '<div class="btn-row"><button class="btn primary" data-act="quiz-start">开始测试</button></div>' +
    (bestScore ? '<div class="quiz-best">最好成绩 ' + bestScore + ' / ' + QUIZ_LEN + '</div>' : '');
}

function makeOptions(ans){
  const set = new Set([ans]);
  while (set.size < 4) set.add(Math.floor(Math.random() * 26));
  return shuffle(Array.from(set));
}

function startQuiz(){
  T.idx = 0; T.score = 0; T.wrong = []; T.locked = false; T.done = false; T.started = true;
  const types = ['listen','lower','picture','write','listen','lower','picture','write','listen','lower'];
  const mixedTypes = shuffle(types);
  const letters = shuffle(DATA.map((d, i) => i)).slice(0, QUIZ_LEN);
  T.list = letters.map((letter, k) => ({
    letter: letter,
    type: mixedTypes[k],
    options: makeOptions(letter)
  }));
  quizScoreEl.textContent = '0';
  renderQuiz();
}

function renderQuiz(){
  if (!T.started || T.done) return;
  if (T.idx >= QUIZ_LEN){ finishQuiz(); return; }
  const q = T.list[T.idx];
  const d = DATA[q.letter];
  quizIdxEl.textContent = '第 ' + (T.idx + 1) + ' / ' + QUIZ_LEN + ' 题';
  quizBarFill.style.width = (T.idx / QUIZ_LEN * 100) + '%';
  quizScoreEl.textContent = T.score;

  let head = '';
  if (q.type === 'listen'){
    head = '<button class="speaker quiz-speaker" data-act="quiz-play" aria-label="播放字母读音">🔊</button>' +
           '<div class="quiz-q">听一听，这个字母是？</div>' +
           '<div class="quiz-sub">点喇叭可以再听一次</div>';
  } else if (q.type === 'lower'){
    head = '<div class="quiz-big" style="color:' + COLORS[q.letter % 6] + '">' + d.u + '</div>' +
           '<div class="quiz-q">它的小写字母是哪一个？</div>' +
           '<div class="quiz-sub">看看形状，选出正确的小写</div>';
  } else if (q.type === 'picture'){
    head = '<div class="quiz-emoji">' + d.emoji + '</div>' +
           '<div class="quiz-q">' + d.zh + ' 的首字母是？</div>' +
           '<div class="quiz-sub">想一想这个单词的第一个字母</div>';
  } else {
    head = '<button class="speaker quiz-speaker" data-act="quiz-play" aria-label="播放字母读音">🔊</button>' +
           '<div class="quiz-q">听一听，把这个字母写出来</div>' +
           '<div class="quiz-sub">在下面的格子里写大写字母，写好后点“对照答案”</div>';
  }

  if (q.type === 'write'){
    quizStage.innerHTML =
      '<div class="quiz-head">' + head + '</div>' +
      '<div class="write-wrap" id="writeWrap">' +
        '<canvas id="writeBase"></canvas>' +
        '<canvas id="writeInk"></canvas>' +
      '</div>' +
      '<div class="btn-row" id="writeActions">' +
        '<button class="btn ghost" data-act="write-clear">🧽 清空</button>' +
        '<button class="btn primary" data-act="write-check">👀 对照答案</button>' +
      '</div>' +
      '<div class="btn-row" id="writeJudge" hidden>' +
        '<button class="btn mint" data-act="write-yes">✅ 我写对了</button>' +
        '<button class="btn ghost" data-act="write-no">❌ 写错了</button>' +
      '</div>' +
      '<div class="feedback" id="quizFeedback"></div>';
    requestAnimationFrame(() => setupWriteCanvas(false, false));
    scheduleTask(() => speakSeq([{ text: SAY[d.u], rate: 0.8 }]), 400);
    return;
  }

  let opts = '';
  q.options.forEach(i => {
    const txt = q.type === 'lower' ? DATA[i].l : DATA[i].u;
    opts += '<button class="option" data-act="quiz-choose" data-i="' + i + '">' + txt + '</button>';
  });

  quizStage.innerHTML =
    '<div class="quiz-head">' + head + '</div>' +
    '<div class="options">' + opts + '</div>' +
    '<div class="feedback" id="quizFeedback"></div>';

  if (q.type === 'listen') speakSeq([{ text: SAY[d.u], rate: 0.8 }]);
}

function onQuizChoose(btn){
  if (T.locked || T.done || !T.started) return;
  const q = T.list[T.idx];
  const picked = parseInt(btn.dataset.i, 10);
  const d = DATA[q.letter];
  const fb = document.getElementById('quizFeedback');
  const all = Array.from(quizStage.querySelectorAll('.option'));

  T.locked = true;
  all.forEach(b => { b.disabled = true; });

  if (picked === q.letter){
    btn.classList.add('right');
    T.score += 1;
    quizScoreEl.textContent = T.score;
    fb.textContent = '✅ 答对啦！' + d.u + ' — ' + d.word;
    beep('ok');
    confetti(16);
    speakSeq([{ text: d.word, rate: 0.9 }], 0.9);
  } else {
    btn.classList.add('wrong');
    T.wrong.push(q.letter);
    recordWrong({
      module: 'letters',
      category: '字母小测验',
      question: q.type === 'lower' ? '找出大写 ' + d.u + ' 的小写' : '听音/看词找字母（' + d.word + ' ' + d.zh + '）',
      correctAnswer: d.u + ' ' + d.l + ' (' + d.word + ')',
      userAnswer: DATA[picked] ? DATA[picked].u + ' ' + DATA[picked].l : '',
    });
    const rightBtn = all.find(b => parseInt(b.dataset.i, 10) === q.letter);
    if (rightBtn) rightBtn.classList.add('right');
    fb.textContent = '正确答案是 ' + (q.type === 'lower' ? d.l : d.u) + '（' + d.word + '）';
    beep('no');
  }

  T.idx += 1;
  scheduleTask(() => { T.locked = false; renderQuiz(); }, 1500);
}

function finishQuiz(){
  T.done = true;
  T.locked = true;
  quizIdxEl.textContent = '已完成 ' + QUIZ_LEN + ' 题';
  quizBarFill.style.width = '100%';
  const score = T.score;
  const stars = score >= 9 ? 5 : score >= 7 ? 3 : score >= 5 ? 2 : 1;
  addStars(stars);
  recordEvent({
    module: 'letters',
    action: 'quiz-finish',
    title: '英文字母 · 10 题综合测验',
    score,
    total: QUIZ_LEN,
    stars,
    detail: T.wrong.length ? '错题字母：' + Array.from(new Set(T.wrong)).map(i => DATA[i].u).join(' ') : '全部答对',
  });
  if (score > bestScore){
    bestScore = score;
    try { localStorage.setItem('abc-best', String(bestScore)); } catch (e) {}
  }
  const wrong = Array.from(new Set(T.wrong));
  const msg = score === 10 ? '全部答对，你就是字母小达人！' :
              score >= 8 ? '非常棒，只差一点点就满分啦！' :
              score >= 6 ? '做得不错，再测一次记得更牢' :
              '没关系，先去“学一学”看一看，再来挑战吧';
  const chipHtml = wrong.length
    ? '<div class="result-msg">再练一练这几个字母：</div><div class="wrong-list">' +
      wrong.map(i => '<button class="wrong-chip" data-act="review" data-i="' + i + '">' + DATA[i].u + ' ' + DATA[i].l + '</button>').join('') +
      '</div>'
    : '';

  quizStage.innerHTML =
    '<div class="result-emoji">' + (score >= 9 ? '🏆' : score >= 7 ? '🎉' : '💪') + '</div>' +
    '<div class="result-title">答对 ' + score + ' / ' + QUIZ_LEN + ' 题</div>' +
    '<div class="result-stars">' + '⭐'.repeat(stars) + '</div>' +
    '<div class="result-msg">' + msg + '</div>' +
    chipHtml +
    '<div class="btn-row">' +
      '<button class="btn primary" data-act="quiz-start">🔁 再测一次</button>' +
      (wrong.length ? '<button class="btn ghost" data-act="review" data-i="' + wrong[0] + '">📖 复习错题</button>' : '') +
    '</div>' +
    (bestScore ? '<div class="quiz-best">最好成绩 ' + bestScore + ' / ' + QUIZ_LEN + '</div>' : '');

  if (score >= 7) confetti(42);
  speakSeq([{ text: score >= 8 ? 'Excellent!' : 'Good job!', rate: 0.9 }]);
}


/* ---------- 默写画布 ---------- */
const W = { bctx: null, ictx: null, w: 0, h: 0, dpr: 0, revealed: false, hasInk: false, inkEl: null };

function drawWriteGuide(showLetter){
  if (!W.bctx) return;
  const ctx = W.bctx, w = W.w, h = W.h;
  ctx.clearRect(0, 0, w, h);
  const L1 = h * 0.12, L2 = h * 0.38, L3 = h * 0.85, L4 = h * 0.95;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#dfe9f7';
  [L1, L3, L4].forEach(y => {
    ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(w - 12, y); ctx.stroke();
  });
  ctx.setLineDash([8, 7]);
  ctx.strokeStyle = '#eaf1fc';
  ctx.beginPath(); ctx.moveTo(12, L2); ctx.lineTo(w - 12, L2); ctx.stroke();
  ctx.setLineDash([]);
  if (!showLetter) return;

  const d = DATA[T.list[T.idx].letter];
  let fs = (L3 - L1) / 0.72;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = letterFont(fs);
  const maxW = w * 0.46;
  const tw = ctx.measureText(d.u).width;
  if (tw > maxW){ fs = fs * maxW / tw; ctx.font = letterFont(fs); }
  ctx.setLineDash([9, 7]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#8fd9b3';
  ctx.strokeText(d.u, w / 2, L3);
  ctx.setLineDash([]);
}

function setupWriteCanvas(showLetter, preserveInk){
  const wrap = document.getElementById('writeWrap');
  if (!wrap) return;
  const w = wrap.clientWidth, h = wrap.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const base = document.getElementById('writeBase');
  const ink = document.getElementById('writeInk');
  const isNew = W.inkEl !== ink;
  const changed = isNew || w !== W.w || h !== W.h || dpr !== W.dpr;
  W.bctx = base.getContext('2d');
  W.ictx = ink.getContext('2d');
  if (changed){
    resizeCanvasPair(base, ink, W.bctx, W.ictx, w, h, dpr, !isNew && !!preserveInk && W.hasInk);
  } else if (!preserveInk){
    W.ictx.clearRect(0, 0, w, h);
  }
  if (isNew || !preserveInk) W.hasInk = false;
  W.w = w; W.h = h; W.dpr = dpr; W.revealed = !!showLetter; W.inkEl = ink;
  W.ictx.lineCap = 'round';
  W.ictx.lineJoin = 'round';
  W.ictx.lineWidth = Math.max(7, w * 0.026);
  W.ictx.strokeStyle = '#3F7FD6';
  drawWriteGuide(W.revealed);

  if (ink.dataset.bound) return;
  ink.dataset.bound = '1';
  ink.addEventListener('touchmove', e => { e.preventDefault(); }, { passive: false });
  let down = false, last = null;
  const pos = e => { const r = ink.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  ink.addEventListener('pointerdown', e => {
    e.preventDefault();
    down = true;
    W.hasInk = true;
    last = pos(e);
    try { ink.setPointerCapture(e.pointerId); } catch (err) {}
    W.ictx.lineCap = 'round';
    W.ictx.lineJoin = 'round';
    const baseW = Math.max(7, W.w * 0.026);
    W.ictx.lineWidth = e.pointerType === 'pen' ? baseW * 0.8 : baseW;
    W.ictx.strokeStyle = '#3F7FD6';
    W.ictx.beginPath();
    W.ictx.arc(last.x, last.y, W.ictx.lineWidth / 2, 0, Math.PI * 2);
    W.ictx.fillStyle = '#3F7FD6';
    W.ictx.fill();
  });
  ink.addEventListener('pointermove', e => {
    if (!down) return;
    e.preventDefault();
    const p = pos(e);
    W.ictx.beginPath();
    W.ictx.moveTo(last.x, last.y);
    W.ictx.lineTo(p.x, p.y);
    W.ictx.stroke();
    last = p;
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => {
    ink.addEventListener(ev, () => { down = false; last = null; });
  });
}

function clearWriteInk(){
  if (!W.ictx) return;
  W.ictx.clearRect(0, 0, W.w, W.h);
  W.hasInk = false;
}

function revealWrite(){
  if (!W.bctx || W.revealed) return;
  W.revealed = true;
  drawWriteGuide(true);
  const actions = document.getElementById('writeActions');
  const judge = document.getElementById('writeJudge');
  if (actions) actions.hidden = true;
  if (judge) judge.hidden = false;
  const d = DATA[T.list[T.idx].letter];
  if (judge && !document.getElementById('writeAnswer')){
    const strip = document.createElement('div');
    strip.className = 'write-answer';
    strip.id = 'writeAnswer';
    strip.innerHTML = '<span class="wa-label">正确写法</span>' +
                      '<span class="wa-letter">' + d.u + '<small>' + d.l + '</small></span>';
    judge.parentNode.insertBefore(strip, judge);
  }
  const fb = document.getElementById('quizFeedback');
  if (fb) fb.textContent = '和你写的字母比一比，一样吗？';
}

function onWriteJudge(ok){
  if (T.locked || T.done || !T.started) return;
  const q = T.list[T.idx];
  const d = DATA[q.letter];
  const fb = document.getElementById('quizFeedback');
  T.locked = true;
  const judge = document.getElementById('writeJudge');
  if (judge){
    judge.querySelectorAll('button').forEach(b => { b.disabled = true; });
    judge.hidden = true;
  }
  if (ok){
    T.score += 1;
    quizScoreEl.textContent = T.score;
    if (fb) fb.textContent = '✅ 写对啦！这是 ' + d.u + ' — ' + d.word;
    beep('ok');
    confetti(14);
    speakSeq([{ text: d.word, rate: 0.9 }], 0.9);
  } else {
    T.wrong.push(q.letter);
    if (fb) fb.textContent = '正确答案是 ' + d.u + '（' + d.word + '），再描一描就记住啦';
    beep('no');
    speakSeq([{ text: SAY[d.u], rate: 0.8 }, { text: d.word, rate: 0.9 }], 0.85);
  }
  T.idx += 1;
  scheduleTask(() => { T.locked = false; renderQuiz(); }, 1600);
}



  const offTimers = onClearTimers(() => {
    if (M.locked && M.selected.length) {
      M.selected.forEach((el) => el.classList.remove('pending', 'bad'));
      M.selected = [];
      M.locked = false;
    }
    traceLocked = false;
  });

  const onClick = (e) => {
    const tab = e.target.closest('.tab');
    if (tab && root.contains(tab)) {
      setView(tab.dataset.view);
      return;
    }
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {
    case 'letter': {
      state.letter = parseInt(t.dataset.i, 10);
      renderLearn();
      sayLetter(state.letter, true);
      break;
    }
    case 'speak-letter': {
      sayLetter(state.letter, true);
      break;
    }
    case 'go-trace': {
      state.traceIdx = state.letter;
      renderTrace();
      setView('trace');
      break;
    }
    case 'sing': {
      sayAlphabet();
      break;
    }
    case 'trace-prev':
    case 'trace-next': {
      const step = act === 'trace-next' ? 1 : -1;
      state.traceIdx = (state.traceIdx + step + 26) % 26;
      renderTrace();
      fitCanvases(true);
      sayLetter(state.traceIdx);
      break;
    }
    case 'trace-guide': {
      state.showGuide = !state.showGuide;
      renderTrace();
      break;
    }
    case 'trace-clear': {
      const r = inkCanvas.getBoundingClientRect();
      ictx.clearRect(0, 0, r.width, r.height);
      traceHasInk = false;
      const msg = document.getElementById('traceMsg');
      if (msg) msg.textContent = '';
      break;
    }
    case 'trace-done': {
      if (traceLocked) break;
      if (!traceHasInk){
        const msg = document.getElementById('traceMsg');
        if (msg) msg.textContent = '✏️ 先沿着虚线描一描，再点“我写好啦”哦';
        beep('no');
        break;
      }
      traceLocked = true;
      traceHasInk = false;
      const msg = document.getElementById('traceMsg');
      if (msg) msg.textContent = '';
      addStars(1);
      confetti(26);
      beep('ok');
      const d = DATA[state.traceIdx];
      speakSeq([{ text: 'Great job!', rate: 0.9 }, { text: SAY[d.u], rate: 0.85 }, { text: d.word, rate: 0.9 }], 0.9);
      scheduleTask(() => {
        traceLocked = false;
        state.traceIdx = (state.traceIdx + 1) % 26;
        renderTrace();
        fitCanvases(true);
      }, 900);
      break;
    }
    case 'listen-play': {
      if (L.target >= 0) sayLetter(L.target);
      break;
    }
    case 'listen-choose': {
      onListenChoose(t);
      break;
    }
    case 'match-tile': {
      onMatchTile(t);
      break;
    }
    case 'match-new': {
      startMatch();
      break;
    }
    case 'quiz-start': {
      startQuiz();
      break;
    }
    case 'quiz-play': {
      if (T.started && !T.done && T.idx < QUIZ_LEN) sayLetter(T.list[T.idx].letter);
      break;
    }
    case 'quiz-choose': {
      onQuizChoose(t);
      break;
    }
    case 'write-clear': {
      clearWriteInk();
      break;
    }
    case 'write-check': {
      revealWrite();
      break;
    }
    case 'write-yes': {
      onWriteJudge(true);
      break;
    }
    case 'write-no': {
      onWriteJudge(false);
      break;
    }
    case 'review': {
      state.letter = parseInt(t.dataset.i, 10);
      renderLearn();
      setView('learn');
      break;
    }

    }
  };
  root.addEventListener('click', onClick);

  let rzTimer = null;
  const relayout = () => {
    if (views.trace.classList.contains('active')) fitCanvases(false);
    if (
      views.quiz.classList.contains('active') &&
      T.started &&
      !T.done &&
      T.list[T.idx] &&
      T.list[T.idx].type === 'write'
    ) {
      setupWriteCanvas(W.revealed, true);
    }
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

  renderLearn();
  renderTrace();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (root.isConnected && views.trace.classList.contains('active')) fitCanvases(false);
    });
  }

  return () => {
    clearTimeout(rzTimer);
    offTimers();
    root.removeEventListener('click', onClick);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onOrient);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', onResize);
    }
  };
}
