import { addStars } from '../../core/stars';
import { beep, confetti } from '../../core/sfx';
import { speakZh, stopAllSpeech } from '../../core/speech';
import { clearAppTimers, scheduleTask } from '../../core/timers';
import { scrollCardIntoView, shuffle } from '../../core/dom';
import { recordEvent, recordWrong } from '../../core/telemetry';

export function mount(root) {
/* ===================== 拼音 ===================== */
const PY_DATA = {
  shengmu: [
    {p:'b',e:'玻'},{p:'p',e:'坡'},{p:'m',e:'摸'},{p:'f',e:'佛'},
    {p:'d',e:'得'},{p:'t',e:'特'},{p:'n',e:'讷'},{p:'l',e:'勒'},
    {p:'g',e:'哥'},{p:'k',e:'科'},{p:'h',e:'喝'},
    {p:'j',e:'基'},{p:'q',e:'欺'},{p:'x',e:'希'},
    {p:'zh',e:'知'},{p:'ch',e:'吃'},{p:'sh',e:'诗'},{p:'r',e:'日'},
    {p:'z',e:'资'},{p:'c',e:'刺'},{p:'s',e:'思'},{p:'y',e:'衣'},{p:'w',e:'屋'}
  ],
  yunmu: [
    {p:'a',e:'啊'},{p:'o',e:'哦'},{p:'e',e:'鹅'},{p:'i',e:'衣'},{p:'u',e:'乌'},{p:'ü',e:'迂'},
    {p:'ai',e:'哀'},{p:'ei',e:'诶'},{p:'ui',e:'威'},{p:'ao',e:'凹'},{p:'ou',e:'欧'},{p:'iu',e:'优'},
    {p:'ie',e:'耶'},{p:'üe',e:'约'},{p:'er',e:'儿'},
    {p:'an',e:'安'},{p:'en',e:'恩'},{p:'in',e:'因'},{p:'un',e:'温'},{p:'ün',e:'晕'},
    {p:'ang',e:'肮'},{p:'eng',e:'灯'},{p:'ing',e:'英'},{p:'ong',e:'红'}
  ],
  zhengti: [
    {p:'zhi',e:'知'},{p:'chi',e:'吃'},{p:'shi',e:'十'},{p:'ri',e:'日'},
    {p:'zi',e:'字'},{p:'ci',e:'刺'},{p:'si',e:'四'},
    {p:'yi',e:'一'},{p:'wu',e:'五'},{p:'yu',e:'鱼'},
    {p:'ye',e:'叶'},{p:'yue',e:'月'},{p:'yuan',e:'圆'},
    {p:'yin',e:'音'},{p:'yun',e:'云'},{p:'ying',e:'鹰'}
  ]
};
const pyGrid = document.getElementById('pyGrid');
const pyDetail = document.getElementById('pyDetail');
const pyCats = document.getElementById('pyCats');
let pyCat = 'shengmu', pyIdx = 0;

function renderPinyin(){
  Array.from(pyCats.children).forEach(b => b.classList.toggle('on', b.dataset.cat === pyCat));
  const list = PY_DATA[pyCat];
  pyGrid.innerHTML = '';
  list.forEach((it, i) => {
    const b = document.createElement('button');
    b.className = 'py-tile' + (i === pyIdx ? ' active' : '');
    b.dataset.act = 'py-open';
    b.dataset.i = i;
    b.innerHTML = '<span class="pt-p">' + it.p + '</span><span class="pt-e">' + it.e + '</span>';
    pyGrid.appendChild(b);
  });
  updatePyDetail();
}

function updatePyDetail(){
  const it = PY_DATA[pyCat][pyIdx];
  const isShengmu = pyCat === 'shengmu';
  pyDetail.innerHTML =
    '<div class="py-big">' + it.p + '</div>' +
    '<div class="py-side">' +
      '<div class="py-ex">读作「' + it.e + '」的音</div>' +
      '<div class="py-note">' + (isShengmu ? '🔊 标准普通话·声母呼读音，拼读时又轻又短' : '🔊 标准普通话·点一下听听这个韵母') + '</div>' +
      '<button class="btn primary" data-act="py-say">🔊 读一读</button>' +
    '</div>';
  Array.from(pyGrid.children).forEach((b, i) => {
    b.classList.toggle('active', i === pyIdx);
  });
}

/* ===================== 拼音：组合规则 / 标调 ===================== */
const pyTabs = document.getElementById('pyTabs');
const pyCards = document.getElementById('pyCards');
const pyRule = document.getElementById('pyRule');
const pyTone = document.getElementById('pyTone');
const pyToneQuiz = document.getElementById('pyToneQuiz');
let pyMode = 'cards';

function setPyMode(m){
  stopAllSpeech();
  clearAppTimers();
  pyMode = m;
  Array.from(pyTabs.children).forEach(b => {
    const on = b.dataset.mode === m;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  pyCards.hidden = m !== 'cards';
  pyRule.hidden = m !== 'rule';
  pyTone.hidden = m !== 'tone';
  if (pyTest) pyTest.hidden = m !== 'test';
  if (m === 'cards') renderPinyin();
  if (m === 'tone') renderToneQuiz();
  if (m === 'test' && pyTest) renderPyTest();
}

const TONE_MARK = {
  a: ['ā','á','ǎ','à'], o: ['ō','ó','ǒ','ò'], e: ['ē','é','ě','è'],
  i: ['ī','í','ǐ','ì'], u: ['ū','ú','ǔ','ù'], ü: ['ǖ','ǘ','ǚ','ǜ']
};
const TONE_NAME = ['一声','二声','三声','四声'];

function markAt(syl, pos, tone){
  const ch = syl[pos];
  const arr = TONE_MARK[ch];
  if (!arr) return syl;
  return syl.slice(0, pos) + arr[tone - 1] + syl.slice(pos + 1);
}

function tonePos(syl){
  if (syl.indexOf('a') >= 0) return syl.indexOf('a');
  if (syl.indexOf('o') >= 0) return syl.indexOf('o');
  if (syl.indexOf('e') >= 0) return syl.indexOf('e');
  if (/iu$|ui$/.test(syl)) return syl.length - 1;
  const vs = 'aeiouü';
  for (let i = syl.length - 1; i >= 0; i--) if (vs.indexOf(syl[i]) >= 0) return i;
  return -1;
}

function toneReason(syl){
  if (syl.indexOf('a') >= 0) return '有 a 不放过，声调标在 a 上。';
  if (syl.indexOf('o') >= 0) return '没 a 就找 o，声调标在 o 上。';
  if (syl.indexOf('e') >= 0) return '没 a 就找 e，声调标在 e 上。';
  if (/iu$/.test(syl)) return 'i u 并列，声调标在后面那个 u 上。';
  if (/ui$/.test(syl)) return 'i u 并列，声调标在后面那个 i 上。';
  return '只有单个韵母，声调就标在它上面。';
}

const TONE_ITEMS = [
  { s:'liu',  t:4, ex:'六' },
  { s:'gui',  t:1, ex:'龟' },
  { s:'xie',  t:3, ex:'写' },
  { s:'hua',  t:1, ex:'花' },
  { s:'nü',   t:3, ex:'女' },
  { s:'duo',  t:1, ex:'多' },
  { s:'juan', t:4, ex:'卷' },
  { s:'shui', t:3, ex:'水' },
  { s:'hao',  t:3, ex:'好' },
  { s:'lüe',  t:4, ex:'略' }
];

let toneIdx = 0, toneScore = 0, toneLocked = false, toneAnswered = false;

function toneOptions(item){
  const pos = tonePos(item.s);
  const vs = 'aeiouü';
  const positions = [];
  for (let i = 0; i < item.s.length; i++) if (vs.indexOf(item.s[i]) >= 0) positions.push(i);
  let opts = positions.map(p => markAt(item.s, p, item.t));
  opts = Array.from(new Set(opts));
  const correct = markAt(item.s, pos, item.t);
  if (opts.length < 3){
    const other = item.t === 1 ? 2 : 1;
    const wrongTone = markAt(item.s, positions[0], other);
    if (opts.indexOf(wrongTone) < 0) opts.push(wrongTone);
    if (opts.indexOf(item.s) < 0) opts.push(item.s);
  }
  opts = opts.slice(0, 3);
  return { correct: correct, options: shuffle(opts) };
}

function renderToneQuiz(){
  toneLocked = false; toneAnswered = false;
  if (toneIdx >= TONE_ITEMS.length){
    const rate = Math.round(toneScore / TONE_ITEMS.length * 100);
    let word = '再练一轮会更好';
    if (rate >= 90) word = '标调小达人就是你';
    else if (rate >= 70) word = '很稳啦，再练几遍就满分';
    pyToneQuiz.innerHTML =
      '<div class="tone-done">' +
        '<b>' + toneScore + ' / ' + TONE_ITEMS.length + '</b>' +
        '<div class="tone-hint">' + word + '</div>' +
        '<button class="btn primary" data-act="tone-restart" style="margin-top:12px">🔁 再练一次</button>' +
      '</div>';
    return;
  }
  const item = TONE_ITEMS[toneIdx];
  const built = toneOptions(item);
  pyToneQuiz.dataset.correct = built.correct;
  pyToneQuiz.innerHTML =
    '<div class="tone-top"><span>给音节标声调</span><span>第 ' + (toneIdx + 1) + ' / ' + TONE_ITEMS.length + ' 题</span></div>' +
    '<div class="tone-syl-row"><div class="tone-syl">' + item.s + '</div>' +
      '<button class="tone-play" data-act="say-zh" data-z="' + item.ex + '" aria-label="听一听">🔊</button></div>' +
    '<div class="tone-hint">「' + item.ex + '」的读音，第' + ['一','二','三','四'][item.t - 1] + '声</div>' +
    '<div class="tone-opts">' +
      built.options.map(o => '<button class="tone-opt" data-act="tone-choose" data-v="' + o + '">' + o + '</button>').join('') +
    '</div>' +
    '<div class="tone-fb" id="toneFb">选一个标对了声调的写法</div>';
}

function onToneChoose(btn){
  if (toneAnswered || toneLocked) return;
  toneAnswered = true;
  const correct = pyToneQuiz.dataset.correct;
  const right = btn.dataset.v === correct;
  const fb = document.getElementById('toneFb');
  if (right){
    toneScore += 1;
    btn.classList.add('ok');
    if (fb){ fb.innerHTML = '✅ 对啦！' + toneReason(TONE_ITEMS[toneIdx].s); }
    beep('ok');
  } else {
    btn.classList.add('no');
    Array.from(pyToneQuiz.querySelectorAll('.tone-opt')).forEach(b => { if (b.dataset.v === correct) b.classList.add('ok'); });
    if (fb){ fb.innerHTML = '❗ 正确写法是 <b style="color:#16925f;font-size:15px">' + correct + '</b>。' + toneReason(TONE_ITEMS[toneIdx].s); }
    beep('no');
  }
  toneLocked = true;
  scheduleTask(() => { toneIdx += 1; renderToneQuiz(); }, right ? 1200 : 1900);
}

/* ===================== 拼音：规则朗读 ===================== */
const COMBINE_SAY = [
  '两拼法。声母加韵母，前音轻短，后音重，两音相连猛一碰。比如玻加啊，拼成爸。',
  '三拼法。声母、介母、韵母，一口气连起来读。比如基加衣加啊，拼成家。',
  '迂遇见基、欺、希，要去掉两点。小口诀：基欺希真淘气，见了迂眼就挖去。去掉两点，还读迂的音。',
  '讷、勒跟迂相拼，两点要保留。比如讷加迂，女；勒加迂，绿。',
  '有些音节没有声母，就要请衣和屋来帮忙。衣开头的音节，前面加上衣；屋开头的音节，前面加上屋；迂开头的音节，前面加上迂。',
  '谁不能跟谁拼？第一，玻、坡、摸、佛不跟迂相拼。第二，哥、科、喝，知、吃、诗、日，资、次、思不跟衣、迂相拼。第三，基、欺、希只跟衣、迂做朋友。',
  '特殊韵母儿，自己就是一个音节，从来不跟声母相拼。'
];
const TONE_SAY = [
  '先找啊。一个音节里有啊，声调就标在啊上。比如包、快、卷。',
  '没有啊，就找哦或者鹅。比如多、哥、略。',
  '衣乌并列，声调标在后面那个字母上。比如六、龟、水。',
  '衣上标调要去掉点；迂上标调保留两点，比如女。轻声不标调，像吗。'
];
const RHYME_SAY = '有啊不放过，没啊找哦鹅；衣乌并列标在后，单个韵母不用说。';

function addRuleSayButtons(){
  Array.from(document.querySelectorAll('#pyRule .rule-card')).forEach((card, i) => {
    if (card.querySelector('.rule-say')) return;
    const top = card.querySelector('.rule-top');
    if (!top) return;
    const b = document.createElement('button');
    b.className = 'rule-say';
    b.dataset.act = 'say-rule';
    b.dataset.kind = 'combine';
    b.dataset.i = i;
    b.setAttribute('aria-label', '朗读这条规则');
    b.textContent = '🔊';
    top.appendChild(b);
  });
  Array.from(document.querySelectorAll('#pyTone .rule-card')).forEach((card, i) => {
    if (card.querySelector('.rule-say')) return;
    const top = card.querySelector('.rule-top');
    if (!top) return;
    const b = document.createElement('button');
    b.className = 'rule-say';
    b.dataset.act = 'say-rule';
    b.dataset.kind = 'tone';
    b.dataset.i = i;
    b.setAttribute('aria-label', '朗读这条规则');
    b.textContent = '🔊';
    top.appendChild(b);
  });
}
addRuleSayButtons();

/* ===================== 拼音小测试 ===================== */
const pyTest = document.getElementById('pyTest');

const PY_TWO = [
  { zi:'爸', syl:'ba', sm:'b', ym:'a', emoji:'👨' },
  { zi:'妈', syl:'ma', sm:'m', ym:'a', emoji:'👩' },
  { zi:'狗', syl:'gou', sm:'g', ym:'ou', emoji:'🐶' },
  { zi:'猫', syl:'mao', sm:'m', ym:'ao', emoji:'🐱' },
  { zi:'牛', syl:'niu', sm:'n', ym:'iu', emoji:'🐮' },
  { zi:'门', syl:'men', sm:'m', ym:'en', emoji:'🚪' },
  { zi:'跑', syl:'pao', sm:'p', ym:'ao', emoji:'🏃' },
  { zi:'写', syl:'xie', sm:'x', ym:'ie', emoji:'✍️' }
];
const PY_THREE = [
  { zi:'家', syl:'jia', sm:'j', jm:'i', ym:'a', emoji:'🏠' },
  { zi:'花', syl:'hua', sm:'h', jm:'u', ym:'a', emoji:'🌸' },
  { zi:'雪', syl:'xue', sm:'x', jm:'ü', ym:'e', emoji:'❄️' },
  { zi:'船', syl:'chuan', sm:'ch', jm:'u', ym:'an', emoji:'🚢' },
  { zi:'桥', syl:'qiao', sm:'q', jm:'i', ym:'ao', emoji:'🌉' },
  { zi:'光', syl:'guang', sm:'g', jm:'u', ym:'ang', emoji:'💡' }
];
const PY_ZT = [
  { zi:'知', syl:'zhi' }, { zi:'吃', syl:'chi' }, { zi:'日', syl:'ri' }, { zi:'字', syl:'zi' },
  { zi:'四', syl:'si' }, { zi:'一', syl:'yi' }, { zi:'五', syl:'wu' }, { zi:'鱼', syl:'yu' },
  { zi:'叶', syl:'ye' }, { zi:'月', syl:'yue' }, { zi:'圆', syl:'yuan' }, { zi:'云', syl:'yun' },
  { zi:'鹰', syl:'ying' }
];
const PY_WRITE = [
  { zi:'包', syl:'bao' }, { zi:'快', syl:'kuai' }, { zi:'水', syl:'shui' }, { zi:'卷', syl:'juan' },
  { zi:'多', syl:'duo' }, { zi:'六', syl:'liu' }, { zi:'云', syl:'yun' }, { zi:'花', syl:'hua' }
];
const PY_SM_POOL = ['b','p','m','f','d','t','n','l','g','k','h','j','q','x','zh','ch','sh','r','z','c','s'];
const PY_YM_POOL = ['a','o','e','i','u','ü','ai','ei','ao','ou','iu','ie','an','en','in','un','ang','eng','ing','ong'];
const PY_JM_POOL = ['i','u','ü'];

const PY_TEST = {
  started: false, list: [], idx: 0, score: 0, wrong: [], sel: {},
  answered: false, ok: false, starsGiven: false
};

function pyPickOptions(pool, correct, n){
  const others = pool.filter(x => x !== correct);
  const picked = shuffle(others).slice(0, n - 1);
  return shuffle(picked.concat([correct]));
}

function buildPySession(){
  const two = shuffle(PY_TWO).slice(0, 3);
  const three = shuffle(PY_THREE).slice(0, 3);
  const zt = shuffle(PY_ZT).slice(0, 2);
  const wr = shuffle(PY_WRITE).slice(0, 2);
  const list = [];
  two.forEach(it => list.push({
    t: 'two', it,
    smOpts: pyPickOptions(PY_SM_POOL, it.sm, 4),
    ymOpts: pyPickOptions(PY_YM_POOL, it.ym, 4)
  }));
  three.forEach(it => list.push({
    t: 'three', it,
    smOpts: pyPickOptions(PY_SM_POOL, it.sm, 4),
    jmOpts: PY_JM_POOL.slice(),
    ymOpts: pyPickOptions(PY_YM_POOL, it.ym, 4)
  }));
  zt.forEach(it => list.push({
    t: 'zt', it,
    opts: shuffle([it.syl].concat(shuffle(PY_ZT.filter(x => x.syl !== it.syl)).slice(0, 3).map(x => x.syl)))
  }));
  wr.forEach(it => list.push({ t:'write', it }));
  return shuffle(list);
}

function startPyTest(){
  const st = PY_TEST;
  st.started = true;
  st.list = buildPySession();
  st.idx = 0; st.score = 0; st.wrong = []; st.sel = {};
  st.answered = false; st.ok = false; st.starsGiven = false;
  renderPyTest();
  pySayCurrent();
}

function pySayCurrent(){
  const q = PY_TEST.list[PY_TEST.idx];
  if (!q) return;
  scheduleTask(() => speakZh(q.it.zi, 0.8), 260);
}

function pyFullCount(){
  try { return parseInt(localStorage.getItem('py-full-count') || '0', 10) || 0; } catch (e) { return 0; }
}
function pySetFullCount(v){
  try { localStorage.setItem('py-full-count', String(v)); } catch (e) {}
}
function pyGiftTimes(){
  try { return parseInt(localStorage.getItem('py-gift-times') || '0', 10) || 0; } catch (e) { return 0; }
}
function pySetGiftTimes(v){
  try { localStorage.setItem('py-gift-times', String(v)); } catch (e) {}
  return v;
}
function showPyReward(times){
  if (document.querySelector('.reward-mask')) return;
  const mask = document.createElement('div');
  mask.className = 'reward-mask';
  mask.innerHTML =
    '<div class="reward-card">' +
      '<div class="reward-emoji">🎁</div>' +
      '<div class="reward-title">恭喜你累计满分 <b>50</b> 次<br>可得小礼物一份</div>' +
      '<div class="reward-badge">🎁 第 <b>' + times + '</b> 次获得小礼物</div>' +
      '<div class="reward-sub">累计满分 50 次啦！<br>把这张奖状给爸爸妈妈看看，' +
      '就可以领到属于你的小礼物 🎀</div>' +
      '<button class="btn primary reward-btn" data-act="reward-claim">收下小礼物 🎉</button>' +
      '<button class="reward-close" data-act="reward-close">下次再说</button>' +
    '</div>';
  document.body.appendChild(mask);
  confetti(40);
  beep('ok');
}
function closePyReward(){
  const m = document.querySelector('.reward-mask');
  if (m) m.remove();
}

function formatPyFormed(sm, jm, ym){
  const raw = (sm || '') + (jm || '') + (ym || '');
  if (!raw) return '?';
  return raw.replace(/^([jqx])ü/, '$1u');
}
function escAttr(s){
  return String(s || '').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function pyBest(){
  try { return parseInt(localStorage.getItem('py-best') || '0', 10) || 0; } catch (e) { return 0; }
}
function pySetBest(v){
  try { if (v > pyBest()) localStorage.setItem('py-best', String(v)); } catch (e) {}
}

function renderPyTest(){
  if (!pyTest) return;
  const st = PY_TEST;
  if (st.renderedIdx !== st.idx){
    st.renderedIdx = st.idx;
    st.sel = {};
    st.answered = false;
    st.ok = false;
    st.pick = '';
  }
  if (!st.started){
    pyTest.innerHTML =
      '<div class="pt-stage">' +
        '<div class="pt-zi">🎤</div>' +
        '<div style="font-size:20px;font-weight:800;margin-top:8px">拼音小测试</div>' +
        '<div class="pt-sub">一共 10 道题，考考你：<br>二拼法 · 三拼法 · 整体认读 · 听音写音节</div>' +
        '<div class="pt-actions"><button class="btn primary" data-act="pt-start">开始测试</button></div>' +
        '<div class="pt-sub" style="margin-top:14px">最好成绩 ' + pyBest() + ' / 10</div>' +
      '</div>';
    return;
  }
  if (st.idx >= st.list.length){
    const rate = st.score;
    if (!st.starsGiven){
      st.starsGiven = true;
      pySetBest(rate);
      const pyStars = rate >= 8 ? 2 : rate >= 5 ? 1 : 0;
      if (pyStars > 0) addStars(pyStars);
      recordEvent({
        module: 'pinyin',
        action: 'quiz-finish',
        title: '拼音小测试',
        score: rate,
        total: st.list.length,
        stars: pyStars,
        detail: st.wrong.length ? '错题：' + st.wrong.map(w => w.zi + '(' + w.syl + ')').join('、') : '全部答对',
      });
      if (rate >= 8) confetti(26);
      // 隐藏奖励：累计满分 50 次触发，确认领取后再清零重新累计
      if (rate === st.list.length && rate > 0){
        const cnt = pyFullCount() + 1;
        pySetFullCount(cnt);
        if (cnt >= 50){
          const times = pyGiftTimes() + 1;
          scheduleTask(() => showPyReward(times), 700);
        }
      }
    }
    let tip = '再练一次会更好';
    if (rate >= 9) tip = '拼音小达人，全对啦！';
    else if (rate >= 7) tip = '很不错，再练几遍就满分';
    const wrongHtml = st.wrong.length
      ? '<div class="pt-wrongs"><b>这几个再读一读：</b><br>' + st.wrong.map(w => w.zi + ' → ' + w.syl).join('　') + '</div>'
      : '';
    pyTest.innerHTML =
      '<div class="pt-result">' +
        '<div class="pt-zi">' + (rate >= 9 ? '🏆' : '💪') + '</div>' +
        '<div class="pt-big">' + rate + ' / ' + st.list.length + '</div>' +
        '<div class="pt-sub">' + tip + '</div>' +
        wrongHtml +
        '<div class="pt-actions"><button class="btn primary" data-act="pt-again">🔁 再测一次</button></div>' +
        '<div class="pt-sub" style="margin-top:12px">最好成绩 ' + pyBest() + ' / ' + st.list.length + '</div>' +
      '</div>';
    return;
  }

  const q = st.list[st.idx];
  const it = q.it;
  const head =
    '<div class="pt-head"><span>拼音小测试</span><span>第 ' + (st.idx + 1) + ' / ' + st.list.length + ' 题</span></div>' +
    '<div class="pt-bar"><i style="width:' + Math.round(st.idx / st.list.length * 100) + '%"></i></div>';

  let body = '';
  if (q.t === 'two' || q.t === 'three'){
    const three = q.t === 'three';
    body += '<div class="pt-zi"><span class="pt-emoji">' + it.emoji + '</span>' + it.zi + '</div>' +
      '<button class="speaker pt-speaker" data-act="pt-play" aria-label="听发音">🔊</button>' +
      '<div class="pt-sub">' + (three ? '选出声母、介母和韵母，拼出这个音节' : '选出声母和韵母，拼出这个音节') + '</div>';
    body += ptChipRow('声母', 'sm', q.smOpts, it.sm);
    if (three) body += ptChipRow('介母', 'jm', q.jmOpts, it.jm);
    body += ptChipRow('韵母', 'ym', q.ymOpts, it.ym);
    const sm = st.sel.sm || '?', ym = st.sel.ym || '?';
    const jm = three ? (st.sel.jm || '?') : '';
    const formed = formatPyFormed(st.sel.sm, three ? st.sel.jm : '', st.sel.ym);
    const formTxt = three ? (sm + ' + ' + jm + ' + ' + ym + ' = ' + formed)
                           : (sm + ' + ' + ym + ' = ' + formed);
    body += '<div class="pt-form' + (st.answered && !st.ok ? ' wrongline' : '') + '" id="ptForm">' + formTxt + '</div>';
    const ready = st.sel.sm && st.sel.ym && (!three || st.sel.jm);
    if (!st.answered) body += '<div class="pt-actions"><button class="btn primary" id="ptCheck" data-act="pt-check" ' + (ready ? '' : 'disabled') + '>检查拼读</button></div>';
  } else if (q.t === 'zt'){
    body += '<div class="pt-zi">' + it.zi + '</div>' +
      '<button class="speaker pt-speaker" data-act="pt-play" aria-label="听发音">🔊</button>' +
      '<div class="pt-sub">听一听，哪个是它对应的整体认读音节？</div>';
    body += '<div class="pt-opts">' + q.opts.map(o => {
      let cls = 'pt-opt';
      if (st.sel.zt === o) cls += ' on';
      if (st.answered){
        if (o === it.syl) cls += ' ok';
        else if (o === st.sel.zt) cls += ' no';
      }
      return '<button class="' + cls + '" data-act="pt-pick" data-row="zt" data-v="' + o + '"' + (st.answered ? ' disabled' : '') + '>' + o + '</button>';
    }).join('') + '</div>' +
      (st.answered ? '' : '<div class="pt-actions"><button class="btn primary" id="ptCheck" data-act="pt-check" ' + (st.sel.zt ? '' : 'disabled') + '>检查</button></div>');
  } else {
    body += '<div class="pt-zi">' + it.zi + '</div>' +
      '<button class="speaker pt-speaker" data-act="pt-play" aria-label="听发音">🔊</button>' +
      '<div class="pt-sub">听发音，把音节写在下面（不用标声调）</div>' +
      '<div class="pt-write"><input class="pt-input" id="ptInput" inputmode="latin" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="在这里写拼音" value="' + escAttr(st.pick) + '"' + (st.answered ? ' disabled' : '') + '></div>' +
      (st.answered ? '' : '<div class="pt-actions"><button class="btn primary" data-act="pt-write-check">检查</button></div>');
  }

  let fb = '';
  if (st.answered){
    if (st.ok) fb = '<div class="pt-fb ok">✅ ' + ptAnswerText(q) + '</div>';
    else fb = '<div class="pt-fb no">❗ 正确答案：' + ptShortAnswer(q) + '</div>';
    fb += '<div class="pt-actions"><button class="btn primary" data-act="pt-next">下一题 ▶</button></div>';
  } else {
    const tip = q.t === 'write' ? '写好后点“检查”' : (q.t === 'zt' ? '选一个音节，再点“检查”' : '拼好之后点“检查拼读”');
    fb = '<div class="pt-fb">' + tip + '</div>';
  }

  pyTest.innerHTML = head + '<div class="pt-stage">' + body + fb + '</div>';
}

function refreshPtSelection(){
  const st = PY_TEST;
  const q = st.list[st.idx];
  if (!q) return;
  const it = q.it;
  document.querySelectorAll('#pyTest .pt-chip').forEach(c => {
    c.classList.toggle('on', c.dataset.v === st.sel[c.dataset.row]);
  });
  document.querySelectorAll('#pyTest .pt-opt').forEach(o => {
    o.classList.toggle('on', o.dataset.v === st.sel.zt);
  });
  const form = document.getElementById('ptForm');
  if (form){
    if (q.t === 'three'){
      const sm = st.sel.sm || '?', jm = st.sel.jm || '?', ym = st.sel.ym || '?';
      const made = formatPyFormed(st.sel.sm, st.sel.jm, st.sel.ym);
      form.textContent = sm + ' + ' + jm + ' + ' + ym + ' = ' + made;
    } else {
      const sm = st.sel.sm || '?', ym = st.sel.ym || '?';
      const made = formatPyFormed(st.sel.sm, '', st.sel.ym);
      form.textContent = sm + ' + ' + ym + ' = ' + made;
    }
  }
  const btn = document.getElementById('ptCheck');
  if (btn){
    let ready = false;
    if (q.t === 'two') ready = !!(st.sel.sm && st.sel.ym);
    else if (q.t === 'three') ready = !!(st.sel.sm && st.sel.jm && st.sel.ym);
    else if (q.t === 'zt') ready = !!st.sel.zt;
    btn.disabled = !ready;
  }
}

function ptChipRow(label, row, opts, correct){
  const st = PY_TEST;
  const chosen = st.sel[row];
  return '<div class="pt-block"><div class="pt-rowlabel">' + label + '</div><div class="pt-chips">' +
    opts.map(v => {
      let cls = 'pt-chip';
      if (chosen === v) cls += ' on';
      if (st.answered){
        if (v === correct) cls += ' ok';
        else if (chosen === v) cls += ' no';
      }
      return '<button class="' + cls + '" data-act="pt-pick" data-row="' + row + '" data-v="' + v + '"' + (st.answered ? ' disabled' : '') + '>' + v + '</button>';
    }).join('') + '</div></div>';
}

function ptShortAnswer(q){
  const it = q.it;
  if (q.t === 'two') return it.sm + ' + ' + it.ym + ' = ' + it.syl + '（' + it.zi + '）';
  if (q.t === 'three') return it.sm + ' + ' + it.jm + ' + ' + it.ym + ' = ' + it.syl + '（' + it.zi + '）';
  if (q.t === 'zt') return it.zi + ' 的整体认读音节是 ' + it.syl;
  return '正确写法是 ' + it.syl + '（' + it.zi + '）';
}

function ptAnswerText(q){
  const it = q.it;
  if (q.t === 'two') return '两拼要连成一个音节读：' + it.sm + ' + ' + it.ym + ' = ' + it.syl + '（' + it.zi + '）';
  if (q.t === 'three') return '三拼一口气读：' + it.sm + ' + ' + it.jm + ' + ' + it.ym + ' = ' + it.syl + '（' + it.zi + '）';
  if (q.t === 'zt') return it.zi + ' 的整体认读音节是 ' + it.syl + '，要整体记住，不拼读。';
  return '正确写法是 ' + it.syl + '（' + it.zi + '）';
}

function pyAnswer(ok, pick){
  const st = PY_TEST;
  if (st.answered) return;
  const q = st.list[st.idx];
  st.answered = true;
  st.ok = ok;
  if (pick) st.pick = pick;
  if (ok){
    st.score += 1;
    beep('ok');
    confetti(10);
  } else {
    st.wrong.push({ zi: q.it.zi, syl: q.it.syl });
    recordWrong({
      module: 'pinyin',
      category: q.t === 'two' ? '二拼法' : q.t === 'three' ? '三拼法' : q.t === 'zt' ? '整体认读' : '听音写音节',
      question: '汉字「' + q.it.zi + '」的拼音',
      correctAnswer: q.it.syl,
      userAnswer: pick || '',
    });
    beep('no');
    speakZh(q.it.zi, 0.85);
  }
  renderPyTest();
}



  const onClick = (e) => {
    if (e.target.classList && e.target.classList.contains('reward-mask')) {
      closePyReward();
      return;
    }
    const t = e.target.closest('[data-act]');
    if (!t) return;
    // 允许处理弹窗 reward-mask 内的按钮（弹窗挂载于 document.body）
    const inReward = Boolean(t.closest('.reward-mask'));
    if (!inReward && !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {
    case 'py-mode': {
      setPyMode(t.dataset.mode);
      break;
    }
    case 'pt-start': {
      startPyTest();
      break;
    }
    case 'pt-again': {
      startPyTest();
      break;
    }
    case 'reward-claim': {
      pySetFullCount(0);
      pySetGiftTimes(pyGiftTimes() + 1);
      closePyReward();
      break;
    }
    case 'reward-close': {
      closePyReward();
      break;
    }
    case 'pt-play': {
      const q0 = PY_TEST.list[PY_TEST.idx];
      if (q0) speakZh(q0.it.zi, 0.85);
      break;
    }
    case 'pt-pick': {
      if (PY_TEST.answered) break;
      PY_TEST.sel[t.dataset.row] = t.dataset.v;
      refreshPtSelection();
      break;
    }
    case 'pt-next': {
      const stn = PY_TEST;
      stn.idx += 1;
      stn.sel = {}; stn.answered = false; stn.ok = false; stn.pick = '';
      renderPyTest();
      if (stn.idx < stn.list.length) pySayCurrent();
      break;
    }
    case 'pt-check': {
      if (PY_TEST.answered) break;
      const q1 = PY_TEST.list[PY_TEST.idx];
      const it1 = q1.it;
      const sel1 = PY_TEST.sel;
      if (q1.t === 'two') pyAnswer(sel1.sm === it1.sm && sel1.ym === it1.ym, formatPyFormed(sel1.sm, '', sel1.ym));
      else if (q1.t === 'three') pyAnswer(sel1.sm === it1.sm && sel1.jm === it1.jm && sel1.ym === it1.ym, formatPyFormed(sel1.sm, sel1.jm, sel1.ym));
      else if (q1.t === 'zt'){ if (!sel1.zt) break; pyAnswer(sel1.zt === it1.syl, sel1.zt); }
      break;
    }
    case 'pt-write-check': {
      if (PY_TEST.answered) break;
      const q3 = PY_TEST.list[PY_TEST.idx];
      const inp = document.getElementById('ptInput');
      const val = (inp ? inp.value : '').trim().toLowerCase();
      if (!val){
        const f = document.querySelector('.pt-fb');
        if (f) f.textContent = '先写一写，再点检查哦';
        return;
      }
      pyAnswer(val === q3.it.syl, val);
      break;
    }
    case 'say-rule': {
      const txt = t.dataset.kind === 'tone' ? TONE_SAY[+t.dataset.i] : COMBINE_SAY[+t.dataset.i];
      if (txt) speakZh(txt, 0.95);
      break;
    }
    case 'say-rhyme': {
      speakZh(RHYME_SAY, 0.9);
      break;
    }
    case 'say-zh': {
      speakZh(t.dataset.z, 0.9);
      break;
    }
    case 'tone-choose': {
      onToneChoose(t);
      break;
    }
    case 'tone-restart': {
      toneIdx = 0; toneScore = 0;
      renderToneQuiz();
      break;
    }
    case 'py-cat': {
      pyCat = t.dataset.cat;
      pyIdx = 0;
      renderPinyin();
      break;
    }
    case 'py-open': {
      pyIdx = parseInt(t.dataset.i, 10);
      updatePyDetail();
      scrollCardIntoView(pyDetail);
      speakZh(PY_DATA[pyCat][pyIdx].e, 0.8);
      break;
    }
    case 'py-say': {
      speakZh(PY_DATA[pyCat][pyIdx].e, 0.8);
      break;
    }

    }
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape' && document.querySelector('.reward-mask')) {
      closePyReward();
      return;
    }
    if (e.key === 'Enter' && e.target && e.target.id === 'ptInput') {
      e.preventDefault();
      const btn =
        document.querySelector('#pyTest [data-act="pt-write-check"]') ||
        document.querySelector('#pyTest [data-act="pt-next"]');
      if (btn) btn.click();
    }
  };

  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeyDown);

  setPyMode(pyMode);

  return () => {
    closePyReward();
    document.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKeyDown);
  };
}
