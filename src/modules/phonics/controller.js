import { getSpeechGen, speakSeq, stopAllSpeech } from '../../core/speech';
import { PH_IPA_MAP, playIpa, playPhonemeKeys } from '../../core/phonicsAudio';
import { clearAppTimers, scheduleTask } from '../../core/timers';
import { scrollCardIntoView } from '../../core/dom';

/* ===================== 英语音标学习：分类 / 拼读 / 字母组合 ===================== */
const PH_CLASS = [
  { g:'元音 · 单元音', n:'12 个', items:[
    { s:'iː', w:'see',  tip:'长“衣”音，嘴角向两边拉开，声音拉长', ex:['see','tree','eat'] },
    { s:'ɪ',  w:'sit',  tip:'短“衣”音，舌前部抬高，口型放松，短促', ex:['sit','big','fish'] },
    { s:'e',  w:'bed',  tip:'短“诶”音，口型半开，舌尖抵下齿', ex:['bed','pen','red'] },
    { s:'æ',  w:'cat',  tip:'大“哎”音，嘴巴张大，舌位低', ex:['cat','bag','hand'] },
    { s:'ɑː', w:'car',  tip:'长“啊”音，嘴巴张大，美音常带卷舌', ex:['car','park','star'] },
    { s:'ɑ',  w:'hot',  tip:'短“啊”音（美音），嘴巴自然张大，舌位低', ex:['hot','dog','box'] },
    { s:'ɔː', w:'door', tip:'长“奥”音，嘴唇圆，声音拉长', ex:['door','ball','four'] },
    { s:'ʊ',  w:'book', tip:'短“乌”音，嘴唇稍圆，短促', ex:['book','look','put'] },
    { s:'uː', w:'food', tip:'长“乌”音，嘴唇收圆前突', ex:['food','moon','blue'] },
    { s:'ʌ',  w:'cup',  tip:'短“啊”音，口型自然张开，短促有力', ex:['cup','bus','sun'] },
    { s:'ɜː', w:'bird', tip:'卷舌“鹅”音，舌中部抬起，美音带 r 音', ex:['bird','girl','nurse'] },
    { s:'ə',  w:'ago',  tip:'最轻的“呃”音，常出现在不重读的音节', ex:['ago','about','sofa'] }
  ]},
  { g:'元音 · 双元音', n:'8 个', items:[
    { s:'eɪ', w:'day',  tip:'从 /e/ 滑向 /ɪ/，前重后轻', ex:['day','name','play'] },
    { s:'aɪ', w:'my',   tip:'从 /a/ 滑向 /ɪ/，嘴巴由大到小', ex:['my','bike','time'] },
    { s:'ɔɪ', w:'boy',  tip:'从 /ɔ/ 滑向 /ɪ/，嘴唇由圆到扁', ex:['boy','toy','oil'] },
    { s:'aʊ', w:'now',  tip:'从 /a/ 滑向 /ʊ/，嘴唇由开到圆', ex:['now','house','out'] },
    { s:'oʊ', w:'go',   tip:'从 /o/ 滑向 /ʊ/，嘴唇逐渐收圆', ex:['go','home','nose'] },
    { s:'ɪr', w:'near', tip:'从 /ɪ/ 滑向卷舌 /r/（美音）', ex:['near','ear','here'] },
    { s:'er', w:'hair', tip:'从 /e/ 滑向卷舌 /r/（美音）', ex:['hair','bear','care'] },
    { s:'ʊr', w:'tour', tip:'从 /ʊ/ 滑向卷舌 /r/（美音），较少见', ex:['tour','sure','poor'] }
  ]},
  { g:'辅音 · 清辅音（声带不振动）', n:'11 个', items:[
    { s:'p',  w:'pen',   tip:'双唇闭合后突然放开，只送气不振动', ex:['pen','apple','map'] },
    { s:'t',  w:'ten',   tip:'舌尖抵上齿龈后弹开，只送气', ex:['ten','cat','water'] },
    { s:'k',  w:'cat',   tip:'舌根抵软腭后弹开，只送气', ex:['cat','key','book'] },
    { s:'f',  w:'fish',  tip:'上齿轻咬下唇，气流摩擦而出', ex:['fish','five','coffee'] },
    { s:'θ',  w:'think', tip:'舌尖轻触上齿，气流从缝隙吹出', ex:['think','three','math'] },
    { s:'s',  w:'sun',   tip:'舌尖靠近齿龈，气流细长摩擦', ex:['sun','see','bus'] },
    { s:'ʃ',  w:'she',   tip:'舌面抬起靠近硬腭，嘴唇略圆', ex:['she','shop','fish'] },
    { s:'tʃ', w:'chair', tip:'像“吃”，先堵后摩擦，只送气', ex:['chair','child','watch'] },
    { s:'tr', w:'tree',  tip:'像“戳”，/t/ 快速滑向 /r/，只送气', ex:['tree','train','try'] },
    { s:'ts', w:'cats',  tip:'像“次”，/t/ 快速滑向 /s/，只送气', ex:['cats','hats','seats'] },
    { s:'h',  w:'hat',   tip:'喉部送气，像轻轻哈气', ex:['hat','hand','hello'] }
  ]},
  { g:'辅音 · 浊辅音（声带振动）', n:'11 个', items:[
    { s:'b',  w:'bag',   tip:'双唇爆破，声带振动', ex:['bag','book','job'] },
    { s:'d',  w:'dog',   tip:'舌尖抵齿龈爆破，声带振动', ex:['dog','door','red'] },
    { s:'g',  w:'girl',  tip:'舌根爆破，声带振动', ex:['girl','go','bag'] },
    { s:'v',  w:'van',   tip:'上齿咬下唇，摩擦并振动', ex:['van','very','love'] },
    { s:'ð',  w:'this',  tip:'舌尖轻触上齿，振动出声', ex:['this','that','mother'] },
    { s:'z',  w:'zoo',   tip:'舌尖靠近齿龈，振动出声', ex:['zoo','zero','nose'] },
    { s:'ʒ',  w:'measure', tip:'像“日”的摩擦音，振动出声', ex:['measure','vision','pleasure'] },
    { s:'dʒ', w:'job',   tip:'像“知”，先堵后摩擦，振动', ex:['job','juice','orange'] },
    { s:'dr', w:'dream', tip:'像“桌”，/d/ 滑向 /r/，振动', ex:['dream','dress','draw'] },
    { s:'dz', w:'hands', tip:'像“资”，/d/ 滑向 /z/，振动', ex:['hands','beds','friends'] },
    { s:'r',  w:'red',   tip:'舌尖卷起但不碰上腭，振动', ex:['red','run','car'] }
  ]},
  { g:'辅音 · 鼻音 / 半元音 / 舌侧音', n:'6 个', items:[
    { s:'m', w:'man',  tip:'双唇闭合，气流从鼻腔出', ex:['man','moon','come'] },
    { s:'n', w:'nose', tip:'舌尖抵齿龈，气流从鼻腔出', ex:['nose','name','sun'] },
    { s:'ŋ', w:'sing', tip:'舌根抵软腭，气流从鼻腔出', ex:['sing','long','king'] },
    { s:'l', w:'leg',  tip:'舌尖抵齿龈，气流从舌两侧出', ex:['leg','look','ball'] },
    { s:'j', w:'yes',  tip:'半元音，像“耶”的开头，很短', ex:['yes','yellow','you'] },
    { s:'w', w:'we',   tip:'半元音，双唇收圆后快速放开', ex:['we','water','window'] }
  ]}
];

