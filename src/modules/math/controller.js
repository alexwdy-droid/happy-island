import { addStars } from '../../core/stars';
import { beep, confetti } from '../../core/sfx';
import { speakZh, speakZhSeq, stopAllSpeech } from '../../core/speech';
import { clearAppTimers, clearTrackedInterval, onClearTimers, scheduleTask, trackInterval } from '../../core/timers';
import { shuffle } from '../../core/dom';
import { recordEvent, recordWrong } from '../../core/telemetry';
import {
  genClockQ,
  genTrainStoryQ,
  genUnitRemQ,
  renderClockLessonHtml,
  renderUnitRemLessonHtml,
} from './grade2Generators';

export function mount(root) {
/* ===================== 数学乐园：口诀表 · 加减 · 乘除 · 比大小 · 应用题 · 60秒极速 ===================== */
const MATH_LEN = 10;
const mathStage = document.getElementById('mathStage');
const mathModeSeg = document.getElementById('mathModes');
const mathSubSeg = document.getElementById('mathSubSeg');
const mathLevelSeg = document.getElementById('mathLevels');
const mathTableEl = document.getElementById('mathTable');
const mathQuizEl = document.getElementById('mathQuiz');
const ktGrid = document.getElementById('ktGrid');
const ktRhyme = document.getElementById('ktRhyme');
const ktZh = document.getElementById('ktZh');
const ktDots = document.getElementById('ktDots');
const ktFamily = document.getElementById('ktFamily');
const ktRowBtn = document.getElementById('ktRowBtn');
const ktMaskBtn = document.getElementById('ktMaskBtn');

let mathMode = 'table';    /* table | addsub | muldiv | compare | story | speed */
let mathSub = 'mix';       /* muldiv: mult/div/mix | speed: addsub/muldiv/all */
let mathLv = 1;            /* 1 基础 2 进阶 3 挑战 */
let ktSel = { a: 4, b: 3 };
let ktMasked = false;
let ktRevealed = new Set();
let mathSpeedIv = null;
let demoClock = { h: 8, m: 15 };

const MK = { list: [], idx: 0, score: 0, streak: 0, maxStreak: 0, wrong: [], locked: false, done: false, started: false, isRetry: false };
const SP = { running: false, done: false, time: 60, score: 0, streak: 0, maxStreak: 0, wrong: 0, cur: null, input: '', locked: false };

const CN_NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
function cnNum(n){ return (n >= 0 && n <= 9) ? CN_NUM[n] : String(n); }
function rhymeOf(a, b){
  const x = Math.min(a, b), y = Math.max(a, b);
  const p = x * y;
  if (p < 10) return cnNum(x) + cnNum(y) + '得' + cnNum(p);
  const t = Math.floor(p / 10), o = p % 10;
  const tw = t === 1 ? (o === 0 ? '一十' : '十') : cnNum(t) + '十';
  return cnNum(x) + cnNum(y) + tw + (o === 0 ? '' : cnNum(o));
}


/* ---------- 1. 九九口诀表（点阵图 + 四式家族 + 顺背本行 + 隐藏自测） ---------- */
function renderKtGrid(){
  ktGrid.innerHTML = '';
  for (let a = 1; a <= 9; a++){
    for (let b = 1; b <= 9; b++){
      if (b > a){ ktGrid.appendChild(document.createElement('span')); continue; }
      const cell = document.createElement('button');
      const key = a + 'x' + b;
      const showAns = !ktMasked || ktRevealed.has(key);
      cell.className = 'kt-cell' + (ktMasked && !showAns ? ' masked' : '') + (ktMasked && showAns ? ' revealed' : '');
      cell.dataset.act = 'math-kt';
      cell.dataset.a = a;
      cell.dataset.b = b;
      cell.innerHTML = '<span class="kt-a">' + a + '×' + b + '</span><span class="kt-p">' + (showAns ? (a * b) : '?') + '</span>';
      ktGrid.appendChild(cell);
    }
  }
  updateKtNow();
}
function updateKtNow(){
  const a = ktSel.a, b = ktSel.b, p = a * b;
  ktRhyme.textContent = rhymeOf(a, b);
  ktZh.textContent = a + ' × ' + b + ' = ' + p + '（' + b + ' 个 ' + a + ' 相加）';
  if (ktRowBtn) ktRowBtn.textContent = '🎵 顺背第 ' + a + ' 行';
  if (ktMaskBtn){
    ktMaskBtn.classList.toggle('on', ktMasked);
    ktMaskBtn.textContent = ktMasked ? '👀 显示全部答案' : '🙈 隐藏答案自测';
  }
  if (ktDots){
    let html = '';
    for (let r = 0; r < b; r++){
      html += '<div class="kt-dot-row">' + '<i class="kt-dot"></i>'.repeat(a) + '</div>';
    }
    ktDots.innerHTML = html;
  }
  if (ktFamily){
    const fam = [a + ' × ' + b + ' = ' + p];
    if (a !== b) fam.push(b + ' × ' + a + ' = ' + p);
    fam.push(p + ' ÷ ' + b + ' = ' + a);
    if (a !== b) fam.push(p + ' ÷ ' + a + ' = ' + b);
    ktFamily.innerHTML = fam.map(f => '<span class="kt-fam-chip">' + f + '</span>').join('');
  }
  Array.from(ktGrid.children).forEach(c => {
    if (c.classList && c.classList.contains('kt-cell')){
      c.classList.toggle('active', +c.dataset.a === a && +c.dataset.b === b);
    }
  });
}
function ktSay(a, b){
  ktSel = { a: a, b: b };
  if (ktMasked){
    const key = a + 'x' + b;
    if (!ktRevealed.has(key)){
      ktRevealed.add(key);
      renderKtGrid();
    }
  }
  updateKtNow();
  speakZh(cnNum(a) + '乘' + cnNum(b) + '等于' + (a * b) + '，口诀：' + rhymeOf(a, b), 0.85);
}
function ktPlayRow(){
  const a = ktSel.a;
  const parts = [];
  for (let b = 1; b <= a; b++){
    parts.push({ text: rhymeOf(a, b), a: a, b: b });
  }
  speakZhSeq(parts, 0.85, {
    gapMs: 360,
    onStep: (_, item) => {
      ktSel = { a: item.a, b: item.b };
      if (ktMasked){ ktRevealed.add(item.a + 'x' + item.b); renderKtGrid(); }
      else updateKtNow();
    }
  });
}
function ktToggleMask(){
  stopAllSpeech();
  ktMasked = !ktMasked;
  ktRevealed.clear();
  renderKtGrid();
}

/* ---------- 通用随机与选项生成 ---------- */
function mRand(lo, hi){ return lo + Math.floor(Math.random() * (hi - lo + 1)); }
function mkOptions(ans, min, max){
  const set = new Set([ans]);
  const offsets = shuffle([-10, -3, -2, -1, 1, 2, 3, 10]);
  for (let i = 0; i < offsets.length && set.size < 4; i++){
    const cand = ans + offsets[i];
    if (cand >= min && cand <= max && cand !== ans) set.add(cand);
  }
  let d = 1, guard = 0;
  while (set.size < 4 && guard < 200){
    guard++;
    const off = (d % 2 === 1) ? -Math.ceil(d / 2) : Math.ceil(d / 2);
    const cand = ans + off;
    if (cand >= min && cand <= max) set.add(cand);
    d++;
  }
  return shuffle(Array.from(set));
}

/* ---------- 题目生成器：加减 / 乘除 / 比大小 / 趣味应用题 ---------- */
function genAddSubQ(lv){
  if (lv === 1){
    if (Math.random() < 0.55){
      const a = mRand(4, 9), b = mRand(11 - a, 9), ans = a + b;
      const need = 10 - a, rem = b - need;
      const tip = '凑十法：把 ' + b + ' 分成 ' + need + ' 和 ' + rem + '，' + a + ' + ' + need + ' = 10，10 + ' + rem + ' = ' + ans;
      return { q: a + ' + ' + b, ans, opts: mkOptions(ans, 10, 20), say: a + '加' + b + '等于几', tip };
    }
    const a = mRand(11, 18), b = mRand(a - 9, 9), ans = a - b;
    const ones = a - 10, tip = '破十法：先算 10 - ' + b + ' = ' + (10 - b) + '，再加 ' + ones + ' 得 ' + ans;
    return { q: a + ' - ' + b, ans, opts: mkOptions(ans, 1, 12), say: a + '减' + b + '等于几', tip };
  }
  if (lv === 2){
    if (Math.random() < 0.5){
      const a = mRand(15, 68), b = mRand(12, 99 - a), ans = a + b;
      return { q: a + ' + ' + b, ans, opts: mkOptions(ans, 20, 99), say: a + '加' + b + '等于几', tip: a + ' + ' + b + ' = ' + ans };
    }
    const a = mRand(32, 95), b = mRand(12, a - 11), ans = a - b;
    return { q: a + ' - ' + b, ans, opts: mkOptions(ans, 5, 90), say: a + '减' + b + '等于几', tip: a + ' - ' + b + ' = ' + ans };
  }
  const pick = Math.random();
  if (pick < 0.35){
    const a = mRand(12, 45), b = mRand(8, 35), sum = a + b;
    return { q: a + ' + ? = ' + sum, ans: b, opts: mkOptions(b, 5, 50), say: a + '加几等于' + sum, tip: '想减法：' + sum + ' - ' + a + ' = ' + b, missing: true };
  }
  if (pick < 0.65){
    const ans = mRand(10, 40), b = mRand(7, 25), a = ans + b;
    return { q: a + ' - ? = ' + ans, ans: b, opts: mkOptions(b, 4, 40), say: a + '减几等于' + ans, tip: '想减法：' + a + ' - ' + ans + ' = ' + b, missing: true };
  }
  const a = mRand(18, 55), b = mRand(10, 28), c = mRand(5, 18);
  const ans = a + b - c;
  return { q: a + ' + ' + b + ' - ' + c, ans, opts: mkOptions(ans, 10, 95), say: a + '加' + b + '再减' + c + '等于几', tip: '从左往右算：先算 ' + a + ' + ' + b + ' = ' + (a + b) + '，再减 ' + c + ' 得 ' + ans };
}

function genMulDivQ(sub, lv){
  const m = sub === 'mix' ? (Math.random() < 0.5 ? 'mult' : 'div') : sub;
  if (m === 'mult'){
    if (lv === 1){
      const a = mRand(1, 5), b = mRand(1, 5), ans = a * b;
      return { q: a + ' × ' + b, ans, opts: mkOptions(ans, 1, 30), say: cnNum(a) + '乘' + cnNum(b) + '等于几', tip: '口诀：' + rhymeOf(a, b) };
    }
    if (lv === 2){
      const a = mRand(2, 9), b = mRand(2, 9), ans = a * b;
      return { q: a + ' × ' + b, ans, opts: mkOptions(ans, 4, 85), say: cnNum(a) + '乘' + cnNum(b) + '等于几', tip: '口诀：' + rhymeOf(a, b) };
    }
    if (Math.random() < 0.5){
      const a = mRand(3, 9), b = mRand(3, 9), p = a * b;
      return { q: a + ' × ? = ' + p, ans: b, opts: mkOptions(b, 2, 9), say: cnNum(a) + '乘几等于' + p + '，想口诀', tip: '口诀：' + rhymeOf(a, b), missing: true };
    }
    const a = mRand(4, 9), b = mRand(4, 9), ans = a * b;
    return { q: a + ' × ' + b, ans, opts: mkOptions(ans, 12, 85), say: cnNum(a) + '乘' + cnNum(b) + '等于几', tip: '口诀：' + rhymeOf(a, b) };
  }
  if (lv === 1){
    const b = mRand(2, 5), q = mRand(2, 5), p = b * q;
    return { q: p + ' ÷ ' + b, ans: q, opts: mkOptions(q, 1, 9), say: p + '除以' + b + '等于几', tip: '口诀：' + rhymeOf(b, q) };
  }
  if (lv === 2){
    const b = mRand(2, 9), q = mRand(2, 9), p = b * q;
    return { q: p + ' ÷ ' + b, ans: q, opts: mkOptions(q, 1, 9), say: p + '除以' + b + '等于几', tip: '口诀：' + rhymeOf(b, q) };
  }
  if (Math.random() < 0.5){
    const b = mRand(3, 9), q = mRand(3, 9), p = b * q;
    return { q: p + ' ÷ ? = ' + q, ans: b, opts: mkOptions(b, 2, 9), say: p + '除以几等于' + q + '，想口诀', tip: '口诀：' + rhymeOf(b, q), missing: true };
  }
  const b = mRand(3, 9), q = mRand(3, 9), p = b * q;
  return { q: p + ' ÷ ' + b, ans: q, opts: mkOptions(q, 2, 9), say: p + '除以' + b + '等于几', tip: '口诀：' + rhymeOf(b, q) };
}

function genCompareQ(lv){
  const makeExpr = (level) => {
    if (level === 1){
      if (Math.random() < 0.65){
        const a = mRand(3, 12), b = mRand(2, 9);
        return { txt: a + ' + ' + b, val: a + b, say: a + '加' + b };
      }
      const a = mRand(10, 20), b = mRand(2, a - 2);
      return { txt: a + ' - ' + b, val: a - b, say: a + '减' + b };
    }
    if (level === 2){
      if (Math.random() < 0.55){
        const a = mRand(2, 8), b = mRand(2, 7);
        return { txt: a + ' × ' + b, val: a * b, say: cnNum(a) + '乘' + cnNum(b) };
      }
      const a = mRand(15, 45), b = mRand(5, 20);
      return Math.random() < 0.5
        ? { txt: a + ' + ' + b, val: a + b, say: a + '加' + b }
        : { txt: a + ' - ' + b, val: a - b, say: a + '减' + b };
    }
    const r = Math.random();
    if (r < 0.45){
      const a = mRand(3, 9), b = mRand(3, 9);
      return { txt: a + ' × ' + b, val: a * b, say: cnNum(a) + '乘' + cnNum(b) };
    }
    if (r < 0.75){
      const b = mRand(2, 9), q = mRand(3, 9), p = b * q;
      return { txt: p + ' ÷ ' + b, val: q, say: p + '除以' + b };
    }
    const a = mRand(20, 60), b = mRand(8, 25);
    return { txt: a + ' - ' + b, val: a - b, say: a + '减' + b };
  };
  const left = makeExpr(lv);
  let right;
  if (Math.random() < 0.28){
    // 刻意构造相等题，避免孩子只猜大小
    if (lv === 1){
      right = { txt: String(left.val), val: left.val, say: String(left.val) };
    } else {
      const k = mRand(2, Math.max(3, Math.min(15, left.val - 1)));
      right = { txt: (left.val - k) + ' + ' + k, val: left.val, say: (left.val - k) + '加' + k };
    }
  } else if (lv === 1 && Math.random() < 0.5){
    const off = shuffle([-3, -2, -1, 1, 2, 3])[0];
    const rv = Math.max(1, left.val + off);
    right = { txt: String(rv), val: rv, say: String(rv) };
  } else {
    right = makeExpr(lv);
    if (Math.abs(left.val - right.val) > 30){
      const off = shuffle([-4, -2, -1, 1, 2, 4])[0];
      const rv = Math.max(1, left.val + off);
      right = { txt: String(rv), val: rv, say: String(rv) };
    }
  }
  const ans = left.val > right.val ? '>' : (left.val < right.val ? '<' : '=');
  return {
    type: 'compare', left, right, ans, opts: ['<', '=', '>'],
    q: left.txt + ' ? ' + right.txt,
    say: left.say + '和' + right.say + '，哪个大？',
    tip: '左边等于 ' + left.val + '，右边等于 ' + right.val + '，所以 ' + left.val + ' ' + ans + ' ' + right.val
  };
}

const STORY_THINGS = [
  { e:'🍎', n:'苹果', u:'个' }, { e:'🍪', n:'饼干', u:'块' },
  { e:'🎈', n:'气球', u:'个' }, { e:'📚', n:'绘本', u:'本' },
  { e:'🍓', n:'草莓', u:'颗' }, { e:'🚗', n:'玩具车', u:'辆' },
  { e:'🌸', n:'小红花', u:'朵' }, { e:'⭐', n:'贴纸', u:'张' }
];
function genStoryQ(lv){
  if (Math.random() < 0.55) return genTrainStoryQ(lv, mkOptions, rhymeOf);
  const it = STORY_THINGS[mRand(0, STORY_THINGS.length - 1)];
  if (lv === 1){
    if (Math.random() < 0.5){
      const a = mRand(5, 14), b = mRand(4, 12), ans = a + b;
      const text = '小雨有 ' + a + ' ' + it.u + it.n + '，妈妈又给了她 ' + b + ' ' + it.u + '，现在一共有多少' + it.u + it.n + '？';
      return { type:'story', scene: it.e.repeat(Math.min(a, 6)) + ' ➕ ' + it.e.repeat(Math.min(b, 6)),
               text, eq: a + ' + ' + b + ' = ' + ans + '（' + it.u + '）', q: a + ' + ' + b, ans,
               opts: mkOptions(ans, 5, 35), say: text, tip: '算式：' + a + ' + ' + b + ' = ' + ans + '（' + it.u + '）' };
    }
    const a = mRand(12, 24), b = mRand(4, a - 4), ans = a - b;
    const text = '桌上有 ' + a + ' ' + it.u + it.n + '，小宇分给同学 ' + b + ' ' + it.u + '，还剩多少' + it.u + '？';
    return { type:'story', scene: it.e.repeat(Math.min(a, 8)) + ' ➖ ' + b,
             text, eq: a + ' - ' + b + ' = ' + ans + '（' + it.u + '）', q: a + ' - ' + b, ans,
             opts: mkOptions(ans, 1, 25), say: text, tip: '算式：' + a + ' - ' + b + ' = ' + ans + '（' + it.u + '）' };
  }
  if (lv === 2){
    if (Math.random() < 0.55){
      const a = mRand(3, 8), b = mRand(3, 7), ans = a * b;
      const text = '每个袋子里装 ' + a + ' ' + it.u + it.n + '，一共有 ' + b + ' 个袋子，总共有多少' + it.u + it.n + '？';
      return { type:'story', scene: ('[' + it.e.repeat(Math.min(a, 4)) + '] ').repeat(Math.min(b, 4)),
               text, eq: a + ' × ' + b + ' = ' + ans + '（' + it.u + '）', q: a + ' × ' + b, ans,
               opts: mkOptions(ans, 6, 70), say: text, tip: '算式：' + a + ' × ' + b + ' = ' + ans + '，口诀：' + rhymeOf(a, b) };
    }
    const b = mRand(3, 7), q = mRand(3, 8), p = b * q;
    const text = '老师把 ' + p + ' ' + it.u + it.n + '平均分给 ' + b + ' 个小朋友，每人能分到几' + it.u + '？';
    return { type:'story', scene: it.e.repeat(Math.min(p, 8)) + ' ➗ ' + '🧒'.repeat(Math.min(b, 5)),
             text, eq: p + ' ÷ ' + b + ' = ' + q + '（' + it.u + '）', q: p + ' ÷ ' + b, ans: q,
             opts: mkOptions(q, 2, 12), say: text, tip: '算式：' + p + ' ÷ ' + b + ' = ' + q + '，口诀：' + rhymeOf(b, q) };
  }
  if (Math.random() < 0.5){
    const a = mRand(3, 7), b = mRand(3, 6), extra = mRand(2, 9), ans = a * b + extra;
    const text = '每盒有 ' + a + ' ' + it.u + it.n + '，买了 ' + b + ' 盒，袋子里还多出 ' + extra + ' ' + it.u + '，一共有多少' + it.u + '？';
    return { type:'story', scene: it.e.repeat(3) + ' × ' + b + ' ➕ ' + extra,
             text, eq: a + ' × ' + b + ' + ' + extra + ' = ' + ans + '（' + it.u + '）', q: a + ' × ' + b + ' + ' + extra, ans,
             opts: mkOptions(ans, 10, 65), say: text, tip: '先乘后加：' + a + ' × ' + b + ' = ' + (a * b) + '，再加 ' + extra + ' 得 ' + ans };
  }
  const price = mRand(4, 9), cnt = mRand(3, 6), cost = price * cnt, pay = Math.ceil((cost + 5) / 10) * 10, ans = pay - cost;
  const text = '买 1 ' + it.u + it.n + '要 ' + price + ' 元，等等买了 ' + cnt + ' ' + it.u + '，付给收银员 ' + pay + ' 元，应找回多少元？';
  return { type:'story', scene: it.e + ' ' + price + '元 × ' + cnt + '　💵 ' + pay + '元',
           text, eq: pay + ' - ' + price + ' × ' + cnt + ' = ' + ans + '（元）', q: pay + ' - ' + price + ' × ' + cnt, ans,
           opts: mkOptions(ans, 1, 50), say: text, tip: '先算花掉 ' + price + ' × ' + cnt + ' = ' + cost + ' 元，找回 ' + pay + ' - ' + cost + ' = ' + ans + ' 元' };
}

function genQuestion(mode, lv){
  if (mode === 'addsub') return genAddSubQ(lv);
  if (mode === 'muldiv') return genMulDivQ(mathSub, lv);
  if (mode === 'compare') return genCompareQ(lv);
  if (mode === 'clock') return genClockQ(lv);
  if (mode === 'unitrem') return genUnitRemQ(mathSub, lv);
  return genStoryQ(lv);
}

/* ---------- 导航与闯关流程 ---------- */
const MATH_META = {
  addsub: { emoji:'➕', title:'加减闯关', desc:{
    1:'基础：20 以内进位加、退位减，答完显示「凑十法 / 破十法」小技巧。',
    2:'进阶：100 以内两位数加减法，提升心算速度。',
    3:'挑战：加减混合运算与括号填数，锻炼逆向思维。'
  }},
  muldiv: { emoji:'✖️', title:'乘除闯关', desc:{
    1:'基础：1–5 小表乘除法，先把常用口诀练滚瓜烂熟。',
    2:'进阶：1–9 全部表内乘除法，熟练用乘法口诀求商。',
    3:'挑战：大数易错题与括号填数，真正吃透乘除互逆。'
  }},
  compare: { emoji:'⚖️', title:'比大小', desc:{
    1:'基础：20 以内数字与加减算式比大小，选出 <、= 或 >。',
    2:'进阶：加减与乘法算式比大小，先算再比较。',
    3:'挑战：四则混合算式比大小，考验估算与心算准度。'
  }},
  clock: { emoji:'🕒🚅', title:'钟表与电车时刻表', desc:{
    1:'基础：看彩色仿真钟表认「几时几分」（短红时针 + 长蓝分针）。',
    2:'进阶：日本电车发车时刻表！算一算新干线、山手线、浪漫特快几时到站。',
    3:'挑战：跨整点时刻表推算 + 算算一共坐了多少分钟电车。'
  }},
  unitrem: { emoji:'📏➗', title:'单位换算与有余数除法', desc:{
    1:'基础：二年级必考！小数有余数除法 + 元角分 / 米厘米 / 厘米毫米换算。',
    2:'进阶：表内大数余数除法 + 轨道长度、新干线小时分钟、克与千克换算。',
    3:'挑战：坐江之电「进一法」余数应用题 + 隼号 15 米车头厘米换算挑战！'
  }},
  story: { emoji:'📖🚄', title:'趣味应用题（含电车专题）', desc:{
    1:'基础：山手线上下车、收集电车贴纸与生活一步加减法，支持语音读题。',
    2:'进阶：新干线车厢座位、平均分与倍数关系的一步乘除法故事。',
    3:'挑战：隼号+小町号合体总人数、买浪漫特快儿童票找零等两步综合题！'
  }}
};
const LV_NAME = ['', '基础（一~二上）', '进阶（二年级主力）', '挑战（三~四年级）'];
const MULDIV_SUBS = [{ id:'mix', label:'乘除混合' }, { id:'mult', label:'只练乘法' }, { id:'div', label:'只练除法' }];
const UNITREM_SUBS = [{ id:'mix', label:'综合挑战' }, { id:'rem', label:'有余数除法' }, { id:'unit', label:'单位换算' }];
const SPEED_SUBS = [{ id:'addsub', label:'加减口算' }, { id:'muldiv', label:'表内乘除' }, { id:'all', label:'四则全能' }];

function mathBestKey(){
  if (mathMode === 'speed') return 'math-speed-best-' + mathSub;
  return 'math-best-' + mathMode + '-' + ((mathMode === 'muldiv' || mathMode === 'unitrem') ? mathSub + '-' : '') + mathLv;
}
function mathBest(){ try { return parseInt(localStorage.getItem(mathBestKey()) || '0', 10) || 0; } catch (e) { return 0; } }
function mathSetBest(v){ try { if (v > mathBest()) localStorage.setItem(mathBestKey(), String(v)); } catch (e) {} }

function renderMathSubSeg(){
  const list = mathMode === 'muldiv'
    ? MULDIV_SUBS
    : mathMode === 'unitrem'
      ? UNITREM_SUBS
      : mathMode === 'speed'
        ? SPEED_SUBS
        : null;
  if (!list){ mathSubSeg.hidden = true; return; }
  if (!list.some(x => x.id === mathSub)) mathSub = list[0].id;
  mathSubSeg.hidden = false;
  mathSubSeg.innerHTML = list.map(x =>
    '<button class="hz-chip' + (x.id === mathSub ? ' on' : '') + '" data-act="math-sub" data-sub="' + x.id + '">' + x.label + '</button>'
  ).join('');
}

function setMathMode(m){
  stopAllSpeech();
  clearAppTimers();
  SP.running = false;
  mathMode = m;
  Array.from(mathModeSeg.children).forEach(b => {
    const on = b.dataset.mode === m;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  mathTableEl.hidden = m !== 'table';
  mathQuizEl.hidden = m === 'table';
  if (m === 'table'){ renderKtGrid(); return; }
  renderMathSubSeg();
  mathLevelSeg.hidden = (m === 'speed');
  if (m === 'speed') speedIntro();
  else mathIntro();
}
function setMathSub(sub){
  stopAllSpeech();
  clearAppTimers();
  SP.running = false;
  mathSub = sub;
  renderMathSubSeg();
  if (mathMode === 'speed') speedIntro();
  else mathIntro();
}
function setMathLv(lv){
  stopAllSpeech();
  clearAppTimers();
  mathLv = lv;
  Array.from(mathLevelSeg.children).forEach(b => b.classList.toggle('on', +b.dataset.lv === lv));
  mathIntro();
}
function mathIntro(){
  MK.started = false; MK.done = false; MK.locked = false; MK.isRetry = false;
  MK.idx = 0; MK.score = 0; MK.streak = 0; MK.maxStreak = 0; MK.wrong = []; MK.list = [];
  const meta = MATH_META[mathMode] || MATH_META.muldiv;
  const lvTag = ['', '★ 基础 · 一~二上', '★★ 进阶 · 二年级主力', '★★★ 挑战 · 三~四年级'][mathLv];
  const lessonHtml =
    mathMode === 'clock'
      ? renderClockLessonHtml(demoClock.h, demoClock.m)
      : mathMode === 'unitrem'
        ? renderUnitRemLessonHtml()
        : '';
  mathStage.innerHTML =
    lessonHtml +
    '<div class="math-intro-emoji">' + meta.emoji + '</div>' +
    '<div class="math-intro-title">' + meta.title + ' · ' + lvTag + '</div>' +
    '<div class="math-intro-desc">' + meta.desc[mathLv] + '<br>一共 ' + MATH_LEN + ' 道题，答对得 2 颗星星，连续答对会触发连击 🔥。</div>' +
    '<div class="btn-row"><button class="btn primary" data-act="math-start">开始闯关</button></div>' +
    '<div class="math-best">最好成绩 ' + mathBest() + ' / ' + MATH_LEN + '</div>';
}
function startMath(retryList){
  stopAllSpeech();
  clearAppTimers();
  MK.isRetry = Array.isArray(retryList) && retryList.length > 0;
  MK.list = MK.isRetry ? retryList.slice() : [];
  if (!MK.isRetry){
    for (let i = 0; i < MATH_LEN; i++) MK.list.push(genQuestion(mathMode, mathLv));
  }
  MK.idx = 0; MK.score = 0; MK.streak = 0; MK.maxStreak = 0; MK.wrong = [];
  MK.locked = false; MK.done = false; MK.started = true;
  renderMathQ();
}
function renderMathQ(){
  if (!MK.started || MK.done) return;
  const total = MK.list.length;
  if (MK.idx >= total){ finishMath(); return; }
  const q = MK.list[MK.idx];
  const meta = MATH_META[mathMode] || MATH_META.muldiv;
  const streakHtml = MK.streak >= 2 ? '<span class="math-streak">🔥 连对 ' + MK.streak + ' 题</span>' : '';
  const head =
    '<div class="math-meta"><span>' + meta.title + ' · ' + (MK.isRetry ? '错题重练' : LV_NAME[mathLv]) + '</span>' +
    streakHtml +
    '<span>第 ' + (MK.idx + 1) + ' / ' + total + ' 题　得分 <b>' + MK.score + '</b></span></div>' +
    '<div class="quiz-bar"><i style="width:' + (MK.idx / total * 100) + '%"></i></div>';

  let body = '';
  if (q.type === 'compare'){
    body =
      '<div class="math-cmp-row">' +
        '<div class="cmp-box">' + q.left.txt + '</div>' +
        '<div class="cmp-mid" id="cmpMid">?</div>' +
        '<div class="cmp-box">' + q.right.txt + '</div>' +
      '</div>' +
      '<div class="math-sub">比一比两边谁更大，选出正确符号</div>' +
      '<button class="speaker quiz-speaker" data-act="math-play" aria-label="听题目">🔊</button>' +
      '<div class="cmp-opts">' +
        q.opts.map((sym, i) => '<button class="cmp-btn" data-act="math-choose" data-i="' + i + '">' + sym + '</button>').join('') +
      '</div>';
  } else if (q.type === 'clock'){
    body =
      '<div class="math-clock-card">' +
        '<div class="mc-badge">' + q.badge + '</div>' +
        '<div class="mc-svg-wrap">' + q.clockSvg + '</div>' +
        '<div class="ms-text mc-text">' + q.text + '</div>' +
      '</div>' +
      '<button class="speaker quiz-speaker" data-act="math-play" aria-label="听题目">🔊</button>' +
      '<div class="options">' +
        q.opts.map((v, i) => '<button class="option opt-text" data-act="math-choose" data-i="' + i + '">' + v + '</button>').join('') +
      '</div>';
  } else if (q.type === 'unitrem'){
    body =
      '<div class="math-q opt-q-mid">' + (q.missing ? q.q : q.q + ' = ?') + '</div>' +
      '<div class="math-sub">点喇叭听题目，选出正确答案</div>' +
      '<button class="speaker quiz-speaker" data-act="math-play" aria-label="听题目">🔊</button>' +
      '<div class="options">' +
        q.opts.map((v, i) => '<button class="option opt-text" data-act="math-choose" data-i="' + i + '">' + v + '</button>').join('') +
      '</div>';
  } else if (q.type === 'story'){
    const isTextOpt = typeof q.opts[0] === 'string';
    body =
      '<div class="math-story">' +
        '<div class="ms-scene">' + q.scene + '</div>' +
        '<div class="ms-text">' + q.text + '</div>' +
        '<div id="msEqWrap"></div>' +
      '</div>' +
      '<button class="speaker quiz-speaker" data-act="math-play" aria-label="听题目">🔊</button>' +
      '<div class="options">' +
        q.opts.map((v, i) => '<button class="option' + (isTextOpt ? ' opt-text' : '') + '" data-act="math-choose" data-i="' + i + '">' + v + '</button>').join('') +
      '</div>';
  } else {
    body =
      '<div class="math-q">' + (q.missing ? q.q : q.q + ' = ?') + '</div>' +
      '<div class="math-sub">点喇叭听题目，再选出答案</div>' +
      '<button class="speaker quiz-speaker" data-act="math-play" aria-label="听题目">🔊</button>' +
      '<div class="options">' +
        q.opts.map((v, i) => '<button class="option" data-act="math-choose" data-i="' + i + '">' + v + '</button>').join('') +
      '</div>';
  }
  mathStage.innerHTML = head + body + '<div class="math-fb" id="mathFb"></div>';
  scheduleTask(() => speakZh(q.say, (q.type === 'story' || q.type === 'clock') ? 0.92 : 0.85), 320);
}
function onMathChoose(btn){
  if (MK.locked || MK.done || !MK.started) return;
  const q = MK.list[MK.idx];
  const val = q.opts[+btn.dataset.i];
  const fb = document.getElementById('mathFb');
  const all = mathStage.querySelectorAll('.option,.cmp-btn');
  MK.locked = true;
  all.forEach(b => { b.disabled = true; });
  if (q.type === 'compare'){
    const mid = document.getElementById('cmpMid');
    if (mid) mid.textContent = q.ans;
  }
  if (q.type === 'story'){
    const eqWrap = document.getElementById('msEqWrap');
    if (eqWrap) eqWrap.innerHTML = '<div class="ms-eq">✏️ ' + q.eq + '</div>';
  }
  if (val === q.ans){
    btn.classList.add('right');
    MK.score += 1;
    MK.streak += 1;
    if (MK.streak > MK.maxStreak) MK.maxStreak = MK.streak;
    addStars(2);
    beep('ok');
    confetti(MK.streak >= 3 ? 22 : 14);
    fb.textContent = '✅ 答对啦！' + (q.tip || '');
    speakZh('答对啦！', 0.9);
  } else {
    btn.classList.add('wrong');
    MK.streak = 0;
    MK.wrong.push(q);
    recordWrong({
      module: 'math',
      category: (MATH_META[mathMode] && MATH_META[mathMode].title) || mathMode,
      question: q.type === 'compare' ? q.left.txt + ' ○ ' + q.right.txt : ((q.type === 'story' || q.type === 'clock') ? (q.text || q.q) : q.q),
      correctAnswer: String(q.ans),
      userAnswer: String(val),
    });
    beep('no');
    const right = Array.from(all).find(b => q.opts[+b.dataset.i] === q.ans);
    if (right) right.classList.add('right');
    fb.textContent = '😊 正确答案是 ' + q.ans + '。' + (q.tip || '');
    speakZh('正确答案是' + (q.ans === '<' ? '小于号' : q.ans === '>' ? '大于号' : q.ans === '=' ? '等于号' : q.ans), 0.88);
  }
  const isLongQ = q.type === 'story' || q.type === 'clock' || q.type === 'unitrem';
  const nextDelay = val === q.ans ? (isLongQ ? 2100 : 1650) : (isLongQ ? 3800 : 2600);
  scheduleTask(() => { MK.locked = false; MK.idx += 1; renderMathQ(); }, nextDelay);
}
function finishMath(){
  MK.done = true; MK.locked = true;
  const total = MK.list.length;
  const score = MK.score;
  const rate = total ? score / total : 0;
  const stars = rate >= 0.9 ? 5 : rate >= 0.7 ? 3 : rate >= 0.5 ? 2 : 1;
  addStars(stars);
  recordEvent({
    module: 'math',
    action: 'quiz-finish',
    title: '数学 · ' + ((MATH_META[mathMode] && MATH_META[mathMode].title) || mathMode) + '（' + (LV_NAME[mathLv] || '') + '）',
    score,
    total,
    stars,
    detail: MK.wrong.length ? '错题 ' + MK.wrong.length + ' 道' : '全部答对',
  });
  if (!MK.isRetry) mathSetBest(score);
  const best = mathBest();
  const msg = score === total ? '全部答对，你就是数学小达人！'
    : rate >= 0.7 ? '非常棒，再冲刺一把就满分啦！'
    : rate >= 0.5 ? '做得不错，把错题再练一遍会更稳'
    : '没关系，先多练几题找找感觉！';
  const wrongHtml = MK.wrong.length
    ? '<div class="result-msg">这几道再想想：</div><div class="wrong-list">' +
      MK.wrong.map(w => '<span class="wrong-chip">' + (w.missing ? w.q.replace('?', w.ans) : (w.type === 'compare' ? w.left.txt + ' ' + w.ans + ' ' + w.right.txt : w.q + ' = ' + w.ans)) + '</span>').join('') + '</div>'
    : '';
  mathStage.innerHTML =
    '<div class="math-intro-emoji">' + (rate >= 0.9 ? '🏆' : rate >= 0.7 ? '🎉' : '💪') + '</div>' +
    '<div class="math-intro-title">答对 ' + score + ' / ' + total + ' 题</div>' +
    '<div class="result-stars">' + '⭐'.repeat(stars) + '</div>' +
    (MK.maxStreak >= 3 ? '<div style="margin-top:6px"><span class="math-streak">🔥 最高连对 ' + MK.maxStreak + ' 题</span></div>' : '') +
    '<div class="result-msg">' + msg + '</div>' +
    wrongHtml +
    '<div class="btn-row">' +
      '<button class="btn primary" data-act="math-start">🔁 再练一轮</button>' +
      (MK.wrong.length ? '<button class="btn mint" data-act="math-retry-wrong">🎯 只练错题（' + MK.wrong.length + '道）</button>' : '') +
    '</div>' +
    (!MK.isRetry ? '<div class="math-best">最好成绩 ' + best + ' / ' + MATH_LEN + '</div>' : '');
  if (rate >= 0.7) confetti(42);
  speakZh(rate >= 0.8 ? '太棒了，继续保持！' : '继续加油，下次会更好！', 0.9);
}

/* ---------- 6. 60秒口算极速挑战 ---------- */
function genSpeedQ(){
  const mode = mathSub === 'all' ? (Math.random() < 0.5 ? 'addsub' : 'muldiv') : mathSub;
  if (mode === 'addsub'){
    if (Math.random() < 0.55){
      const a = mRand(3, 35), b = mRand(2, 25);
      return { q: a + ' + ' + b, ans: a + b };
    }
    const a = mRand(12, 48), b = mRand(2, a - 2);
    return { q: a + ' - ' + b, ans: a - b };
  }
  if (Math.random() < 0.55){
    const a = mRand(2, 9), b = mRand(2, 9);
    return { q: a + ' × ' + b, ans: a * b };
  }
  const b = mRand(2, 9), q = mRand(2, 9);
  return { q: (b * q) + ' ÷ ' + b, ans: q };
}
function speedIntro(){
  SP.running = false; SP.done = false;
  const subLabel = (SPEED_SUBS.find(x => x.id === mathSub) || SPEED_SUBS[0]).label;
  mathStage.innerHTML =
    '<div class="math-intro-emoji">⚡</div>' +
    '<div class="math-intro-title">60 秒口算极速挑战 · ' + subLabel + '</div>' +
    '<div class="math-intro-desc">60 秒内尽可能多地答对口算题！<br>直接点下面的大数字键盘，输入正确会自动跳下一题。</div>' +
    '<div class="btn-row"><button class="btn primary" data-act="math-speed-start">🚀 开始 60 秒挑战</button></div>' +
    '<div class="math-best">个人最高纪录：答对 ' + mathBest() + ' 题</div>';
}
function startSpeed(){
  stopAllSpeech();
  clearAppTimers();
  SP.running = true; SP.done = false; SP.time = 60;
  SP.score = 0; SP.streak = 0; SP.maxStreak = 0; SP.wrong = 0;
  SP.input = ''; SP.locked = false;
  SP.cur = genSpeedQ();
  renderSpeed();
  mathSpeedIv = trackInterval(() => {
    if (!SP.running){ clearTrackedInterval(mathSpeedIv); mathSpeedIv = null; return; }
    SP.time -= 1;
    const tEl = document.getElementById('spTimer');
    if (tEl){
      tEl.textContent = '⏱ ' + SP.time + 's';
      tEl.classList.toggle('low', SP.time <= 10);
    }
    if (SP.time <= 0){
      clearTrackedInterval(mathSpeedIv);
      mathSpeedIv = null;
      finishSpeed();
    }
  }, 1000);
}
function renderSpeed(){
  if (!SP.running) return;
  mathStage.innerHTML =
    '<div class="sp-hud">' +
      '<div class="sp-timer' + (SP.time <= 10 ? ' low' : '') + '" id="spTimer">⏱ ' + SP.time + 's</div>' +
      '<div class="sp-stat">答对 <b id="spScore">' + SP.score + '</b> 题</div>' +
      '<div class="sp-stat" id="spCombo">' + (SP.streak >= 2 ? '🔥 ' + SP.streak + ' 连击' : '⚡ 加油') + '</div>' +
    '</div>' +
    '<div class="sp-q" id="spQ">' + SP.cur.q + ' = ?</div>' +
    '<div class="sp-ans" id="spAns">' + (SP.input || '?') + '</div>' +
    '<div class="sp-pad">' +
      ['1','2','3','4','5','6','7','8','9'].map(n => '<button class="sp-key" data-act="math-sp-key" data-k="' + n + '">' + n + '</button>').join('') +
      '<button class="sp-key fn" data-act="math-sp-key" data-k="del">⌫</button>' +
      '<button class="sp-key" data-act="math-sp-key" data-k="0">0</button>' +
      '<button class="sp-key go" data-act="math-sp-key" data-k="ok">确定</button>' +
    '</div>' +
    '<button class="sp-skip" data-act="math-sp-skip">跳过这题 →</button>';
}
function updateSpeedView(){
  const qEl = document.getElementById('spQ');
  const aEl = document.getElementById('spAns');
  const sEl = document.getElementById('spScore');
  const cEl = document.getElementById('spCombo');
  if (qEl) qEl.textContent = SP.cur.q + ' = ?';
  if (aEl){ aEl.textContent = SP.input || '?'; aEl.classList.remove('ok', 'no'); }
  if (sEl) sEl.textContent = SP.score;
  if (cEl) cEl.textContent = SP.streak >= 2 ? '🔥 ' + SP.streak + ' 连击' : '⚡ 加油';
}
function onSpeedKey(k){
  if (!SP.running || SP.locked) return;
  const aEl = document.getElementById('spAns');
  if (k === 'del'){
    SP.input = SP.input.slice(0, -1);
    updateSpeedView();
    return;
  }
  const ansStr = String(SP.cur.ans);
  if (k === 'ok'){
    if (!SP.input) return;
    if (SP.input === ansStr){
      speedHit();
    } else {
      SP.streak = 0; SP.wrong += 1;
      beep('no');
      if (aEl){ aEl.classList.add('no'); }
      SP.locked = true;
      scheduleTask(() => { SP.locked = false; SP.input = ''; updateSpeedView(); }, 300);
    }
    return;
  }
  if (SP.input.length >= 3) return;
  SP.input += k;
  if (aEl) aEl.textContent = SP.input;
  if (SP.input === ansStr){
    speedHit();
  } else if (SP.input.length >= ansStr.length){
    SP.streak = 0; SP.wrong += 1;
    beep('no');
    if (aEl) aEl.classList.add('no');
    SP.locked = true;
    scheduleTask(() => { SP.locked = false; SP.input = ''; updateSpeedView(); }, 320);
  }
}
function speedHit(){
  SP.locked = true;
  SP.score += 1;
  SP.streak += 1;
  if (SP.streak > SP.maxStreak) SP.maxStreak = SP.streak;
  beep('ok');
  const aEl = document.getElementById('spAns');
  if (aEl) aEl.classList.add('ok');
  if (SP.score % 5 === 0) confetti(12);
  scheduleTask(() => {
    if (!SP.running) return;
    SP.locked = false;
    SP.input = '';
    SP.cur = genSpeedQ();
    updateSpeedView();
  }, 180);
}
function onSpeedSkip(){
  if (!SP.running || SP.locked) return;
  SP.streak = 0; SP.wrong += 1; SP.input = '';
  SP.cur = genSpeedQ();
  updateSpeedView();
}
function finishSpeed(){
  SP.running = false; SP.done = true;
  const prevBest = mathBest();
  const isNew = SP.score > prevBest && SP.score > 0;
  mathSetBest(SP.score);
  const stars = SP.score >= 25 ? 6 : SP.score >= 15 ? 4 : SP.score >= 8 ? 2 : (SP.score > 0 ? 1 : 0);
  if (stars > 0) addStars(stars);
  recordEvent({
    module: 'math',
    action: 'speed-finish',
    title: '数学 · 60 秒极速口算',
    score: SP.score,
    total: SP.score + SP.wrong,
    stars,
    detail: '答对 ' + SP.score + ' 题 · 跳过/错 ' + SP.wrong + ' 题 · 最高连击 ' + SP.maxStreak,
  });
  const medal = SP.score >= 25 ? '🏆 金牌口算王' : SP.score >= 15 ? '🥈 银牌小快手' : SP.score >= 8 ? '🥉 铜牌进步星' : '💪 继续加油';
  mathStage.innerHTML =
    '<div class="math-intro-emoji">' + (SP.score >= 25 ? '🏆' : SP.score >= 15 ? '🥈' : SP.score >= 8 ? '🥉' : '💪') + '</div>' +
    '<div class="math-intro-title">60 秒答对 ' + SP.score + ' 题！</div>' +
    '<div class="result-msg" style="font-weight:800;color:#1d7d58">' + medal + (isNew ? ' · 🎉 刷新个人纪录！' : '') + '</div>' +
    (stars ? '<div class="result-stars">' + '⭐'.repeat(stars) + '</div>' : '') +
    (SP.maxStreak >= 3 ? '<div style="margin-top:6px"><span class="math-streak">🔥 最高连击 ' + SP.maxStreak + ' 题</span></div>' : '') +
    '<div class="btn-row"><button class="btn primary" data-act="math-speed-start">⚡ 再挑战一次</button></div>' +
    '<div class="math-best">个人最高纪录：答对 ' + mathBest() + ' 题</div>';
  if (SP.score >= 8) confetti(45);
  speakZh('时间到！你一共答对了' + SP.score + '道题，太棒了！', 0.9);
}



  const offTimers = onClearTimers(() => {
    if (mathSpeedIv) {
      clearTrackedInterval(mathSpeedIv);
      mathSpeedIv = null;
    }
  });

  const onClick = (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {
    case 'math-mode': {
      setMathMode(t.dataset.mode);
      break;
    }
    case 'math-sub': {
      setMathSub(t.dataset.sub);
      break;
    }
    case 'math-level': {
      setMathLv(parseInt(t.dataset.lv, 10) || 1);
      break;
    }
    case 'math-start': {
      startMath();
      break;
    }
    case 'math-lesson-say': {
      if (t.dataset.say) speakZh(t.dataset.say, 0.93);
      break;
    }
    case 'math-clk-adj': {
      const dh = parseInt(t.dataset.dh || '0', 10) || 0;
      const dm = parseInt(t.dataset.dm || '0', 10) || 0;
      let total = ((demoClock.h % 12) * 60 + demoClock.m + dh * 60 + dm) % 720;
      if (total < 0) total += 720;
      demoClock.h = Math.floor(total / 60) || 12;
      demoClock.m = total % 60;
      mathIntro();
      speakZh(demoClock.m === 0 ? demoClock.h + '点整' : demoClock.m === 30 ? demoClock.h + '点半' : demoClock.h + '点' + demoClock.m + '分', 0.9);
      break;
    }
    case 'math-clk-rand': {
      demoClock.h = mRand(1, 12);
      demoClock.m = mRand(0, 11) * 5;
      mathIntro();
      speakZh(demoClock.m === 0 ? demoClock.h + '点整' : demoClock.m === 30 ? demoClock.h + '点半' : demoClock.h + '点' + demoClock.m + '分', 0.9);
      break;
    }
    case 'math-retry-wrong': {
      if (MK.wrong.length) startMath(MK.wrong);
      break;
    }
    case 'math-play': {
      const qq = MK.list[MK.idx];
      if (qq) speakZh(qq.say, qq.type === 'story' ? 0.92 : 0.85);
      break;
    }
    case 'math-choose': {
      onMathChoose(t);
      break;
    }
    case 'math-kt': {
      ktSay(parseInt(t.dataset.a, 10), parseInt(t.dataset.b, 10));
      break;
    }
    case 'math-kt-play': {
      ktSay(ktSel.a, ktSel.b);
      break;
    }
    case 'math-kt-row': {
      ktPlayRow();
      break;
    }
    case 'math-kt-mask': {
      ktToggleMask();
      break;
    }
    case 'math-speed-start': {
      startSpeed();
      break;
    }
    case 'math-sp-key': {
      onSpeedKey(t.dataset.k);
      break;
    }
    case 'math-sp-skip': {
      onSpeedSkip();
      break;
    }

    }
  };
  const onKeyDown = (e) => {
    if (mathMode === 'speed' && SP.running) {
      if (e.key >= '0' && e.key <= '9') { e.preventDefault(); onSpeedKey(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); onSpeedKey('del'); }
      else if (e.key === 'Enter') { e.preventDefault(); onSpeedKey('ok'); }
    }
  };

  root.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeyDown);

  setMathMode(mathMode);

  return () => {
    SP.running = false;
    offTimers();
    root.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKeyDown);
  };
}
