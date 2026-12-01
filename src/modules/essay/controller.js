import { addStars } from '../../core/stars';
import { beep, confetti } from '../../core/sfx';
import { showVoiceTip, stopAllSpeech } from '../../core/speech';
import { speakRichZh as speakZh } from '../../core/aiTts';
import { clearAppTimers, scheduleTask } from '../../core/timers';
import { escAttr, scrollCardIntoView, shuffle } from '../../core/dom';
import { recordEvent, recordWrong, syncSnapshot } from '../../core/telemetry';

export function mount(root) {
/* ===================== 小学作文工坊：扩句魔法 · 好词百宝箱 · 作文搭积木 · 修辞病句 ===================== */
const esModesEl = document.getElementById('esModes');
const esExpandEl = document.getElementById('esExpand');
const esBankEl = document.getElementById('esBank');
const esBuildEl = document.getElementById('esBuild');
const esQuizEl = document.getElementById('esQuiz');

let esMode = 'expand';
let esExpIdx = 0;
let esExpSteps = [true, true, true, true];
let esBankCat = 'upgrade';
let esGenre = 'person';

function escHtml(s){
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ---------- 1. 扩句魔法数据 ---------- */
const ES_EXPANDS = [
  { tag:'写景 · 春天', seed:'桃花开了。',
    s1:'春天的公园里，', s2:'粉红粉红的', subj:'桃花', s3:'像害羞的小姑娘一样绽开了笑脸，', s4:'微风吹过，淡淡的清香扑鼻而来，真让人心旷神怡！',
    tryTip:'试着仿写一句「荷花开了」或「桂花开了」吧！' },
  { tag:'写物 · 小狗', seed:'小狗在跑。',
    s1:'阳光明媚的草地上，', s2:'一身雪白卷毛的', subj:'小狗', s3:'像一团滚来滚去的棉花糖，欢快地奔跑着，', s4:'还不时回头朝我摇摇尾巴，逗得我哈哈大笑！',
    tryTip:'试着写一写「小猫在晒太阳」或「小鱼在游」吧！' },
  { tag:'写景 · 下雨', seed:'下雨了。',
    s1:'闷热的夏日下午，', s2:'豆大的', subj:'雨点', s3:'像断了线的珠子一样噼里啪啦地落下来，', s4:'空气一下子变得凉丝丝的，带着泥土的清香。',
    tryTip:'试着加一个声音词（沙沙、淅淅沥沥）写写下雨吧！' },
  { tag:'写人 · 妈妈', seed:'妈妈笑了。',
    s1:'看到我满分试卷的那一刻，', s2:'忙碌了一天的', subj:'妈妈', s3:'眉开眼笑，眼角的皱纹像盛开的菊花，', s4:'她轻轻摸摸我的头，我心里像喝了蜜一样甜。',
    tryTip:'试着写写「爸爸笑了」或「老师表扬了我」吧！' },
  { tag:'写事 · 下课', seed:'下课了。',
    s1:'清脆的下课铃刚一响，', s2:'原本安静的', subj:'校园', s3:'立刻沸腾起来，同学们像一群快乐的小鸟冲出教室，', s4:'操场上处处回荡着清脆的欢声笑语！',
    tryTip:'试着写一写「放学了」或「大扫除开始了」吧！' },
  { tag:'写景 · 秋叶', seed:'树叶落了。',
    s1:'凉爽的秋风吹过小路，', s2:'金黄火红的', subj:'树叶', s3:'像一只只翩翩起舞的蝴蝶打着旋儿飘落下来，', s4:'踩上去发出“沙沙”的响声，仿佛大自然在演奏乐曲。',
    tryTip:'试着把落叶比喻成别的东西（小扇子、小船）写一句吧！' },
  { tag:'写景 · 下雪', seed:'下雪了。',
    s1:'寒冷的冬日清晨，', s2:'洁白轻盈的', subj:'雪花', s3:'像鹅毛一样从天空悠悠飘落，给大地盖上厚厚的白棉被，', s4:'整个世界银装素裹，美得像童话王国！',
    tryTip:'试着写一写下雪时你的眼睛看到了什么、手摸起来什么感觉！' },
  { tag:'写人 · 写作业', seed:'他在写字。',
    s1:'安静的书桌前，', s2:'戴着小眼镜的', subj:'弟弟', s3:'一笔一画地写着字，像一位认真的小书法家，', s4:'额头渗出了细细的汗珠，连窗外的小鸟叫都没听见。',
    tryTip:'试着加一个细节动作（皱着眉头、咬着笔头）写一个人专注的样子！' },
  { tag:'🚄 写车 · 新干线', seed:'新干线开过来了。',
    s1:'阳光灿烂的东京站台上，', s2:'翡翠绿色配粉红条纹的', subj:'隼号新干线', s3:'像一道闪电一样风驰电掣地滑进站台，', s4:'我瞪大眼睛目不转睛地望着它长长的尖鼻子，心里兴奋得砰砰直跳！',
    tryTip:'试着把「隼号」换成你最喜欢的「山手线」「浪漫特快」或「江之电」写一句吧！' },
  { tag:'🚃 写事 · 坐电车', seed:'我坐上了电车。',
    s1:'周末微风轻拂的早晨，', s2:'满怀期待的', subj:'我', s3:'一坐上浪漫特快最前排的大玻璃展望席，就像小司机一样看着铁轨飞速向后退去，', s4:'窗外的青山、大海和铁道口像放电影一样从眼前闪过，真是太酷啦！',
    tryTip:'试着加上电车发出的声音（咣当咣当、叮当叮当）写一段坐电车的话吧！' }
];

function buildExpandedText(item, steps){
  let plain = '';
  let html = '';
  if (!steps[0] && !steps[1] && !steps[2] && !steps[3]){
    return { plain: item.seed, html: escHtml(item.seed) };
  }
  if (steps[0]){ plain += item.s1; html += '<span class="es-c1">' + escHtml(item.s1) + '</span>'; }
  if (steps[1]){ plain += item.s2; html += '<span class="es-c2">' + escHtml(item.s2) + '</span>'; }
  plain += item.subj;
  html += '<b>' + escHtml(item.subj) + '</b>';
  if (steps[2]){ plain += item.s3; html += '<span class="es-c3">' + escHtml(item.s3) + '</span>'; }
  else {
    const rest = item.seed.replace(item.subj, '').replace(/。$/, '');
    plain += rest + (steps[3] ? '，' : '。');
    html += escHtml(rest + (steps[3] ? '，' : '。'));
  }
  if (steps[3]){ plain += item.s4; html += '<span class="es-c4">' + escHtml(item.s4) + '</span>'; }
  else if (steps[2]){
    plain = plain.replace(/，$/, '。');
    html = html.replace(/，<\/span>$/, '。</span>');
  }
  return { plain, html };
}

function renderEsExpand(){
  const item = ES_EXPANDS[esExpIdx] || ES_EXPANDS[0];
  const built = buildExpandedText(item, esExpSteps);
  const stepMeta = [
    { k:0, cls:'s1', title:'① 时间 / 地点', sub:'在哪里、什么时候？' },
    { k:1, cls:'s2', title:'② 颜色 / 样子', sub:'长得什么样？' },
    { k:2, cls:'s3', title:'③ 比喻 / 拟人', sub:'像什么？会做什么？' },
    { k:3, cls:'s4', title:'④ 五感 / 心情', sub:'声音、气味或感受' }
  ];
  esExpandEl.innerHTML =
    '<div class="es-chips-row">' +
      ES_EXPANDS.map((x, i) => '<button class="es-chip' + (i === esExpIdx ? ' on' : '') + '" data-act="es-exp-pick" data-i="' + i + '">' + x.seed.replace(/。$/,'') + '</button>').join('') +
    '</div>' +
    '<div class="es-stage">' +
      '<div class="es-seed-tag">' + item.tag + ' · 原句：「' + item.seed + '」</div>' +
      '<div class="es-live" id="esLive">' + built.html + '</div>' +
      '<div class="es-step-grid">' +
        stepMeta.map(m =>
          '<button class="es-step-btn ' + m.cls + (esExpSteps[m.k] ? ' on' : '') + '" data-act="es-exp-step" data-k="' + m.k + '">' +
            '<b>' + (esExpSteps[m.k] ? '✅ ' : '➕ ') + m.title + '</b>' +
            '<small>' + m.sub + '</small>' +
          '</button>'
        ).join('') +
      '</div>' +
      '<div class="es-actions">' +
        '<button class="btn primary" data-act="es-exp-say">🔊 听读扩写句</button>' +
        '<button class="btn mint" data-act="es-exp-all">✨ 一键全开</button>' +
        '<button class="btn ghost" data-act="es-exp-reset">🔄 还原原句</button>' +
      '</div>' +
    '</div>' +
    '<div class="es-try">' +
      '<div class="es-try-h">✏️ 小试牛刀：' + item.tryTip + '</div>' +
      '<textarea class="es-ta" id="esTryInput" placeholder="在这里写一句你扩写的好句子吧…"></textarea>' +
      '<div class="es-actions">' +
        '<button class="btn ghost" data-act="es-try-say">🔊 读读我写的</button>' +
      '</div>' +
    '</div>';
}

/* ---------- 2. 好词好句百宝箱 ---------- */
const ES_BANK = {
  upgrade: [
    { plain:'很开心', items:[
      { w:'眉开眼笑', d:'眉头舒展，眼含笑意', ex:'收到生日礼物，妹妹高兴得眉开眼笑。' },
      { w:'兴高采烈', d:'兴致高昂，情绪热烈', ex:'同学们兴高采烈地踏上了秋游的大巴。' },
      { w:'手舞足蹈', d:'高兴得挥手跺脚', ex:'听到我们班得了第一名，大家乐得手舞足蹈。' },
      { w:'心花怒放', d:'心里像盛开的花一样喜悦', ex:'看到自己种的小芽破土而出，我心花怒放。' }
    ]},
    { plain:'说', items:[
      { w:'轻声细语', d:'说话声音轻柔温和', ex:'妈妈坐在床边，轻声细语地给我讲故事。' },
      { w:'脱口而出', d:'没多想就顺口说出来', ex:'这道题我太熟了，答案一下子脱口而出。' },
      { w:'吞吞吐吐', d:'想说又不敢说、断断续续', ex:'打碎花瓶后，他低着头吞吞吐吐地承认了错误。' },
      { w:'欢呼雀跃', d:'高兴得大声喊叫、跳起来', ex:'运动会夺冠那一刻，全班欢呼雀跃。' }
    ]},
    { plain:'看', items:[
      { w:'目不转睛', d:'眼珠一动不动，非常专注', ex:'我目不转睛地盯着魔术师灵巧的双手。' },
      { w:'东张西望', d:'四处张望、到处看', ex:'小猫刚进新家，好奇地东张西望。' },
      { w:'聚精会神', d:'集中全部注意力', ex:'大家聚精会神地听老师做科学小实验。' },
      { w:'左顾右盼', d:'向左右两边看', ex:'过马路前，要先左顾右盼确认安全。' }
    ]},
    { plain:'走 / 跑', items:[
      { w:'大步流星', d:'脚步大而快，很有精神', ex:'爸爸背着登山包，大步流星地走在前面。' },
      { w:'蹑手蹑脚', d:'放轻脚步，怕发出声音', ex:'为了不吵醒午睡的奶奶，我蹑手蹑脚地走过客厅。' },
      { w:'健步如飞', d:'走得像飞一样快', ex:'爷爷虽然头发白了，爬起山来依然健步如飞。' },
      { w:'蹦蹦跳跳', d:'活泼开心地边跳边走', ex:'放学路上，小朋友们蹦蹦跳跳地聊着天。' }
    ]},
    { plain:'很好看', items:[
      { w:'五彩斑斓', d:'颜色丰富、光彩夺目', ex:'秋天的森林像打翻了颜料盘，五彩斑斓。' },
      { w:'栩栩如生', d:'画或雕塑像活的一样逼真', ex:'墙上画的骏马奔腾欲出，栩栩如生。' },
      { w:'美不胜收', d:'美景太多，看都看不过来', ex:'西湖四季风光各异，真是美不胜收。' },
      { w:'绚丽多彩', d:'色彩灿烂丰富', ex:'夜空中绽放的烟花绚丽多彩。' }
    ]}
  ],
  nature: [
    { plain:'春 · 夏', items:[
      { w:'春暖花开', d:'春天气候暖和，百花盛开', ex:'春暖花开的季节，最适合去郊外放风筝。' },
      { w:'生机勃勃', d:'充满生命力和活力', ex:'一场春雨过后，田野里显得生机勃勃。' },
      { w:'骄阳似火', d:'夏天太阳像火一样炽热', ex:'七月骄阳似火，知了在树梢不停地鸣叫。' },
      { w:'绿树成荫', d:'大树枝叶茂密，遮出阴凉', ex:'校园的小路两旁绿树成荫，凉快极了。' }
    ]},
    { plain:'秋 · 冬', items:[
      { w:'秋高气爽', d:'秋天晴朗高远、凉爽宜人', ex:'秋高气爽的周末，我们全家去爬香山。' },
      { w:'硕果累累', d:'秋天果实结得又多又满', ex:'果园里红彤彤的苹果挂满枝头，硕果累累。' },
      { w:'冰天雪地', d:'到处都是冰雪的寒冷景象', ex:'虽然外面冰天雪地，屋里却暖烘烘的。' },
      { w:'银装素裹', d:'白雪覆盖万物，洁白美丽', ex:'大雪过后，整个城市银装素裹。' }
    ]}
  ],
  person: [
    { plain:'外貌与性格', items:[
      { w:'炯炯有神', d:'形容眼睛非常明亮有精神', ex:'老师有一双炯炯有神的大眼睛，总能看穿我的小心思。' },
      { w:'和蔼可亲', d:'态度温和，让人愿意亲近', ex:'门卫老爷爷总是笑眯眯的，非常和蔼可亲。' },
      { w:'热心肠', d:'特别喜欢帮助别人', ex:'同桌是个热心肠，谁忘带文具她都主动借。' },
      { w:'一丝不苟', d:'做事非常认真细致，一点不马虎', ex:'姐姐检查数学题总是一丝不苟，从不漏掉一个小数点。' },
      { w:'坚持不懈', d:'遇到困难不放弃，一直努力', ex:'经过坚持不懈的练习，我终于学会了骑自行车！' },
      { w:'忐忑不安', d:'心里七上八下、非常紧张', ex:'发成绩单前，我像揣了只小兔子一样忐忑不安。' }
    ]}
  ],
  openclose: [
    { plain:'精彩开头模板', items:[
      { w:'声音开头法', d:'用拟声词一下子把读者带进画面', ex:'“叮铃铃——”清脆的上课铃响了，一节有趣的科学课开始了！' },
      { w:'设问开头法', d:'先提一个问题引发好奇', ex:'你见过会“害羞”的小草吗？今天就让我带你认识一下含羞草吧！' },
      { w:'比喻开头法', d:'用形象的比喻点出主题', ex:'童年像一串五彩的糖葫芦，每一颗都藏着酸酸甜甜的回忆。' }
    ]},
    { plain:'温暖结尾模板', items:[
      { w:'感悟成长法', d:'写出这件事让你明白了什么道理', ex:'这件事让我明白：只要不怕困难、多试几次，就一定能成功！' },
      { w:'首尾呼应法', d:'结尾再提一次开头的事物或心情', ex:'直到现在，每当微风吹过，我还会想起那个充满桂花香的秋天。' },
      { w:'赞美抒情法', d:'直接表达喜爱、感激或赞美之情', ex:'这就是我最敬爱的妈妈，我真想大声对她说一声：“妈妈，我爱您！”' }
    ]}
  ]
};

function esGetFavs(){
  try { return JSON.parse(localStorage.getItem('es-favs') || '[]') || []; } catch (e) { return []; }
}
function esSaveFavs(arr){
  try { localStorage.setItem('es-favs', JSON.stringify(arr)); } catch (e) {}
}
function esToggleFav(w, d, ex){
  const list = esGetFavs();
  const idx = list.findIndex(x => x.w === w);
  if (idx >= 0) list.splice(idx, 1);
  else list.unshift({ w, d, ex });
  esSaveFavs(list);
  renderEsBank();
}

function renderEsBank(){
  const favs = esGetFavs();
  const favSet = new Set(favs.map(x => x.w));
  const cats = [
    { id:'upgrade', label:'🔄 普通词升级' },
    { id:'nature', label:'🌿 写景四季' },
    { id:'person', label:'😊 写人神态' },
    { id:'openclose', label:'✨ 开头与结尾' },
    { id:'fav', label:'⭐ 灵感本(' + favs.length + ')' }
  ];
  let content = '';
  if (esBankCat === 'fav'){
    if (!favs.length){
      content = '<div class="es-stage" style="text-align:center"><div style="font-size:36px">📓</div><div style="font-weight:800;margin-top:6px;color:#522FA8">灵感本还是空的</div><div class="es-wdesc" style="margin-top:4px">在前面几个分类里，看到喜欢的词语点「☆ 收藏」，写作文时就能随时翻看啦！</div></div>';
    } else {
      content = '<div class="es-up-grid">' + favs.map((it, idx) =>
        '<div class="es-wcard">' +
          '<div class="es-wcard-top"><span class="es-word">' + escHtml(it.w) + '</span>' +
            '<div class="es-wbtns">' +
              '<button class="es-mini" data-act="es-say-text" data-txt="' + escAttr(it.w + '，' + it.ex) + '">🔊</button>' +
              '<button class="es-mini fav" data-act="es-fav" data-w="' + escAttr(it.w) + '" data-d="' + escAttr(it.d) + '" data-ex="' + escAttr(it.ex) + '">★</button>' +
            '</div>' +
          '</div>' +
          '<div class="es-wdesc">' + escHtml(it.d) + '</div>' +
          '<div class="es-wex">' + escHtml(it.ex) + '</div>' +
        '</div>'
      ).join('') + '</div>';
    }
  } else {
    const groups = ES_BANK[esBankCat] || [];
    content = '<div class="es-bank-list">' + groups.map(g =>
      '<div class="es-upgrade-card">' +
        '<div class="es-up-head">' +
          (esBankCat === 'upgrade'
            ? '<span class="es-plain">普通词：' + escHtml(g.plain) + '</span><span class="es-up-arrow">➜ 换成这些更出彩：</span>'
            : '<span class="es-seed-tag" style="margin:0">' + escHtml(g.plain) + '</span>') +
        '</div>' +
        '<div class="es-up-grid">' + g.items.map(it => {
          const isFav = favSet.has(it.w);
          return '<div class="es-wcard">' +
            '<div class="es-wcard-top"><span class="es-word">' + escHtml(it.w) + '</span>' +
              '<div class="es-wbtns">' +
                '<button class="es-mini" data-act="es-say-text" data-txt="' + escAttr(it.w + '。' + it.ex) + '">🔊</button>' +
                '<button class="es-mini' + (isFav ? ' fav' : '') + '" data-act="es-fav" data-w="' + escAttr(it.w) + '" data-d="' + escAttr(it.d) + '" data-ex="' + escAttr(it.ex) + '">' + (isFav ? '★' : '☆') + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="es-wdesc">' + escHtml(it.d) + '</div>' +
            '<div class="es-wex">' + escHtml(it.ex) + '</div>' +
          '</div>';
        }).join('') + '</div>' +
      '</div>'
    ).join('') + '</div>';
  }
  esBankEl.innerHTML =
    '<div class="es-chips-row">' +
      cats.map(c => '<button class="es-chip' + (c.id === esBankCat ? ' on' : '') + '" data-act="es-bank-cat" data-cat="' + c.id + '">' + c.label + '</button>').join('') +
    '</div>' + content;
}

/* ---------- 3. 作文搭积木（五大小学必考题型） ---------- */
const ES_GENRES = {
  person: {
    label:'👤 写人', defTitle:'我的好朋友',
    steps:[
      { name:'① 介绍人物与外貌', q:'你要写谁？他/她有什么一眼就记住的外貌？', hints:['我有一个形影不离的好朋友，叫……','他长着一双炯炯有神的大眼睛，笑起来有两个小酒窝。','她总是扎着高高的马尾辫，走起路来一甩一甩的。'] },
      { name:'② 性格特点', q:'他/她平时是个怎样的人？', hints:['他是个热心肠，谁遇到困难都会第一时间帮忙。','她做起事来一丝不苟，是我们班公认的小学霸。','他特别爱讲笑话，总是把大家逗得哈哈大笑。'] },
      { name:'③ 一件具体小事', q:'写一件最能体现他/她特点的小事（加上动作和对话）！', hints:['记得有一次下雨，我忘了带伞，正急得团团转。','他二话不说把雨伞塞到我手里，笑着说：“我们一起撑！”','看着他湿了一半的肩膀，我心里暖烘烘的。'] },
      { name:'④ 温暖结尾', q:'你想对他/她说什么？', hints:['有这样一位好朋友，我感到无比幸福！','我真想对他说一声：“谢谢你，我的好朋友！”','希望我们的友谊像大树一样永远常青！'] }
    ]
  },
  event: {
    label:'🎉 写事', defTitle:'难忘的一件事',
    steps:[
      { name:'① 时间、地点与起因', q:'这件事发生在什么时候、什么地方？为什么开始？', hints:['上个周末的下午，阳光明媚，爸爸决定教我骑自行车。','今天语文课上，老师宣布要举行一场趣味朗读比赛。','那是一个风和日丽的星期天，我们全家去公园野餐。'] },
      { name:'② 遇到的小困难 / 转折', q:'过程中发生了什么波折或紧张的瞬间？', hints:['一开始我紧张得手心直冒汗，车头左摇右晃。','刚试了两次我就摔了一跤，心里有点想放弃。','眼看时间一分一秒过去，我急得像热锅上的蚂蚁。'] },
      { name:'③ 努力经过与细节', q:'你是怎么坚持或解决的？加上动作、声音和心情！', hints:['爸爸在旁边鼓励我说：“别怕，眼睛向前看，慢慢蹬！”','我深吸一口气，擦干眼泪，又勇敢地试了一次。','这一次，我稳稳地冲了出去，风在耳边呼呼地吹，真痛快！'] },
      { name:'④ 收获与感悟', q:'这件事让你学到了什么？', hints:['这件事让我明白：只要坚持不懈，就没有克服不了的困难！','这次经历像一颗闪亮的星星，永远记在我的心里。','回家的路上，我哼着小曲，觉得自己又长大了一点！'] }
    ]
  },
  scenery: {
    label:'🌿 写景', defTitle:'美丽的公园',
    steps:[
      { name:'① 总写印象', q:'这是哪里？哪个季节？给你什么第一印象？', hints:['我家附近有一座美丽的公园，一年四季都像一幅画。','秋高气爽的周末，我来到公园，眼前的景色美不胜收。','清晨的校园格外安静，空气中弥漫着青草的清香。'] },
      { name:'② 看到的画面（颜色+形状）', q:'从远到近，你看到了哪些景物？', hints:['走进大门，五彩斑斓的花朵争奇斗艳，像一片彩色的海洋。','湖水清澈见底，微风吹过，水面泛起层层亮晶晶的波纹。','高大的银杏树挂满了金黄的小扇子，在阳光下闪闪发光。'] },
      { name:'③ 听到的声音与动态', q:'还有什么小动物、声音或气味？', hints:['枝头的小鸟叽叽喳喳地唱着歌，仿佛在欢迎我们的到来。','草坪上，小朋友们追着风筝奔跑，传出一阵阵欢声笑语。','微风送来阵阵淡淡的花香，让人忍不住深吸一口气。'] },
      { name:'④ 表达喜爱之情', q:'结尾赞美这处风景吧！', hints:['这真是一个让人流连忘返的好地方！','大自然的景色真是太神奇了，我爱这美丽的风景！','夕阳西下，我依依不舍地挥手告别了这座可爱的公园。'] }
    ]
  },
  object: {
    label:'🐾 写物', defTitle:'我的心爱之物',
    steps:[
      { name:'① 介绍心爱之物与来历', q:'它是什么？是谁送的或怎么来的？', hints:['我的书桌上放着一个心爱的小闹钟，是七岁生日时妈妈送的。','我家养了一只可爱的小乌龟，是我从花鸟市场带回来的。','我最喜欢的文具是一个蓝色的多功能笔盒。'] },
      { name:'② 外形样子（颜色+形状）', q:'它长得什么样？用上一句比喻吧！', hints:['它有着圆滚滚的身子，穿着一件漂亮的蓝色外衣。','它的眼睛亮晶晶的，像两颗圆润的黑葡萄。','摸上去滑溜溜、软绵绵的，让人爱不释手。'] },
      { name:'③ 它的本领 / 和我的故事', q:'它平时怎么陪伴你或帮助你？', hints:['每天清晨，它都准时用清脆的歌声叫我起床，从不迟到。','每次我写作业累了，抬头看看它，心里就又充满了力量。','有一次我不小心把它弄丢了，急得翻遍了整个房间。'] },
      { name:'④ 表达珍惜与喜爱', q:'你有多喜欢它？', hints:['它虽然不会说话，却是陪伴我成长最好的小伙伴！','我会一直好好爱护它，让它陪我走过快乐的童年。'] }
    ]
  },
  diary: {
    label:'📖 写日记', defTitle:'快乐的一天',
    steps:[
      { name:'① 日期、天气与开头', q:'今天是几月几日？天气怎么样？心情如何？', hints:['今天天气晴朗，万里无云，我的心情也像阳光一样灿烂。','今天下起了淅淅沥沥的小雨，不过发生了一件特别有趣的事！','今天星期六，我早早起床，期待着今天的特别计划。'] },
      { name:'② 今天发生了什么', q:'按顺序写写今天印象最深的一件事！', hints:['上午，我和爸爸妈妈一起去做了……','最精彩的部分开始了，我小心翼翼地……','没想到居然发生了意想不到的小插曲……'] },
      { name:'③ 我的感受与细节', q:'当时心里想了什么？看到了什么细节？', hints:['我一边做一边心里乐开了花，觉得特别有成就感。','闻着香喷喷的味道，我忍不住咽了咽口水。','大家你一言我一语，笑得前仰后合。'] },
      { name:'④ 睡前小结', q:'用一句话总结今天吧！', hints:['今天真是充实又快乐的一天，我要把这份好心情记在日记里！','希望以后还能有这样难忘的一天，晚安！'] }
    ]
  },
  train: {
    label:'🚄 写电车', defTitle:'我最喜欢的日本电车',
    steps:[
      { name:'① 亮出你最爱的电车', q:'你最喜欢哪一辆日本电车？它在哪里奔跑？', hints:['在日本众多的电车里，我最喜欢的是风驰电掣的「E5 隼号新干线」！','每次说到电车，我脑海里第一个蹦出来的就是玫瑰红色的小田急浪漫特快。','绕着东京转大圆圈的抹茶绿山手线，是我最喜欢的城市小英雄！'] },
      { name:'② 描写外形与颜色（用比喻！）', q:'它是什么颜色？车头和车窗长得像什么？', hints:['它有着翡翠绿色的车顶和雪白的车身，中间画着一道亮眼的粉红腰线。','它长着一个足足十五米长的尖鼻子，像一只展翅高飞的绿色大鸟。','它最前排有一整面巨大的全景落地玻璃，明亮得像一间移动的小玻璃房！'] },
      { name:'③ 最酷的绝技或坐车体验', q:'它有什么厉害的本领？坐上去听到了什么、看到了什么？', hints:['最让我惊叹的是，它还能打开车头鼻子，和红色的小町号手拉手合体奔跑！','列车缓缓开动，发出有节奏的“咣当咣当”声，窗外的富士山和小村庄像画卷一样展开。','经过海边铁道口时，“叮当叮当”的铃声清脆悦耳，我贴在窗边看得目不转睛。'] },
      { name:'④ 表达梦想与喜爱', q:'长大了或者下次去日本，你最想做什么？', hints:['每次看到这辆帅气的电车，我都开心得手舞足蹈！','我真想下次再去日本，坐在最前排的展望席上痛痛快快地坐一趟！','希望长大以后，我也能当一名酷酷的电车司机，带着大家去看最美的风景！'] }
    ]
  }
};

const esDraft = { title:'', parts:['','','',''], composed:false };

function esCountChars(str){
  return (String(str || '').replace(/\s+/g, '')).length;
}
function esGetWorks(){
  try { return JSON.parse(localStorage.getItem('es-works') || '[]') || []; } catch (e) { return []; }
}
function esSaveWorks(arr){
  try { localStorage.setItem('es-works', JSON.stringify(arr)); } catch (e) {}
}
function esSyncDraftFromDom(){
  const t = document.getElementById('esTitle');
  if (t) esDraft.title = t.value;
  for (let i = 0; i < 4; i++){
    const ta = document.getElementById('esPart' + i);
    if (ta) esDraft.parts[i] = ta.value;
  }
}
function renderEsBuild(){
  const g = ES_GENRES[esGenre] || ES_GENRES.person;
  const works = esGetWorks();
  const totalChars = esDraft.parts.reduce((acc, s) => acc + esCountChars(s), 0);
  let previewHtml = '';
  if (esDraft.composed){
    const title = (esDraft.title || g.defTitle).trim();
    const paras = esDraft.parts.map(p => p.trim()).filter(Boolean);
    if (paras.length){
      previewHtml =
        '<div class="es-preview" id="esPreview">' +
          '<div class="es-preview-title">《' + escHtml(title) + '》</div>' +
          paras.map(p => '<p class="es-preview-p">' + escHtml(p) + '</p>').join('') +
          '<div class="es-preview-meta">共 ' + totalChars + ' 字 · 小作者：等等</div>' +
          '<div class="es-actions" style="justify-content:center">' +
            '<button class="btn primary" data-act="es-read-mine">🔊 朗读我的作文</button>' +
            '<button class="btn mint" data-act="es-save-work">💾 保存到作品集</button>' +
            '<button class="btn ghost" data-act="es-copy-work">📋 复制全文</button>' +
          '</div>' +
        '</div>';
    }
  }
  const savedHtml = works.length
    ? '<div class="es-saved-wrap"><div class="es-block-h"><b>📚 我的作品集（' + works.length + ' 篇）</b><span>保存在本设备</span></div>' +
      works.map((w, i) =>
        '<div class="es-saved-item">' +
          '<div class="es-saved-top"><b>《' + escHtml(w.title) + '》</b><span>' + escHtml(w.date) + ' · ' + w.chars + ' 字</span></div>' +
          '<div class="es-saved-body">' + escHtml(w.text) + '</div>' +
          '<div class="es-actions" style="margin-top:4px">' +
            '<button class="es-mini" data-act="es-work-say" data-i="' + i + '">🔊 朗读</button>' +
            '<button class="es-mini" data-act="es-work-load" data-i="' + i + '">✏️ 继续编辑</button>' +
            '<button class="es-mini" data-act="es-work-del" data-i="' + i + '">🗑 删除</button>' +
          '</div>' +
        '</div>'
      ).join('') + '</div>'
    : '';

  esBuildEl.innerHTML =
    '<div class="es-chips-row">' +
      Object.keys(ES_GENRES).map(k => '<button class="es-chip' + (k === esGenre ? ' on' : '') + '" data-act="es-genre" data-g="' + k + '">' + ES_GENRES[k].label + '</button>').join('') +
    '</div>' +
    '<div class="es-block">' +
      '<div class="es-block-h"><b>🏷️ 作文题目</b><span id="esCharTotal">已写 ' + totalChars + ' 字</span></div>' +
      '<input class="es-input" id="esTitle" placeholder="给你的作文起个好听的题目，如：' + escAttr(g.defTitle) + '" value="' + escAttr(esDraft.title) + '">' +
    '</div>' +
    g.steps.map((st, i) =>
      '<div class="es-block">' +
        '<div class="es-block-h"><b>' + st.name + '</b><span>' + st.q + '</span></div>' +
        '<div class="es-hints">' +
          st.hints.map((h, hi) => '<button class="es-hint-chip" data-act="es-insert" data-p="' + i + '" data-h="' + hi + '">➕ ' + escHtml(h) + '</button>').join('') +
        '</div>' +
        '<textarea class="es-ta" id="esPart' + i + '" placeholder="点上面蓝色灵感句可以直接填入，也可以自己发挥哦…">' + escHtml(esDraft.parts[i]) + '</textarea>' +
      '</div>'
    ).join('') +
    '<div class="es-actions">' +
      '<button class="btn primary" data-act="es-compose">✨ 合成我的作文</button>' +
      '<button class="btn ghost" data-act="es-clear-draft">🧹 清空重写</button>' +
    '</div>' +
    '<div class="math-fb" id="esBuildFb" style="min-height:24px;padding-top:8px"></div>' +
    previewHtml + savedHtml;
}

/* ---------- 4. 修辞与病句小医生闯关 ---------- */
const ES_QUIZ_BANK = [
  { tag:'修辞辨一辨', q:'「弯弯的月亮像一只小小的船儿挂在夜空。」这句话用了什么修辞手法？',
    opts:['比喻','拟人','排比','夸张'], ans:0, exp:'把「弯弯的月亮」比作「小小的船儿」，有比喻词「像」，是比喻句。' },
  { tag:'修辞辨一辨', q:'「春风轻轻地抚摸着小草的脸颊，唤醒了沉睡的大地。」这句话用了什么修辞？',
    opts:['比喻','拟人','反问','夸张'], ans:1, exp:'让春风像人一样会「抚摸」、大地会「沉睡」，赋予事物人的动作，是拟人句。' },
  { tag:'修辞辨一辨', q:'「公园里的花真美啊！有的红似火，有的粉似霞，有的白似雪。」这句话用了什么修辞？',
    opts:['夸张','反问','排比 + 比喻','设问'], ans:2, exp:'连续三个「有的……似……」句式整齐是排比，把花比作火、霞、雪是比喻。' },
  { tag:'修辞辨一辨', q:'「教室里安静极了，连一根针掉在地上都能听见！」这句话用了什么修辞？',
    opts:['比喻','拟人','排比','夸张'], ans:3, exp:'为了突出非常安静，故意往极端里说「连针掉地上都能听见」，是夸张句。' },
  { tag:'修辞辨一辨', q:'「秋风一吹，银杏叶跳起了欢快的圆舞曲。」这句话用了什么修辞？',
    opts:['拟人','比喻','设问','夸张'], ans:0, exp:'银杏叶像人一样会「跳圆舞曲」，把落叶写活了，是拟人句。' },
  { tag:'修辞辨一辨', q:'「火红的枫叶宛如一枚枚精美的邮票，邮来了秋天的凉爽。」这句话用了什么修辞？',
    opts:['排比','比喻','夸张','反问'], ans:1, exp:'「宛如」也是比喻词，把枫叶比作邮票，既形象又富有画面感。' },
  { tag:'精准选好词', q:'「微风轻轻地（　）过我的脸庞，带来阵阵花香。」括号里填哪个动词最传神？',
    opts:['打','拂','冲','砸'], ans:1, exp:'「拂」表示轻轻擦过，最能写出微风柔和温柔的感觉。' },
  { tag:'精准选好词', q:'「小猫（　）地盯着鱼缸里游动的小金鱼，一动也不动。」选哪个成语最贴切？',
    opts:['东张西望','目不转睛','手忙脚乱','大步流星'], ans:1, exp:'「目不转睛」形容注意力高度集中，刚好对应「一动也不动」。' },
  { tag:'精准选好词', q:'「为了不吵醒正在午睡的奶奶，我（　）地推开房门。」选哪个词最好？',
    opts:['大摇大摆','健步如飞','蹑手蹑脚','兴高采烈'], ans:2, exp:'「蹑手蹑脚」形容放轻脚步、生怕发出声音。' },
  { tag:'精准选好词', q:'「一轮金黄的圆月慢慢（　）上了墨蓝色的夜空。」哪个动词更有画面感？',
    opts:['爬','跑','扔','砸'], ans:0, exp:'用「爬」字把月亮写活了，生动表现月亮缓缓升起的样子。' },
  { tag:'精准选好词', q:'「比赛结果公布前，我的心像揣了只小兔子一样（　）。」括号里填哪个成语？',
    opts:['眉开眼笑','忐忑不安','胸有成竹','心花怒放'], ans:1, exp:'「忐忑不安」专门形容心里七上八下、非常紧张的心情。' },
  { tag:'精准选好词', q:'「秋天到了，果园里挂满了红彤彤的苹果，真是（　）！」选哪个成语最合适？',
    opts:['春暖花开','冰天雪地','硕果累累','骄阳似火'], ans:2, exp:'「硕果累累」形容秋天果实结得又大又多。' },
  { tag:'病句小医生', q:'找出病句病因并选出正确改法：「我忍不住情不自禁地笑了起来。」',
    opts:['删去“忍不住”或“情不自禁地”','把“笑”改成“哭”','句尾加上“了”','不用修改，完全正确'], ans:0, exp:'「忍不住」和「情不自禁」意思重复啰嗦，去掉其中一个句子就通顺了！' },
  { tag:'病句小医生', q:'下面哪一项修改正确？原句：「公园里开满了五颜六色的红花。」',
    opts:['把“公园”改成“花园”','去掉“五颜六色的”或把“红花”改成“鲜花”','把“开满”改成“长满”','不用修改'], ans:1, exp:'「五颜六色」和「红花」前后矛盾，改成「五颜六色的鲜花」或「红花」才合理。' },
  { tag:'病句小医生', q:'下面哪一项修改正确？原句：「通过这次活动，使我学会了团结合作。」',
    opts:['把“团结”改成“友好”','去掉“通过”或去掉“使”','把“我”改成“大家”','不用修改'], ans:1, exp:'「通过……使……」连用导致句子缺少主语，去掉其中一个主语「我」就清晰了。' },
  { tag:'病句小医生', q:'下面哪一项修改正确？原句：「我穿上了干净的衣服和红领巾去上学。」',
    opts:['改成“我穿上了干净的衣服，戴上了红领巾去上学。”','把“干净”改成“漂亮”','把“上学”改成“回家”','不用修改'], ans:0, exp:'衣服可以「穿」，但红领巾不能「穿」，必须用「戴」，这叫搭配不当。' },
  { tag:'病句小医生', q:'下面哪一项修改正确？原句：「桌子上摆着苹果、香蕉、西瓜和蔬菜。」',
    opts:['把“苹果”去掉','去掉“和蔬菜”，或把“蔬菜”改成“梨”等水果','把“摆着”改成“拿着”','不用修改'], ans:1, exp:'苹果、香蕉、西瓜都是水果，和「蔬菜」分类并列不当，归类要统一。' },
  { tag:'病句小医生', q:'下面哪一项修改正确？原句：「昨天晚上一定可能要下大雨。」',
    opts:['去掉“一定”或去掉“可能”','把“大雨”改成“小雨”','把“晚上”改成“白天”','不用修改'], ans:0, exp:'「一定」表示肯定，「可能」表示不确定，放在一起前后矛盾，保留一个即可。' }
];

const EQ = { list:[], idx:0, score:0, wrong:[], started:false, done:false, locked:false, isRetry:false };
function esQuizBest(){ try { return parseInt(localStorage.getItem('es-quiz-best') || '0', 10) || 0; } catch (e) { return 0; } }
function esSetQuizBest(v){ try { if (v > esQuizBest()) localStorage.setItem('es-quiz-best', String(v)); } catch (e) {} }

function renderEsQuizIntro(){
  EQ.started = false; EQ.done = false; EQ.locked = false;
  esQuizEl.innerHTML =
    '<div class="math-stage">' +
      '<div class="math-intro-emoji">🔧</div>' +
      '<div class="math-intro-title">修辞与病句小医生</div>' +
      '<div class="math-intro-desc">一共 10 道小学语文高分必考题：<br>辨认比喻/拟人/排比/夸张 · 挑选传神好词 · 诊断修改常见病句</div>' +
      '<div class="btn-row"><button class="btn primary" data-act="es-quiz-start">开始闯关</button></div>' +
      '<div class="math-best">最好成绩 ' + esQuizBest() + ' / 10</div>' +
    '</div>';
}
function startEsQuiz(retryList){
  stopAllSpeech();
  clearAppTimers();
  EQ.isRetry = Array.isArray(retryList) && retryList.length > 0;
  EQ.list = EQ.isRetry ? retryList.slice() : shuffle(ES_QUIZ_BANK).slice(0, 10);
  EQ.idx = 0; EQ.score = 0; EQ.wrong = [];
  EQ.started = true; EQ.done = false; EQ.locked = false;
  renderEsQuizQ();
}
function renderEsQuizQ(){
  if (!EQ.started || EQ.done) return;
  const total = EQ.list.length;
  if (EQ.idx >= total){ finishEsQuiz(); return; }
  const q = EQ.list[EQ.idx];
  esQuizEl.innerHTML =
    '<div class="math-meta"><span>' + (EQ.isRetry ? '错题重练' : '修辞病句闯关') + '</span>' +
      '<span>第 ' + (EQ.idx + 1) + ' / ' + total + ' 题　得分 <b>' + EQ.score + '</b></span></div>' +
    '<div class="quiz-bar"><i style="width:' + (EQ.idx / total * 100) + '%"></i></div>' +
    '<div class="es-q-box">' +
      '<div class="es-q-tag">' + q.tag + '</div>' +
      '<div class="es-q-text">' + escHtml(q.q) + '</div>' +
      '<div class="es-actions" style="margin-top:8px"><button class="es-mini" data-act="es-say-text" data-txt="' + escAttr(q.q) + '">🔊 听题目</button></div>' +
    '</div>' +
    '<div class="es-q-opts">' +
      q.opts.map((opt, i) => '<button class="es-q-opt" data-act="es-quiz-choose" data-i="' + i + '">' + ['A','B','C','D'][i] + '. ' + escHtml(opt) + '</button>').join('') +
    '</div>' +
    '<div class="math-fb" id="esQuizFb"></div>';
}
function onEsQuizChoose(btn){
  if (EQ.locked || EQ.done || !EQ.started) return;
  const q = EQ.list[EQ.idx];
  const pick = +btn.dataset.i;
  const fb = document.getElementById('esQuizFb');
  const all = esQuizEl.querySelectorAll('.es-q-opt');
  EQ.locked = true;
  all.forEach(b => { b.disabled = true; });
  if (pick === q.ans){
    btn.classList.add('right');
    EQ.score += 1;
    addStars(2);
    beep('ok');
    confetti(14);
    if (fb) fb.textContent = '✅ 答对啦！' + q.exp;
  } else {
    btn.classList.add('wrong');
    EQ.wrong.push(q);
    recordWrong({
      module: 'essay',
      category: q.tag || '修辞病句',
      question: q.q,
      correctAnswer: (q.opts && q.opts[q.ans]) || String(q.ans),
      userAnswer: (q.opts && q.opts[pick]) || '',
    });
    beep('no');
    if (all[q.ans]) all[q.ans].classList.add('right');
    if (fb) fb.textContent = '💡 解析：' + q.exp;
  }
  scheduleTask(() => { EQ.locked = false; EQ.idx += 1; renderEsQuizQ(); }, 2300);
}
function finishEsQuiz(){
  EQ.done = true; EQ.locked = true;
  const total = EQ.list.length, score = EQ.score, rate = total ? score / total : 0;
  const stars = rate >= 0.9 ? 5 : rate >= 0.7 ? 3 : rate >= 0.5 ? 2 : 1;
  addStars(stars);
  recordEvent({
    module: 'essay',
    action: 'quiz-finish',
    title: '作文工坊 · 修辞与病句小医生',
    score,
    total,
    stars,
    detail: EQ.wrong.length ? '错题 ' + EQ.wrong.length + ' 道' : '全部答对',
  });
  if (!EQ.isRetry) esSetQuizBest(score);
  const msg = score === total ? '太厉害了，你就是作文小医生冠军！'
    : rate >= 0.7 ? '很棒！已经掌握了大部分修辞和改病句技巧'
    : '多练一轮，写作文时一定能少犯病句、妙笔生花！';
  esQuizEl.innerHTML =
    '<div class="math-stage">' +
      '<div class="math-intro-emoji">' + (rate >= 0.9 ? '🏆' : rate >= 0.7 ? '🎉' : '💪') + '</div>' +
      '<div class="math-intro-title">答对 ' + score + ' / ' + total + ' 题</div>' +
      '<div class="result-stars">' + '⭐'.repeat(stars) + '</div>' +
      '<div class="result-msg">' + msg + '</div>' +
      '<div class="btn-row">' +
        '<button class="btn primary" data-act="es-quiz-start">🔁 再测一轮</button>' +
        (EQ.wrong.length ? '<button class="btn mint" data-act="es-quiz-retry">🎯 只练错题（' + EQ.wrong.length + '道）</button>' : '') +
      '</div>' +
      (!EQ.isRetry ? '<div class="math-best">最好成绩 ' + esQuizBest() + ' / 10</div>' : '') +
    '</div>';
  if (rate >= 0.7) confetti(40);
}

function setEsMode(m){
  stopAllSpeech();
  clearAppTimers();
  esMode = m;
  Array.from(esModesEl.children).forEach(b => {
    const on = b.dataset.mode === m;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  esExpandEl.hidden = m !== 'expand';
  esBankEl.hidden = m !== 'bank';
  esBuildEl.hidden = m !== 'build';
  esQuizEl.hidden = m !== 'quiz';
  if (m === 'expand') renderEsExpand();
  else if (m === 'bank') renderEsBank();
  else if (m === 'build') renderEsBuild();
  else renderEsQuizIntro();
}


  const onInput = (e) => {
    if (!e.target || !e.target.id) return;
    if (e.target.id === 'esTitle' || /^esPart[0-3]$/.test(e.target.id)) {
      esSyncDraftFromDom();
      const total = esDraft.parts.reduce((acc, s) => acc + esCountChars(s), 0);
      const el = document.getElementById('esCharTotal');
      if (el) el.textContent = '已写 ' + total + ' 字';
    }
  };
  const onClick = (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {
    case 'es-mode': {
      setEsMode(t.dataset.mode);
      break;
    }
    case 'es-exp-pick': {
      esExpIdx = parseInt(t.dataset.i, 10) || 0;
      esExpSteps = [true, true, true, true];
      renderEsExpand();
      break;
    }
    case 'es-exp-step': {
      const k = parseInt(t.dataset.k, 10);
      esExpSteps[k] = !esExpSteps[k];
      renderEsExpand();
      break;
    }
    case 'es-exp-all': {
      esExpSteps = [true, true, true, true];
      renderEsExpand();
      const itAll = ES_EXPANDS[esExpIdx];
      if (itAll) speakZh(buildExpandedText(itAll, esExpSteps).plain, 0.9);
      break;
    }
    case 'es-exp-reset': {
      esExpSteps = [false, false, false, false];
      renderEsExpand();
      break;
    }
    case 'es-exp-say': {
      const itSay = ES_EXPANDS[esExpIdx];
      if (itSay) speakZh(buildExpandedText(itSay, esExpSteps).plain, 0.9);
      break;
    }
    case 'es-try-say': {
      const inp = document.getElementById('esTryInput');
      const txt = inp ? inp.value.trim() : '';
      if (txt) speakZh(txt, 0.9);
      else showVoiceTip('先在输入框里写一句你的仿写句子吧 ✏️', 'es-try-empty');
      break;
    }
    case 'es-bank-cat': {
      esBankCat = t.dataset.cat;
      renderEsBank();
      break;
    }
    case 'es-say-text': {
      if (t.dataset.txt) speakZh(t.dataset.txt, 0.9);
      break;
    }
    case 'es-fav': {
      esToggleFav(t.dataset.w, t.dataset.d, t.dataset.ex);
      break;
    }
    case 'es-genre': {
      esSyncDraftFromDom();
      esGenre = t.dataset.g;
      esDraft.composed = false;
      renderEsBuild();
      break;
    }
    case 'es-insert': {
      esSyncDraftFromDom();
      const pIdx = parseInt(t.dataset.p, 10) || 0;
      const hIdx = parseInt(t.dataset.h, 10) || 0;
      const gCur = ES_GENRES[esGenre];
      const hint = gCur && gCur.steps[pIdx] && gCur.steps[pIdx].hints[hIdx];
      if (hint){
        esDraft.parts[pIdx] = (esDraft.parts[pIdx] ? esDraft.parts[pIdx] + '' : '') + hint;
        const ta = document.getElementById('esPart' + pIdx);
        if (ta){ ta.value = esDraft.parts[pIdx]; ta.focus(); }
        const total = esDraft.parts.reduce((acc, s) => acc + esCountChars(s), 0);
        const el = document.getElementById('esCharTotal');
        if (el) el.textContent = '已写 ' + total + ' 字';
      }
      break;
    }
    case 'es-compose': {
      esSyncDraftFromDom();
      const chars = esDraft.parts.reduce((acc, s) => acc + esCountChars(s), 0);
      if (chars < 10){
        const fb = document.getElementById('esBuildFb');
        if (fb) fb.textContent = '✏️ 至少先写 10 个字（或点蓝色灵感句填入）再合成作文哦！';
        beep('no');
        break;
      }
      esDraft.composed = true;
      renderEsBuild();
      beep('ok');
      if (chars >= 30){ addStars(3); confetti(26); }
      const pv = document.getElementById('esPreview');
      if (pv) scrollCardIntoView(pv);
      break;
    }
    case 'es-read-mine': {
      const gR = ES_GENRES[esGenre];
      const title = (esDraft.title || gR.defTitle).trim();
      const body = esDraft.parts.map(p => p.trim()).filter(Boolean).join('。');
      if (body) speakZh(title + '。' + body, 0.9);
      break;
    }
    case 'es-save-work': {
      esSyncDraftFromDom();
      const gS = ES_GENRES[esGenre];
      const title = (esDraft.title || gS.defTitle).trim();
      const paras = esDraft.parts.map(p => p.trim()).filter(Boolean);
      if (!paras.length) break;
      const text = paras.join('\n');
      const chars = esCountChars(text);
      const now = new Date();
      const date = (now.getMonth() + 1) + '月' + now.getDate() + '日';
      const works = esGetWorks();
      works.unshift({ title, text, parts: esDraft.parts.slice(), genre: esGenre, chars, date });
      esSaveWorks(works.slice(0, 30));
      recordEvent({
        module: 'essay',
        action: 'essay-save',
        title: '保存新作文《' + title + '》',
        stars: 0,
        detail: '共 ' + chars + ' 字',
      });
      syncSnapshot();
      beep('ok');
      confetti(22);
      renderEsBuild();
      const fb = document.getElementById('esBuildFb');
      if (fb) fb.textContent = '✅ 已保存到「我的作品集」啦！';
      break;
    }
    case 'es-copy-work': {
      const gC = ES_GENRES[esGenre];
      const title = (esDraft.title || gC.defTitle).trim();
      const text = '《' + title + '》\n' + esDraft.parts.map(p => p.trim()).filter(Boolean).map(p => '　　' + p).join('\n');
      if (navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(() => {
          const fb = document.getElementById('esBuildFb');
          if (fb) fb.textContent = '📋 已复制全文，可以粘贴发给爸爸妈妈或老师啦！';
        }).catch(() => {});
      } else {
        const fb = document.getElementById('esBuildFb');
        if (fb) fb.textContent = '可以长按上方作文卡片选中复制哦';
      }
      break;
    }
    case 'es-clear-draft': {
      esDraft.title = '';
      esDraft.parts = ['', '', '', ''];
      esDraft.composed = false;
      renderEsBuild();
      break;
    }
    case 'es-work-say': {
      const w = esGetWorks()[parseInt(t.dataset.i, 10)];
      if (w) speakZh(w.title + '。' + w.text, 0.9);
      break;
    }
    case 'es-work-load': {
      const w = esGetWorks()[parseInt(t.dataset.i, 10)];
      if (w){
        esGenre = w.genre && ES_GENRES[w.genre] ? w.genre : 'person';
        esDraft.title = w.title || '';
        esDraft.parts = Array.isArray(w.parts) && w.parts.length === 4 ? w.parts.slice() : [w.text || '', '', '', ''];
        esDraft.composed = true;
        renderEsBuild();
        scrollCardIntoView(esBuildEl);
      }
      break;
    }
    case 'es-work-del': {
      const works = esGetWorks();
      const idx = parseInt(t.dataset.i, 10);
      if (idx >= 0 && idx < works.length){
        works.splice(idx, 1);
        esSaveWorks(works);
        renderEsBuild();
      }
      break;
    }
    case 'es-quiz-start': {
      startEsQuiz();
      break;
    }
    case 'es-quiz-retry': {
      if (EQ.wrong.length) startEsQuiz(EQ.wrong);
      break;
    }
    case 'es-quiz-choose': {
      onEsQuizChoose(t);
      break;
    }

    }
  };

  root.addEventListener('input', onInput);
  root.addEventListener('click', onClick);

  setEsMode(esMode);

  return () => {
    root.removeEventListener('input', onInput);
    root.removeEventListener('click', onClick);
  };
}