const PH_RULES = [
  { t:'开音节：元音读“字母本音”', d:'元音字母后面没有被辅音“堵住”，或者词尾有一个不发音的 e，就读它自己的字母名称音。', ex:['name /eɪ/','he /iː/','bike /aɪ/','home /oʊ/','cute /juː/'] },
  { t:'闭音节：元音读“短音”', d:'“辅音 + 元音 + 辅音”把元音关在里面，元音就读短音，不要读字母名。', ex:['cat /æ/','bed /e/','pig /ɪ/','dog /ɑ/','cup /ʌ/'] },
  { t:'Magic e：词尾 e 不发音', d:'词尾加一个不发音的 e，前面的元音就从短音变回字母本音，这是最常见的“变长音”办法。', ex:['make','kite','note','cute'] },
  { t:'常见辅音连缀，两个音都要读', d:'两个辅音挨在一起时，两个音快速连着读出来，不要吞掉其中一个。', ex:['black','bring','clap','crab','flag','frog','glass','green','play','sleep','star','swim','tree','twin'] },
  { t:'拼读三步法：先元音，再合辅音，最后加尾音', d:'以 cat 为例：① 先读准元音 /æ/；② c + a 拼成 /kæ/；③ 再加 t，合成 /kæt/。慢速两遍，再常速一遍。', ex:['cat','dog','bed','pig','sun','cup','map','hot','leg','bus'] },
  { t:'词尾变化怎么读：-s 和 -ed', d:'-s：清辅音后读 /s/（cats），浊辅音或元音后读 /z/（dogs），s/x/ch/sh 后读 /ɪz/（boxes）。-ed：清辅音后读 /t/（looked），浊辅音或元音后读 /d/（played），t/d 后读 /ɪd/（wanted）。', ex:['cats','dogs','boxes','looked','played','wanted'] }
];

const PH_CVC = [
  { w:'cat', p:['k','æ','t'], l:['c','a','t'] },
  { w:'dog', p:['d','ɑ','g'], l:['d','o','g'] },
  { w:'bed', p:['b','e','d'], l:['b','e','d'] },
  { w:'pig', p:['p','ɪ','g'], l:['p','i','g'] },
  { w:'sun', p:['s','ʌ','n'], l:['s','u','n'] },
  { w:'map', p:['m','æ','p'], l:['m','a','p'] },
  { w:'leg', p:['l','e','g'], l:['l','e','g'] },
  { w:'hot', p:['h','ɑ','t'], l:['h','o','t'] },
  { w:'bus', p:['b','ʌ','s'], l:['b','u','s'] },
  { w:'cup', p:['k','ʌ','p'], l:['c','u','p'] }
];

const PH_COMBO = [
  { g:'辅音字母组合', items:[
    { s:'sh', ipa:'ʃ',  tip:'在词首、词尾都读 /ʃ/，像“嘘”', ex:['she','ship','fish'] },
    { s:'ch', ipa:'tʃ', tip:'多数读 /tʃ/，像“吃”；school 等少数词例外', ex:['chair','child','lunch'] },
    { s:'tch', ipa:'tʃ', tip:'短元音后常写 tch，读音同 ch', ex:['watch','catch','match'] },
    { s:'th', ipa:'θ / ð', tip:'实词多读 /θ/，代词、冠词多读 /ð/', ex:['think','three','this','that','mother'] },
    { s:'ph', ipa:'f',  tip:'多出现在较长的词里，读 /f/，不读“ph”', ex:['phone','photo','graph'] },
    { s:'wh', ipa:'w',  tip:'读 /w/，h 不发音（美音常这样）', ex:['what','white','wheel'] },
    { s:'ck', ipa:'k',  tip:'短元音后收尾的 k 音，只读 /k/', ex:['back','duck','clock'] },
    { s:'ng', ipa:'ŋ',  tip:'词尾读 /ŋ/，别读成“恩个”', ex:['sing','long','spring'] },
    { s:'nk', ipa:'ŋk', tip:'/ŋ/ 加 /k/，两个音连着读', ex:['think','pink','bank'] },
    { s:'qu', ipa:'kw', tip:'qu 后常跟元音，读 /kw/', ex:['quick','queen','quiet'] },
    { s:'kn', ipa:'n',  tip:'词首 kn，k 不发音，只读 /n/', ex:['know','knife','knee'] },
    { s:'wr', ipa:'r',  tip:'词首 wr，w 不发音，只读 /r/', ex:['write','wrong','wrist'] },
    { s:'mb', ipa:'m',  tip:'词尾 mb，b 不发音，只读 /m/', ex:['lamb','climb','thumb'] },
    { s:'dge', ipa:'dʒ', tip:'短元音后常写 dge，读 /dʒ/', ex:['bridge','judge','fridge'] }
  ]},
  { g:'元音字母组合', items:[
    { s:'ee', ipa:'iː', tip:'最常见的长“衣”音组合', ex:['see','tree','green'] },
    { s:'ea', ipa:'iː / e', tip:'多数读 /iː/，少数读 /e/（head, bread）', ex:['eat','tea','head','bread'] },
    { s:'oo', ipa:'uː / ʊ', tip:'长音 /uː/ 多，短音 /ʊ/ 见 book, look', ex:['food','moon','book','look'] },
    { s:'ai', ipa:'eɪ', tip:'多在词中间，读字母 a 的本音', ex:['rain','train','wait'] },
    { s:'ay', ipa:'eɪ', tip:'多在词尾，读音同 ai', ex:['day','play','say'] },
    { s:'oa', ipa:'oʊ', tip:'多在词中间，读字母 o 的本音', ex:['boat','coat','road'] },
    { s:'ow', ipa:'aʊ / oʊ', tip:'词中多读 /aʊ/，词尾多读 /oʊ/（snow）', ex:['now','cow','snow','window'] },
    { s:'ou', ipa:'aʊ', tip:'常见读 /aʊ/，也有 /uː/（soup）等例外', ex:['house','mouse','out'] },
    { s:'oi', ipa:'ɔɪ', tip:'多在词中间，读“哦衣”的滑动音', ex:['oil','coin','point'] },
    { s:'oy', ipa:'ɔɪ', tip:'多在词尾，读音同 oi', ex:['boy','toy','enjoy'] },
    { s:'ar', ipa:'ɑːr', tip:'美音带卷舌，像“啊儿”', ex:['car','park','star'] },
    { s:'er', ipa:'ɜːr', tip:'美音卷舌“鹅儿”音，轻读时弱化', ex:['her','teacher','water'] },
    { s:'ir', ipa:'ɜːr', tip:'读音同 er，多在词中间', ex:['bird','girl','shirt'] },
    { s:'ur', ipa:'ɜːr', tip:'读音同 er，多在词中间', ex:['nurse','turn','hurt'] },
    { s:'or', ipa:'ɔːr', tip:'读圆唇的“奥儿”，美音带卷舌', ex:['door','horse','short'] },
    { s:'air', ipa:'er', tip:'读卷舌的 /er/，像“哎儿”', ex:['hair','chair','pair'] },
    { s:'ear', ipa:'ɪr', tip:'常见读卷舌的 /ɪr/（ear, hear）', ex:['ear','hear','near'] },
    { s:'igh', ipa:'aɪ', tip:'gh 不发音，读字母 i 的本音', ex:['high','light','night'] },
    { s:'au', ipa:'ɔː', tip:'读长“奥”音', ex:['autumn','August','sauce'] },
    { s:'aw', ipa:'ɔː', tip:'多在词尾，读音同 au', ex:['saw','draw','law'] },
    { s:'ew', ipa:'juː', tip:'多读 /juː/，像“优”', ex:['new','few','dew'] }
  ]}
];



export function mount(root) {
  let phMode = 'class', phSel = 0, phComboSel = 0, phCvcIdx = 0, phBuilt = false;

function phFlat(){
  const flat = [];
  PH_CLASS.forEach((g, gi) => g.items.forEach(it => flat.push({ ...it, g:g.g, gi })));
  return flat;
}
function phFlatCombo(){
  const flat = [];
  PH_COMBO.forEach((g, gi) => g.items.forEach(it => flat.push({ ...it, g:g.g, gi })));
  return flat;
}
function renderPhDetail(i){
  const list = phFlat();
  const it = list[i] || list[0];
  phSel = i;
  const el = document.getElementById('phDetail');
  if (!el) return;
  el.innerHTML = '<button class="ph-big ph-big-btn" data-act="ph-sym-say" aria-label="听音标 ' + it.s + '">/' + it.s + '/<small>🔊 听音标</small></button>' +
    '<div class="ph-side"><div class="ph-name">' + it.g + ' · 例词 ' + it.w + '</div>' +
    '<div class="ph-tip">' + it.tip + '</div>' +
    '<div class="ph-words">' + it.ex.map(w => '<button class="ph-wchip" data-act="ph-word" data-w="' + w + '">🔊 ' + w + '</button>').join('') + '</div></div>';
  document.querySelectorAll('#phGroups .ph-tile').forEach((b, idx) => b.classList.toggle('active', idx === i));
}
function renderPhGroups(){
  const el = document.getElementById('phGroups');
  if (!el) return;
  el.innerHTML = PH_CLASS.map(g =>
    '<div class="ph-group"><div class="ph-group-h">' + g.g + '<i>' + g.n + '</i></div>' +
    '<div class="ph-grid">' + g.items.map(it =>
      '<button class="ph-tile" data-act="ph-sym" data-s="/' + it.s + '/" data-w="' + it.w + '">' +
      '<span class="ph-sym">/' + it.s + '/</span><span class="ph-ex">' + it.w + '</span></button>'
    ).join('') + '</div></div>'
  ).join('');
}
function renderPhRules(){
  const el = document.getElementById('phRules');
  if (!el) return;
  el.innerHTML = PH_RULES.map((r, i) =>
    '<div class="ph-rule"><div class="rule-top"><span class="rule-no">' + (i + 1) + '</span>' +
    '<span class="rule-t">' + r.t + '</span></div>' +
    '<div class="rule-d">' + r.d + '</div>' +
    '<div class="chips">' + r.ex.map(w => {
      const word = w.split(' ')[0];
      return '<button class="chip" data-act="ph-word" data-w="' + word + '">🔊 ' + w + '</button>';
    }).join('') + '</div></div>'
  ).join('');
}
function renderPhCvc(){
  const el = document.getElementById('phCvc');
  if (!el) return;
  const d = PH_CVC[phCvcIdx];
  const mid = d.l[0] + ' + ' + d.l[1] + ' → ' + d.l[0] + d.l[1];
  el.innerHTML = '<div class="ph-cvc-h">拼一拼：辅音 + 元音 + 辅音<span>点字母听音素 · 点按钮连读</span></div>' +
    '<div class="ph-cvc-row">' + d.l.map((ch, i) =>
      '<button class="ph-lt" data-act="ph-lt-say" data-s="' + d.p[i] + '"><b>' + ch + '</b><i>/' + d.p[i] + '/</i></button>'
    ).join('') + '</div>' +
    '<div class="ph-cvc-plus"><b>' + mid + '</b><span>· 再加尾音 ' + d.l[2] + ' → </span><b>' + d.w + '</b></div>' +
    '<div class="ph-cvc-btn"><button class="btn primary" data-act="ph-cvc-play">🔊 拼一拼 ' + d.w + '</button></div>' +
    '<div class="ph-cvc-words">' + PH_CVC.map((x, i) =>
      '<button class="ph-wchip"' + (i === phCvcIdx ? ' style="background:#D6E7FF;border-color:#9FC6F5"' : '') +
      ' data-act="ph-cvc" data-i="' + i + '">' + x.w + '</button>'
    ).join('') + '</div>';
}
function renderPhComboDetail(i){
  const list = phFlatCombo();
  const it = list[i] || list[0];
  phComboSel = i;
  const el = document.getElementById('phComboDetail');
  if (!el) return;
  el.innerHTML = '<button class="ph-big ph-big-btn" data-act="ph-combo-say" aria-label="听组合 ' + it.s + ' 读音">' + it.s + '<small>🔊 听读音</small></button>' +
    '<div class="ph-side"><div class="ph-name">' + it.g + ' · 读 /' + it.ipa + '/</div>' +
    '<div class="ph-tip">' + it.tip + '</div>' +
    '<div class="ph-words">' + it.ex.map(w => '<button class="ph-wchip" data-act="ph-word" data-w="' + w + '">🔊 ' + w + '</button>').join('') + '</div></div>';
  document.querySelectorAll('#phComboGroups .ph-tile').forEach((b, idx) => b.classList.toggle('active', idx === i));
}
function renderPhComboGroups(){
  const el = document.getElementById('phComboGroups');
  if (!el) return;
  el.innerHTML = PH_COMBO.map(g =>
    '<div class="ph-group"><div class="ph-group-h">' + g.g + '<i>' + g.items.length + ' 个</i></div>' +
    '<div class="ph-grid">' + g.items.map(it =>
      '<button class="ph-tile" data-act="ph-combo-open" data-w="' + it.ex[0] + '">' +
      '<span class="ph-sym">' + it.s + '</span><span class="ph-ex">/' + it.ipa + '/</span></button>'
    ).join('') + '</div></div>'
  ).join('');
}
function setPhMode(mode){
  stopAllSpeech();
  clearAppTimers();
  phMode = mode;
  const seg = document.getElementById('phModes');
  if (seg) Array.from(seg.children).forEach(b => {
    const on = b.dataset.mode === mode;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const box = { class:'phClass', blend:'phBlend', combo:'phCombo' };
  Object.keys(box).forEach(k => { const el2 = document.getElementById(box[k]); if (el2) el2.hidden = (k !== mode); });
  if (mode === 'class') renderPhDetail(phSel);
  if (mode === 'blend'){ renderPhCvc(); renderPhRules(); }
  if (mode === 'combo') renderPhComboDetail(phComboSel);
}
function initPhonics(){
  if (phBuilt || !document.getElementById('phGroups')) return;
  phBuilt = true;
  renderPhGroups(); renderPhDetail(0);
  renderPhRules(); renderPhCvc();
  renderPhComboGroups(); renderPhComboDetail(0);
}



  const onClick = (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {
    case 'ph-mode': {
      setPhMode(t.dataset.mode || 'class');
      break;
    }
    case 'ph-sym': {
      const all = document.querySelectorAll('#phGroups .ph-tile');
      const idx = Array.from(all).indexOf(t);
      renderPhDetail(idx < 0 ? 0 : idx);
      scrollCardIntoView(document.getElementById('phDetail'));
      const it = phFlat()[idx < 0 ? 0 : idx];
      if (it) playIpa(it.s);
      break;
    }
    case 'ph-sym-say': {
      const it = phFlat()[phSel];
      if (it) playIpa(it.s);
      break;
    }
    case 'ph-word': {
      if (t.dataset.w) speakSeq([{ text: t.dataset.w, rate: 0.9 }]);
      break;
    }
    case 'ph-cvc': {
      phCvcIdx = parseInt(t.dataset.i, 10) || 0;
      renderPhCvc();
      break;
    }
    case 'ph-lt-say': {
      if (t.dataset.s) playIpa(t.dataset.s);
      break;
    }
    case 'ph-cvc-play': {
      const d = PH_CVC[phCvcIdx];
      if (d){
        const keys = d.p.map(sym => (PH_IPA_MAP[sym] || [])[0]).filter(Boolean);
        const cards = Array.from(document.querySelectorAll('#phCvc .ph-lt'));
        playPhonemeKeys(keys, {
          gapMs: 220,
          onStep: idx => {
            cards.forEach((el, k) => el.classList.toggle('playing', k === idx));
          },
          onDone: gen => {
            cards.forEach(el => el.classList.remove('playing'));
            scheduleTask(() => {
              if (gen === getSpeechGen()) speakSeq([{ text: d.w, rate: 0.88 }]);
            }, 280);
          }
        });
      }
      break;
    }
    case 'ph-combo-open': {
      const allC = document.querySelectorAll('#phComboGroups .ph-tile');
      const idxC = Array.from(allC).indexOf(t);
      renderPhComboDetail(idxC < 0 ? 0 : idxC);
      scrollCardIntoView(document.getElementById('phComboDetail'));
      const itc = phFlatCombo()[idxC < 0 ? 0 : idxC];
      if (itc) playIpa(itc.ipa);
      break;
    }
    case 'ph-combo-say': {
      const itc = phFlatCombo()[phComboSel];
      if (itc) playIpa(itc.ipa);
      break;
    }

    }
  };
  root.addEventListener('click', onClick);

  initPhonics();
  setPhMode(phMode);

  return () => {
    root.removeEventListener('click', onClick);
  };
}
