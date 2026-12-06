import { JP_LESSONS_N1 } from './jpCourseDataN1';
import { JP_LESSONS_N2 } from './jpCourseDataN2';
import { JP_LESSONS_N3 } from './jpCourseDataN3';
import { N5N4_LESSON_ENRICH, type LessonEnrichPack } from './jpCourseN5N4Enrich';
import { N3_LESSON_ENRICH } from './jpCourseN3Enrich';
import { N2_LESSON_ENRICH } from './jpCourseN2Enrich';
import { N1_LESSON_ENRICH } from './jpCourseN1Enrich';

export type ChunkRole = 'topic' | 'particle' | 'verb' | 'noun' | 'adj' | 'polite';
export type CourseStage = 'N5N4' | 'N3' | 'N2' | 'N1';

export interface LessonChunk {
  jp: string;
  kana?: string;
  zh: string;
  role: ChunkRole;
}

export interface LessonWord {
  jp: string;
  kana: string;
  zh: string;
  hint?: string;
}

export interface LessonSentence {
  speaker: string;
  chunks: LessonChunk[];
  jpPlain: string;
  jpRuby: string;
  zh: string;
}

export interface LessonCheck {
  prompt: string;
  zhHint?: string;
  audioJa?: string;
  options: [string, string, string, string];
  ans: string;
  explain: string;
}

export interface JpLesson {
  num: number;
  id: string;
  stage?: CourseStage;
  emoji: string;
  title: string;
  subtitle: string;
  formula: string;
  grammarExplain: string;
  usageNotes?: string[];
  commonMistakes?: string[];
  miniExamples: Array<{ jpRuby: string; zh: string; tag?: string }>;
  words: LessonWord[];
  dialogue: LessonSentence[];
  checks: LessonCheck[];
  jlptBridgeChecks?: LessonCheck[];
  nextTip: string;
}

export const COURSE_STAGES: Array<{
  id: CourseStage;
  emoji: string;
  label: string;
  range: string;
  srsLevel: 'L1' | 'L2' | 'L3';
  desc: string;
}> = [
  {
    id: 'N5N4',
    emoji: '🌱',
    label: 'Stage 1 · N5-N4 入门',
    range: '第 1–12 课',
    srsLevel: 'L1',
    desc: '零基础五十音起步：语序、助词、ます/て/ない/た形与日常生存骨架',
  },
  {
    id: 'N3',
    emoji: '💼',
    label: 'Stage 2 · N3 核心进阶',
    range: '第 13–24 课',
    srsLevel: 'L2',
    desc: '打通普通形、条件句、授受、自他动词、被动使役与日本职场敬语入门',
  },
  {
    id: 'N2',
    emoji: '🏆',
    label: 'Stage 3 · N2 考级冲刺',
    range: '第 25–36 课',
    srsLevel: 'L3',
    desc: '攻克 JLPT N2 必考复合语法、商业阅读支架与职场邮件郑重敬语',
  },
  {
    id: 'N1',
    emoji: '👑',
    label: 'Stage 4 · N1 巅峰精通',
    range: '第 37–48 课',
    srsLevel: 'L3',
    desc: '打通 JLPT N1 书面高阶句型、新闻社论逻辑、文语残余与商务谈判外交敬语',
  },
];

export const CHUNK_ROLE_LABEL: Record<ChunkRole, string> = {
  topic: '主语/指示',
  particle: '助词',
  noun: '名词',
  verb: '动词',
  adj: '形容词',
  polite: '礼貌/句尾',
};

export const JP_LESSONS: JpLesson[] = [
  /* ===================== 第 1 课 ===================== */
  {
    num: 1,
    id: 'lesson-01',
    emoji: '👋',
    title: '最核心的第一块积木：A は B です',
    subtitle: '我是… / 这是… / 是…吗？（搞懂日语最基础语序）',
    formula: 'A ＋ は(wa) ＋ B ＋ です(是) ｜ 句尾加 か ＝ 变成疑问句',
    grammarExplain:
      '日语没有像英文那样复杂的 be 动词变化，不管“我/你/他/这/那”，肯定句全用「A は B です」。注意：助词「は」写成 ha，但作为主题助词时读作 wa！否定是「ではありません（口语：じゃないです）」。',
    miniExamples: [
      { jpRuby: '{私|わたし}は{中国人|ちゅうごくじん}です。', zh: '我是中国人。' },
      { jpRuby: 'これはお{茶|ちゃ}ですか。', zh: '这是茶吗？' },
    ],
    words: [
      { jp: '私', kana: 'わたし', zh: '我', hint: '最通用的礼貌第一人称' },
      { jp: '会社員', kana: 'かいしゃいん', zh: '公司职员', hint: '自我介绍高频词' },
      { jp: '今年', kana: 'ことし', zh: '今年', hint: '时间词' },
      { jp: '日本', kana: 'にほん', zh: '日本', hint: '也可读 にっぽん' },
      { jp: 'はい', kana: 'はい', zh: '是的 / 好的', hint: '肯定回应' },
      { jp: 'いいえ', kana: 'いいえ', zh: '不是 / 不用了', hint: '否定回应' },
    ],
    dialogue: [
      {
        speaker: '我',
        jpPlain: 'はじめまして。私は会社員です。',
        jpRuby: 'はじめまして。{私|わたし}は{会社員|かいしゃいん}です。',
        zh: '初次见面。我是公司职员。',
        chunks: [
          { jp: 'はじめまして', zh: '初次见面', role: 'polite' },
          { jp: '私', kana: 'わたし', zh: '我', role: 'topic' },
          { jp: 'は', kana: 'wa', zh: '关于(主题)', role: 'particle' },
          { jp: '会社員', kana: 'かいしゃいん', zh: '公司职员', role: 'noun' },
          { jp: 'です', zh: '是(礼貌)', role: 'polite' },
        ],
      },
      {
        speaker: '邻居',
        jpPlain: '日本は初めてですか。',
        jpRuby: '{日本|にほん}は{初|はじ}めてですか。',
        zh: '您是第一次来日本吗？',
        chunks: [
          { jp: '日本', kana: 'にほん', zh: '日本', role: 'topic' },
          { jp: 'は', kana: 'wa', zh: '关于', role: 'particle' },
          { jp: '初めて', kana: 'はじめて', zh: '第一次', role: 'noun' },
          { jp: 'です', zh: '是', role: 'polite' },
          { jp: 'か', zh: '吗？', role: 'particle' },
        ],
      },
      {
        speaker: '我',
        jpPlain: 'はい、今年からです。よろしくお願いします。',
        jpRuby: 'はい、{今年|ことし}からです。よろしくお{願|ねが}いします。',
        zh: '是的，从今年开始的。请多多关照。',
        chunks: [
          { jp: 'はい', zh: '是的', role: 'polite' },
          { jp: '今年', kana: 'ことし', zh: '今年', role: 'noun' },
          { jp: 'から', zh: '从…起', role: 'particle' },
          { jp: 'です', zh: '是', role: 'polite' },
          { jp: 'よろしくお願いします', kana: 'よろしくおねがいします', zh: '请多关照', role: 'polite' },
        ],
      },
    ],
    checks: [
      {
        prompt: '在「私は会社員です」中，助词「は」应该读作什么？',
        options: ['wa（わ）', 'ha（は）', 'ga（が）', 'o（を）'],
        ans: 'wa（わ）',
        explain: '平假名「は」平时读 ha，但做主题助词时固定读 wa！',
      },
      {
        prompt: '想把「会社員です（是公司职员）」变成疑问句“您是公司职员吗？”，句尾加哪个字？',
        options: ['か', 'の', 'を', 'も'],
        ans: 'か',
        explain: '日语礼貌句尾直接加「か」就变成疑问句「会社員ですか」。',
      },
      {
        prompt: '听音频，这句话是什么意思？',
        audioJa: 'はじめまして。私は会社員です。',
        options: ['初次见面，我是公司职员。', '再见，我是学生。', '谢谢，这是日本。', '不好意思，请问洗手间在哪？'],
        ans: '初次见面，我是公司职员。',
        explain: 'はじめまして（初次见面）+ 私は会社員です（我是公司职员）。',
      },
    ],
    nextTip: '你已经掌握日语第一块核心骨架！第 2 课学完就能直接在日本点咖啡和买东西啦。',
  },

  /* ===================== 第 2 课 ===================== */
  {
    num: 2,
    id: 'lesson-02',
    emoji: '☕',
    title: '点餐购物神句：これ ＋ を ＋ ください',
    subtitle: '指着菜单立刻开口：“请给我一个这个！”',
    formula: '东西（これ / コーヒー） ＋ を(o) ＋ 数量 ＋ ください(请给我)',
    grammarExplain:
      '「これ(这个)、それ(那个)、あれ(远处那个)」是手指点东西三剑客！助词「を」读作 o，用来引出“动作的对象（把……）”。只要记住「〇〇をください」，在日本餐厅和便利店立刻能生存！',
    miniExamples: [
      { jpRuby: 'これを{一|ひと}つください。', zh: '请给我一个这个。' },
      { jpRuby: 'お{水|みず}をください。', zh: '请给我一杯水。' },
    ],
    words: [
      { jp: 'これ', kana: 'これ', zh: '这个（离我近）', hint: '手指着菜单用これ' },
      { jp: 'それ', kana: 'それ', zh: '那个（离对方近）', hint: '指柜台里店员旁边的东西' },
      { jp: 'コーヒー', kana: 'こーひー', zh: '咖啡', hint: '片假名 coffee' },
      { jp: 'お水', kana: 'おみず', zh: '水', hint: '前面加 お 更礼貌' },
      { jp: '一つ', kana: 'ひとつ', zh: '一个', hint: '两个是 ふたつ' },
      { jp: 'ください', kana: 'ください', zh: '请给我……', hint: '点餐购物万能尾句' },
    ],
    dialogue: [
      {
        speaker: '我',
        jpPlain: 'すみません、これを一つください。',
        jpRuby: 'すみません、これを{一|ひと}つください。',
        zh: '不好意思，请给我一个这个。',
        chunks: [
          { jp: 'すみません', zh: '不好意思', role: 'polite' },
          { jp: 'これ', zh: '这个', role: 'topic' },
          { jp: 'を', kana: 'o', zh: '把(对象)', role: 'particle' },
          { jp: '一つ', kana: 'ひとつ', zh: '一个', role: 'noun' },
          { jp: 'ください', zh: '请给我', role: 'verb' },
        ],
      },
      {
        speaker: '店员',
        jpPlain: 'ホットコーヒーですか、アイスですか。',
        jpRuby: 'ホットコーヒーですか、アイスですか。',
        zh: '请问要热咖啡还是冰咖啡？',
        chunks: [
          { jp: 'ホットコーヒー', zh: '热咖啡', role: 'noun' },
          { jp: 'ですか', zh: '是…吗', role: 'polite' },
          { jp: 'アイス', zh: '冰的', role: 'noun' },
          { jp: 'ですか', zh: '是…吗', role: 'polite' },
        ],
      },
      {
        speaker: '我',
        jpPlain: 'アイスコーヒーとお水をください。',
        jpRuby: 'アイスコーヒーとお{水|みず}をください。',
        zh: '请给我一杯冰咖啡和一杯水。',
        chunks: [
          { jp: 'アイスコーヒー', zh: '冰咖啡', role: 'noun' },
          { jp: 'と', zh: '和(连接名词)', role: 'particle' },
          { jp: 'お水', kana: 'おみず', zh: '水', role: 'noun' },
          { jp: 'を', kana: 'o', zh: '把', role: 'particle' },
          { jp: 'ください', zh: '请给我', role: 'verb' },
        ],
      },
    ],
    checks: [
      {
        prompt: '在餐厅指着菜单说“请给我一个这个”，括号里填哪个助词？「これ（　）一つください。」',
        options: ['を', 'は', 'か', 'で'],
        ans: 'を',
        explain: '「〇〇をください」用助词「を」引出想要的物品。',
      },
      {
        prompt: '连接两个名词“咖啡和水”，中间用哪个助词？「コーヒー（　）お水」',
        options: ['と', 'か', 'は', 'を'],
        ans: 'と',
        explain: '「A と B」表示“A 和 B”。',
      },
      {
        prompt: '「一つ（ひとつ）」是一个，那么“两个”怎么读？',
        options: ['ふたつ', 'にこつ', 'ひとつ', 'みっつ'],
        ans: 'ふたつ',
        explain: '日语固有量词：1つ(ひとつ)、2つ(ふたつ)、3つ(みっつ)，点餐天天用！',
      },
    ],
    nextTip: '今天买咖啡或点饭时就可以试试说「これを一つください」！第 3 课学问路找地方。',
  },

  /* ===================== 第 3 课 ===================== */
  {
    num: 3,
    id: 'lesson-03',
    emoji: '🗺️',
    title: '问路找地方：〇〇はどこですか',
    subtitle: '轻松问车站、洗手间、收银台和电梯在哪里',
    formula: '地点/物品 ＋ は ＋ どこ(哪里) ＋ ですか ｜ ここ(这里) / そこ(那里) / あそこ(远处)',
    grammarExplain:
      '「どこ」是疑问词“哪里”。回答位置时用「A の 方位（上/下/前/後ろ/隣）」——注意助词「の」相当于中文的“的”，把两个名词粘在一起，如「駅の近く（车站的附近）」。',
    miniExamples: [
      { jpRuby: 'お{手洗|てあら}いはどこですか。', zh: '请问洗手间在哪里？' },
      { jpRuby: 'エレベーターの{隣|となり}です。', zh: '在电梯的旁边。' },
    ],
    words: [
      { jp: 'どこ', kana: 'どこ', zh: '哪里', hint: '问地点必备疑问词' },
      { jp: 'ここ', kana: 'ここ', zh: '这里', hint: 'そこ那里 / あそこ远处' },
      { jp: '駅', kana: 'えき', zh: '车站', hint: '在日每天必见汉字' },
      { jp: 'お手洗い', kana: 'おてあらい', zh: '洗手间', hint: '比トイレ更礼貌' },
      { jp: '近く', kana: 'ちかく', zh: '附近', hint: '駅の近く 车站附近' },
      { jp: '隣', kana: 'となり', zh: '旁边 / 隔壁', hint: 'エレベーターの隣' },
    ],
    dialogue: [
      {
        speaker: '我',
        jpPlain: 'すみません、お手洗いはどこですか。',
        jpRuby: 'すみません、お{手洗|てあら}いはどこですか。',
        zh: '不好意思，请问洗手间在哪里？',
        chunks: [
          { jp: 'すみません', zh: '不好意思', role: 'polite' },
          { jp: 'お手洗い', kana: 'おてあらい', zh: '洗手间', role: 'topic' },
          { jp: 'は', kana: 'wa', zh: '关于', role: 'particle' },
          { jp: 'どこ', zh: '哪里', role: 'noun' },
          { jp: 'ですか', zh: '是…吗', role: 'polite' },
        ],
      },
      {
        speaker: '店员',
        jpPlain: 'あそこです。エレベーターの隣です。',
        jpRuby: 'あそこです。エレベーターの{隣|となり}です。',
        zh: '在那边，电梯的旁边。',
        chunks: [
          { jp: 'あそこ', zh: '那边(远处)', role: 'topic' },
          { jp: 'です', zh: '是', role: 'polite' },
          { jp: 'エレベーター', zh: '电梯', role: 'noun' },
          { jp: 'の', zh: '的', role: 'particle' },
          { jp: '隣', kana: 'となり', zh: '旁边', role: 'noun' },
          { jp: 'です', zh: '是', role: 'polite' },
        ],
      },
      {
        speaker: '我',
        jpPlain: 'ありがとうございます。駅もこの近くですか。',
        jpRuby: 'ありがとうございます。{駅|えき}もこの{近|ちか}くですか。',
        zh: '谢谢。车站也在这附近吗？',
        chunks: [
          { jp: 'ありがとうございます', zh: '谢谢', role: 'polite' },
          { jp: '駅', kana: 'えき', zh: '车站', role: 'topic' },
          { jp: 'も', zh: '也', role: 'particle' },
          { jp: 'この近く', kana: 'このちかく', zh: '这附近', role: 'noun' },
          { jp: 'ですか', zh: '是…吗', role: 'polite' },
        ],
      },
    ],
    checks: [
      {
        prompt: '“电梯的旁边”在日语里应该怎么说？',
        options: ['エレベーターの隣', 'エレベーターは隣', 'エレベーターを隣', 'エレベーターか隣'],
        ans: 'エレベーターの隣',
        explain: '连接两个名词表示“……的……”，固定用助词「の」。',
      },
      {
        prompt: '「駅もこの近くですか」里的助词「も」是什么意思？',
        options: ['也', '把', '吗', '从'],
        ans: '也',
        explain: '助词「も」替代「は」，表示“……也……”。',
      },
      {
        prompt: '听音频，对方告诉你洗手间在哪里？',
        audioJa: 'あそこです。エレベーターの隣です。',
        options: ['在那边，电梯旁边。', '在这里，车站前面。', '在二楼，收银台后面。', '不好意思，这里没有。'],
        ans: '在那边，电梯旁边。',
        explain: 'あそこ（那边）+ エレベーターの隣（电梯旁边）。',
      },
    ],
    nextTip: '前 3 课都是“名词句（です）”，第 4 课我们正式解锁“动词（ます形）”，句子一下子活起来！',
  },

  /* ===================== 第 4 课 ===================== */
  {
    num: 4,
    id: 'lesson-04',
    emoji: '🏃',
    title: '动词的 4 种礼貌形态：ます / ません / ました',
    subtitle: '学会这 4 个尾巴，任何动词都能表达“做/不做/做了/没做”',
    formula: '做：〜ます ｜ 不做：〜ません ｜ 做了：〜ました ｜ 没做：〜ませんでした',
    grammarExplain:
      '日语的动词永远放在句子最后！礼貌体的动词全部以「ます」结尾，而且超级规整——只需要改尾巴就能表达现在、否定、过去和过去否定。记住：日语的“现在形（ます）”也同时表示“将来要做”！',
    miniExamples: [
      { jpRuby: '{朝|あさ}ごはんを{食|た}べます。', zh: '吃早饭 / 将要吃早饭。' },
      { jpRuby: '{昨日|きのう}、ラーメンを{食|た}べました。', zh: '昨天吃了拉面。' },
    ],
    words: [
      { jp: '食べます', kana: 'たべます', zh: '吃', hint: '原形：食べる' },
      { jp: '飲みます', kana: 'のみます', zh: '喝 / 吃药', hint: '原形：飲む' },
      { jp: '買います', kana: 'かいます', zh: '买', hint: '原形：買う' },
      { jp: '行きます', kana: 'いきます', zh: '去', hint: '原形：行く' },
      { jp: '毎日', kana: 'まいにち', zh: '每天', hint: '频率时间词' },
      { jp: '昨日', kana: 'きのう', zh: '昨天', hint: '配过去式 ました' },
    ],
    dialogue: [
      {
        speaker: '同事',
        jpPlain: '毎日、朝ごはんを食べますか。',
        jpRuby: '{毎日|まいにち}、{朝|あさ}ごはんを{食|た}べますか。',
        zh: '你每天吃早饭吗？',
        chunks: [
          { jp: '毎日', kana: 'まいにち', zh: '每天', role: 'noun' },
          { jp: '朝ごはん', kana: 'あさごはん', zh: '早饭', role: 'noun' },
          { jp: 'を', kana: 'o', zh: '把', role: 'particle' },
          { jp: '食べます', kana: 'たべます', zh: '吃', role: 'verb' },
          { jp: 'か', zh: '吗', role: 'particle' },
        ],
      },
      {
        speaker: '我',
        jpPlain: 'はい、食べます。でも、コーヒーは飲みません。',
        jpRuby: 'はい、{食|た}べます。でも、コーヒーは{飲|の}みません。',
        zh: '是的，吃。不过我不喝咖啡。',
        chunks: [
          { jp: 'はい', zh: '是的', role: 'polite' },
          { jp: '食べます', kana: 'たべます', zh: '吃', role: 'verb' },
          { jp: 'でも', zh: '不过/但是', role: 'particle' },
          { jp: 'コーヒー', zh: '咖啡', role: 'topic' },
          { jp: 'は', kana: 'wa', zh: '至于(对比)', role: 'particle' },
          { jp: '飲みません', kana: 'のみません', zh: '不喝', role: 'verb' },
        ],
      },
      {
        speaker: '我',
        jpPlain: '昨日、スーパーでパンを買いました。',
        jpRuby: '{昨日|きのう}、スーパーでパンを{買|か}いました。',
        zh: '昨天在超市买了面包。',
        chunks: [
          { jp: '昨日', kana: 'きのう', zh: '昨天', role: 'noun' },
          { jp: 'スーパー', zh: '超市', role: 'noun' },
          { jp: 'で', zh: '在(动作场所)', role: 'particle' },
          { jp: 'パン', zh: '面包', role: 'noun' },
          { jp: 'を', kana: 'o', zh: '把', role: 'particle' },
          { jp: '買いました', kana: 'かいました', zh: '买了(过去)', role: 'verb' },
        ],
      },
    ],
    checks: [
      {
        prompt: '把「買います（买）」变成过去式“买了”，应该怎么变？',
        options: ['買いました', '買いません', '買いますた', '買いでした'],
        ans: '買いました',
        explain: '礼貌动词过去式统一把「ます」换成「ました」！',
      },
      {
        prompt: '“昨天没喝咖啡”的正确动词形式是？',
        options: ['飲みませんでした', '飲みません', '飲みました', '飲まないでした'],
        ans: '飲みませんでした',
        explain: '过去否定固定是「〜ませんでした」。',
      },
      {
        prompt: '日语的动词在句子里通常放在什么位置？',
        options: ['句子最后面', '主语紧后面', '句子最开头', '助词「は」前面'],
        ans: '句子最后面',
        explain: '日语是 SOV（主-宾-动）语序，听懂日语句子的关键是一定要听到最后！',
      },
    ],
    nextTip: '动词 4 个尾巴已拿下！第 5 课专门打通让你最容易迷糊的三个出行助词「で・に・へ」。',
  },

  /* ===================== 第 5 课 ===================== */
  {
    num: 5,
    id: 'lesson-05',
    emoji: '🚃',
    title: '出行必会三大助词：で / に / へ',
    subtitle: '坐电车去公司、8点出发、刷 Suica 付钱——一次分清！',
    formula: '交通工具/手段 ＋ で ｜ 具体时间点 ＋ に ｜ 移动目的地 ＋ へ(e) / に',
    grammarExplain:
      '助词是日语的“路标”，记住这三条就搞定 80% 日常出行句：①「で」= 交通工具、支付方式或动作场所（電車で、カードで、スーパーで）；②「に」= 具体时间点（8時に）；③「へ(读作 e)」= 去往的方向目的地（会社へ行きます）。',
    miniExamples: [
      { jpRuby: '８{時|じ}に{電車|でんしゃ}で{会社|かいしゃ}へ{行|い}きます。', zh: '8 点坐电车去公司。' },
      { jpRuby: 'スイカで{払|はら}います。', zh: '刷 Suica 支付。' },
    ],
    words: [
      { jp: '電車', kana: 'でんしゃ', zh: '电车', hint: '電車で = 坐电车' },
      { jp: '会社', kana: 'かいしゃ', zh: '公司', hint: '会社へ行きます' },
      { jp: '家', kana: 'いえ', zh: '家', hint: '家へ帰ります 回家' },
      { jp: '帰ります', kana: 'かえります', zh: '回去 / 回家', hint: '原形：帰る' },
      { jp: '払います', kana: 'はらいます', zh: '支付', hint: '原形：払う' },
      { jp: '時間', kana: 'じかん', zh: '时间', hint: '8時に = 在8点' },
    ],
    dialogue: [
      {
        speaker: '同事',
        jpPlain: '毎日、何時に家を出ますか。',
        jpRuby: '{毎日|まいにち}、{何時|なんじ}に{家|いえ}を{出|で}ますか。',
        zh: '你每天几点出门？',
        chunks: [
          { jp: '毎日', kana: 'まいにち', zh: '每天', role: 'noun' },
          { jp: '何時', kana: 'なんじ', zh: '几点', role: 'noun' },
          { jp: 'に', zh: '在(时间点)', role: 'particle' },
          { jp: '家', kana: 'いえ', zh: '家', role: 'noun' },
          { jp: 'を', kana: 'o', zh: '离开', role: 'particle' },
          { jp: '出ますか', kana: 'でますか', zh: '出门吗', role: 'verb' },
        ],
      },
      {
        speaker: '我',
        jpPlain: '８時に出ます。電車で会社へ行きます。',
        jpRuby: '８{時|じ}に{出|で}ます。{電車|でんしゃ}で{会社|かいしゃ}へ{行|い}きます。',
        zh: '8 点出门，坐电车去公司。',
        chunks: [
          { jp: '８時', kana: 'はちじ', zh: '8点', role: 'noun' },
          { jp: 'に', zh: '在(时间点)', role: 'particle' },
          { jp: '出ます', kana: 'でます', zh: '出门', role: 'verb' },
          { jp: '電車', kana: 'でんしゃ', zh: '电车', role: 'noun' },
          { jp: 'で', zh: '乘/用(工具)', role: 'particle' },
          { jp: '会社', kana: 'かいしゃ', zh: '公司', role: 'noun' },
          { jp: 'へ', kana: 'e', zh: '去往(方向)', role: 'particle' },
          { jp: '行きます', kana: 'いきます', zh: '去', role: 'verb' },
        ],
      },
      {
        speaker: '我',
        jpPlain: '今日は６時に家へ帰ります。',
        jpRuby: '{今日|きょう}は６{時|じ}に{家|いえ}へ{帰|かえ}ります。',
        zh: '今天 6 点回家。',
        chunks: [
          { jp: '今日', kana: 'きょう', zh: '今天', role: 'topic' },
          { jp: 'は', kana: 'wa', zh: '关于', role: 'particle' },
          { jp: '６時', kana: 'ろくじ', zh: '6点', role: 'noun' },
          { jp: 'に', zh: '在(时间点)', role: 'particle' },
          { jp: '家', kana: 'いえ', zh: '家', role: 'noun' },
          { jp: 'へ', kana: 'e', zh: '回往', role: 'particle' },
          { jp: '帰ります', kana: 'かえります', zh: '回', role: 'verb' },
        ],
      },
    ],
    checks: [
      {
        prompt: '“刷信用卡支付”：「カード（　）払います。」括号里填哪个助词？',
        options: ['で', 'に', 'へ', 'の'],
        ans: 'で',
        explain: '表示交通工具或支付手段，一律用助词「で」！',
      },
      {
        prompt: '「会社へ行きます」中，助词「へ」读作什么？',
        options: ['e（え）', 'he（へ）', 'wa（わ）', 'o（を）'],
        ans: 'e（え）',
        explain: '和「は→wa」一样，方向助词「へ」读作 e！',
      },
      {
        prompt: '“每天 7 点起床”：「毎日 ７時（　）起きます。」',
        options: ['に', 'で', 'を', 'と'],
        ans: 'に',
        explain: '具体时间点（几点、星期几、几月几号）后面固定接「に」。',
      },
    ],
    nextTip: '三大助词一通，刚才看便利店和电车场景里的「スイカで払います」「新宿へ行きます」瞬间全看懂了吧！',
  },

  /* ===================== 第 6 课 ===================== */
  {
    num: 6,
    id: 'lesson-06',
    emoji: '🏠',
    title: '存在与拥有：あります / います',
    subtitle: '分清“有物品/有时间”和“有人/有小动物”',
    formula: '物・事 ＋ が ＋ あります(有) / ありません(没有) ｜ 人・动物 ＋ が ＋ います(有)',
    grammarExplain:
      '日语的“有”分两种：没有生命的物体、地方、时间、安排全用「あります」（如：环保袋があります、用事があります）；有生命的人和动物用「います」（如：子供が二人います）。主语前常搭配助词「が」！',
    miniExamples: [
      { jpRuby: 'マイバッグがあります。', zh: '我有环保袋。' },
      { jpRuby: '{子供|こども}が{二人|ふたり}います。', zh: '我有两个孩子。' },
    ],
    words: [
      { jp: 'あります', kana: 'あります', zh: '有（物品/事情/地方）', hint: '否定：ありません' },
      { jp: 'います', kana: 'います', zh: '有 / 在（人/动物）', hint: '否定：いません' },
      { jp: '子供', kana: 'こども', zh: '孩子', hint: '有生命 → 用 います' },
      { jp: '袋', kana: 'ふくろ', zh: '袋子', hint: '无生命 → 用 あります' },
      { jp: '公園', kana: 'こうえん', zh: '公园', hint: '家の近くに公園があります' },
      { jp: '用事', kana: 'ようじ', zh: '事情 / 杂事', hint: '抽象事情 → 用 あります' },
    ],
    dialogue: [
      {
        speaker: '邻居',
        jpPlain: 'お子さんはいますか。',
        jpRuby: 'お{子|こ}さんはいますか。',
        zh: '您有孩子吗？',
        chunks: [
          { jp: 'お子さん', kana: 'おこさん', zh: '您的孩子(礼貌)', role: 'topic' },
          { jp: 'は', kana: 'wa', zh: '关于', role: 'particle' },
          { jp: 'います', zh: '有(人)', role: 'verb' },
          { jp: 'か', zh: '吗', role: 'particle' },
        ],
      },
      {
        speaker: '我',
        jpPlain: 'はい、子供が二人います。',
        jpRuby: 'はい、{子供|こども}が{二人|ふたり}います。',
        zh: '是的，我有两个孩子。',
        chunks: [
          { jp: 'はい', zh: '是的', role: 'polite' },
          { jp: '子供', kana: 'こども', zh: '孩子', role: 'noun' },
          { jp: 'が', zh: '主语标记', role: 'particle' },
          { jp: '二人', kana: 'ふたり', zh: '两个(人)', role: 'noun' },
          { jp: 'います', zh: '有(人)', role: 'verb' },
        ],
      },
      {
        speaker: '邻居',
        jpPlain: '駅の近くに大きい公園がありますよ。',
        jpRuby: '{駅|えき}の{近|ちか}くに{大|おお}きい{公園|こうえん}がありますよ。',
        zh: '车站附近有个大公园哦。',
        chunks: [
          { jp: '駅の近く', kana: 'えきのちかく', zh: '车站附近', role: 'noun' },
          { jp: 'に', zh: '在(存在地点)', role: 'particle' },
          { jp: '大きい', kana: 'おおきい', zh: '大的', role: 'adj' },
          { jp: '公園', kana: 'こうえん', zh: '公园', role: 'noun' },
          { jp: 'が', zh: '主语标记', role: 'particle' },
          { jp: 'ありますよ', zh: '有哦(物)', role: 'verb' },
        ],
      },
    ],
    checks: [
      {
        prompt: '“我有两个孩子”应该用 あります 还是 います？「子供が二人（　）。」',
        options: ['います', 'あります', 'です', 'します'],
        ans: 'います',
        explain: '孩子是有生命的人，固定用「います」！',
      },
      {
        prompt: '“我没有过敏”：「アレルギーは（　）。」',
        options: ['ありません', 'いません', 'じゃない', 'しません'],
        ans: 'ありません',
        explain: '过敏/发烧/安排等非生命事物用「あります / ありません」。',
      },
      {
        prompt: '表示“在某个地点存在某物”时，地点后面用哪个助词？「駅の近く（　）公園があります。」',
        options: ['に', 'で', 'を', 'へ'],
        ans: 'に',
        explain: '静态存在地点用「に」（动态动作地点才用「で」）。',
      },
    ],
    nextTip: '存在句拿下！第 7 课学两种形容词，从此会夸“好吃、便宜、方便、很温柔”！',
  },

  /* ===================== 第 7 课 ===================== */
  {
    num: 7,
    id: 'lesson-07',
    emoji: '🍜',
    title: '形容事物：い形容词 & な形容词',
    subtitle: '夸好吃、说没关系、说方便——只要记住一个小差别',
    formula: 'い形容词直接接名词（おいしい店） ｜ な形容词加「な」接名词（便利な駅）',
    grammarExplain:
      '日语形容词就分两派：① 以「い」结尾的「い形容词」（おいしい好吃、安い便宜、忙しい忙），否定把 い 变 くないです；②「な形容词」（便利方便、静か安静、大丈夫没关系），修饰名词时要加「な」，否定用「じゃありません」。',
    miniExamples: [
      { jpRuby: 'このラーメンはおいしいです。', zh: '这碗拉面很好吃。' },
      { jpRuby: 'ここは{便利|べんり}な{駅|えき}です。', zh: '这里是个方便的车站。' },
    ],
    words: [
      { jp: 'おいしい', kana: 'おいしい', zh: '好吃的', hint: 'い形容词' },
      { jp: '安い', kana: 'やすい', zh: '便宜的', hint: '反义：高い(贵)' },
      { jp: '速い', kana: 'はやい', zh: '快的', hint: '形容新干线速度' },
      { jp: '便利', kana: 'べんり', zh: '方便的', hint: 'な形容词 → 便利な' },
      { jp: '大丈夫', kana: 'だいじょうぶ', zh: '没关系 / 不用了', hint: 'な形容词，超高频！' },
      { jp: '辛い', kana: 'からい', zh: '辣的', hint: '否定：辛くない(不辣)' },
    ],
    dialogue: [
      {
        speaker: '我',
        jpPlain: 'このラーメンは辛くないですか。',
        jpRuby: 'このラーメンは{辛|から}くないですか。',
        zh: '这碗拉面不辣吧？',
        chunks: [
          { jp: 'このラーメン', zh: '这碗拉面', role: 'topic' },
          { jp: 'は', kana: 'wa', zh: '关于', role: 'particle' },
          { jp: '辛くない', kana: 'からくない', zh: '不辣(い→くない)', role: 'adj' },
          { jp: 'ですか', zh: '吗', role: 'polite' },
        ],
      },
      {
        speaker: '店员',
        jpPlain: 'はい、大丈夫です。子供でもおいしいですよ。',
        jpRuby: 'はい、{大丈夫|だいじょうぶ}です。{子供|こども}でもおいしいですよ。',
        zh: '是的，没关系（不辣）。小孩子吃也很好吃哦。',
        chunks: [
          { jp: 'はい', zh: '是的', role: 'polite' },
          { jp: '大丈夫です', kana: 'だいじょうぶです', zh: '没关系', role: 'adj' },
          { jp: '子供でも', kana: 'こどもでも', zh: '连孩子也', role: 'noun' },
          { jp: 'おいしいですよ', zh: '很好吃哦', role: 'adj' },
        ],
      },
      {
        speaker: '我',
        jpPlain: '安くて便利なお店ですね。',
        jpRuby: '{安|やす}くて{便利|べんり}なお{店|みせ}ですね。',
        zh: '真是一家既便宜又方便的店啊。',
        chunks: [
          { jp: '安くて', kana: 'やすくて', zh: '便宜而且…', role: 'adj' },
          { jp: '便利な', kana: 'べんりな', zh: '方便的', role: 'adj' },
          { jp: 'お店', kana: 'おみせ', zh: '店', role: 'noun' },
          { jp: 'ですね', zh: '是啊(感叹)', role: 'polite' },
        ],
      },
    ],
    checks: [
      {
        prompt: '「辛い（辣）」的否定“不辣”怎么说？',
        options: ['辛くないです', '辛いじゃないです', '辛ません', '辛ありません'],
        ans: '辛くないです',
        explain: 'い形容词否定固定把词尾「い」改成「くないです」！',
      },
      {
        prompt: '“方便的车站”应该怎么接？「便利（　）駅」',
        options: ['な', 'の', 'い', 'を'],
        ans: 'な',
        explain: '「便利」是 な形容词，修饰名词必须加「な」→「便利な駅」。',
      },
      {
        prompt: '听音频，客人问的是什么？',
        audioJa: 'このラーメンは辛くないですか。',
        options: ['这碗拉面不辣吧？', '这碗拉面便宜吗？', '这碗拉面多少钱？', '请给我两碗拉面。'],
        ans: '这碗拉面不辣吧？',
        explain: '辛くない（不辣）+ ですか（吗）。',
      },
    ],
    nextTip: '形容词过关！第 8 课学“我想做某事（たい）”和“请帮我做（てください）”，表达需求完全自由！',
  },

  /* ===================== 第 8 课 ===================== */
  {
    num: 8,
    id: 'lesson-08',
    emoji: '🙏',
    title: '表达愿望与礼貌请求：〜たいです / 〜てください',
    subtitle: '“我想去东京站”“请说慢一点”“请帮我加热”全靠它',
    formula: '我想做：ます形去ます ＋ たいです ｜ 请做：动词て形 ＋ ください',
    grammarExplain:
      '这两招是开口率最高的句型：① 把动词「ます」去掉换成「たいです」就是“我想……”（行きます → 行きたいです）；② 动词「て形 + ください」就是礼貌请求对方“请帮我……”（話してください 请说、書いてください 请写）。',
    miniExamples: [
      { jpRuby: '{東京駅|とうきょうえき}へ{行|い}きたいです。', zh: '我想去东京站。' },
      { jpRuby: 'ゆっくり{話|はな}してください。', zh: '请说慢一点。' },
    ],
    words: [
      { jp: '話します', kana: 'はなします', zh: '说 / 讲话', hint: 'て形：話して' },
      { jp: '見せます', kana: 'みせます', zh: '给……看 / 出示', hint: 'て形：見せて' },
      { jp: '書きます', kana: 'かきます', zh: '写 / 填写', hint: 'て形：書いて' },
      { jp: '置きます', kana: 'おきます', zh: '放置', hint: 'て形：置いて' },
      { jp: 'ゆっくり', kana: 'ゆっくり', zh: '慢慢地', hint: '副词直接放动词前' },
      { jp: '名前', kana: 'なまえ', zh: '姓名', hint: 'お名前 更礼貌' },
    ],
    dialogue: [
      {
        speaker: '我',
        jpPlain: 'すみません、ゆっくり話してください。',
        jpRuby: 'すみません、ゆっくり{話|はな}してください。',
        zh: '不好意思，请您说慢一点。',
        chunks: [
          { jp: 'すみません', zh: '不好意思', role: 'polite' },
          { jp: 'ゆっくり', zh: '慢慢地', role: 'adj' },
          { jp: '話して', kana: 'はなして', zh: '说(て形)', role: 'verb' },
          { jp: 'ください', zh: '请', role: 'polite' },
        ],
      },
      {
        speaker: '职员',
        jpPlain: 'はい。ここに名前を書いてください。',
        jpRuby: 'はい。ここに{名前|なまえ}を{書|か}いてください。',
        zh: '好的。请在这里写上您的姓名。',
        chunks: [
          { jp: 'はい', zh: '好的', role: 'polite' },
          { jp: 'ここ', zh: '这里', role: 'noun' },
          { jp: 'に', zh: '在(落笔处)', role: 'particle' },
          { jp: '名前', kana: 'なまえ', zh: '姓名', role: 'noun' },
          { jp: 'を', kana: 'o', zh: '把', role: 'particle' },
          { jp: '書いてください', kana: 'かいてください', zh: '请写', role: 'verb' },
        ],
      },
      {
        speaker: '我',
        jpPlain: '日本語が上手になりたいです。',
        jpRuby: '{日本語|にほんご}が{上手|じょうず}になりたいです。',
        zh: '我想把日语学好（变得擅长日语）。',
        chunks: [
          { jp: '日本語', kana: 'にほんご', zh: '日语', role: 'noun' },
          { jp: 'が', zh: '主语标记', role: 'particle' },
          { jp: '上手に', kana: 'じょうずに', zh: '擅长地', role: 'adj' },
          { jp: 'なりたいです', zh: '想变得…', role: 'verb' },
        ],
      },
    ],
    checks: [
      {
        prompt: '把「食べます（吃）」变成“我想吃”，正确的是？',
        options: ['食べたいです', '食べますたいです', '食べてたいです', '食べないです'],
        ans: '食べたいです',
        explain: '把「ます」去掉，直接接「たいです」→「食べたいです」。',
      },
      {
        prompt: '想对快递员说“请放在门口”，动词「置きます（て形：置いて）」应该怎么接？',
        options: ['置いてください', '置きください', '置きますください', '置きたいです'],
        ans: '置いてください',
        explain: '请求别人做某事固定用「动词て形 + ください」。',
      },
      {
        prompt: '听音频，职员让你做什么？',
        audioJa: 'ここに名前を書いてください。',
        options: ['请在这里写上姓名。', '请在这里等一下。', '请给我看在留卡。', '请说慢一点。'],
        ans: '请在这里写上姓名。',
        explain: 'ここに（在这里）+ 名前を書いてください（请写姓名）。',
      },
    ],
    nextTip: '你刚接触了「て形」！第 9 课把「て形」的两个神用法（串联动作 & 征求许可）一网打尽。',
  },

  /* ===================== 第 9 课 ===================== */
  {
    num: 9,
    id: 'lesson-09',
    emoji: '🔗',
    title: '动词「て形」魔法：连动作 & 问许可',
    subtitle: '学会て形，句子长度翻倍，还能礼貌问“我可以……吗”',
    formula: '先后做两件事：动词1て形 ＋ 动词2 ｜ 征求许可：动词て形 ＋ もいいですか',
    grammarExplain:
      '「て形」是日语语法的万能胶水！① 串联先后动作：朝起きて、ご飯を食べます（早上起床，然后吃饭）；② 礼貌请求许可：「〜てもいいですか（我可以……吗？）」，拍照、坐下、试穿、提问都能用！',
    miniExamples: [
      { jpRuby: 'ここで{写真|しゃしん}を{撮|と}ってもいいですか。', zh: '我可以在这里拍照吗？' },
      { jpRuby: '{手|て}を{洗|あら}って、ごはんを{食|た}べます。', zh: '洗完手，然后吃饭。' },
    ],
    words: [
      { jp: '撮ります', kana: 'とります', zh: '拍照', hint: 'て形：撮って' },
      { jp: '座ります', kana: 'すわります', zh: '坐下', hint: 'て形：座って' },
      { jp: '使います', kana: 'つかいます', zh: '使用', hint: 'て形：使って' },
      { jp: '洗います', kana: 'あらいます', zh: '洗', hint: 'て形：洗って' },
      { jp: '写真', kana: 'しゃしん', zh: '照片', hint: '写真を撮る' },
      { jp: 'どうぞ', kana: 'どうぞ', zh: '请（允许对方）', hint: '回应许可最常用' },
    ],
    dialogue: [
      {
        speaker: '我',
        jpPlain: 'すみません、ここに座ってもいいですか。',
        jpRuby: 'すみません、ここに{座|すわ}ってもいいですか。',
        zh: '不好意思，我可以坐在这里吗？',
        chunks: [
          { jp: 'すみません', zh: '不好意思', role: 'polite' },
          { jp: 'ここに', zh: '在这里', role: 'noun' },
          { jp: '座って', kana: 'すわって', zh: '坐(て形)', role: 'verb' },
          { jp: 'もいいですか', zh: '也可以吗？', role: 'polite' },
        ],
      },
      {
        speaker: '对方',
        jpPlain: 'はい、どうぞ。写真も撮っていいですよ。',
        jpRuby: 'はい、どうぞ。{写真|しゃしん}も{撮|と}っていいですよ。',
        zh: '好的，请坐。照片也可以拍哦。',
        chunks: [
          { jp: 'はい、どうぞ', zh: '好的，请', role: 'polite' },
          { jp: '写真も', kana: 'しゃしんも', zh: '照片也', role: 'noun' },
          { jp: '撮って', kana: 'とって', zh: '拍(て形)', role: 'verb' },
          { jp: 'いいですよ', zh: '可以哦', role: 'polite' },
        ],
      },
      {
        speaker: '我',
        jpPlain: '帰って、手を洗って、すぐ休みます。',
        jpRuby: '{帰|かえ}って、{手|て}を{洗|あら}って、すぐ{休|やす}みます。',
        zh: '回家，洗完手，马上休息。',
        chunks: [
          { jp: '帰って', kana: 'かえって', zh: '回家(て形)', role: 'verb' },
          { jp: '手を洗って', kana: 'てをあらって', zh: '洗手(て形)', role: 'verb' },
          { jp: 'すぐ', zh: '马上', role: 'adj' },
          { jp: '休みます', kana: 'やすみます', zh: '休息', role: 'verb' },
        ],
      },
    ],
    checks: [
      {
        prompt: '问店员“我可以用信用卡吗？”：「カードを使っ（　）いいですか。」',
        options: ['ても', 'ては', 'たい', 'から'],
        ans: 'ても',
        explain: '征求许可固定是「て形 + もいいですか」。',
      },
      {
        prompt: '“早上起床然后吃早饭”连接两个先后动作，用哪种动词形式？',
        options: ['て形（起きて）', 'ます形（起きます）', 'ない形（起きない）', 'た形（起きた）'],
        ans: 'て形（起きて）',
        explain: '动作先后串联一律用「动词て形」！',
      },
      {
        prompt: '别人问「ここに座ってもいいですか」，同意时最自然的回答是？',
        options: ['はい、どうぞ。', 'いいえ、ありがとう。', 'はじめまして。', 'おやすみなさい。'],
        ans: 'はい、どうぞ。',
        explain: '「はい、どうぞ（好的，请便）」是回应许可请求最地道的一句！',
      },
    ],
    nextTip: '「て形」最难的关已经破了！第 10 课用て形学“正在做 / 状态（〜ています）”和口语缩略。',
  },

  /* ===================== 第 10 课 ===================== */
  {
    num: 10,
    id: 'lesson-10',
    emoji: '🏙️',
    title: '正在与持续状态：〜ています（口语：〜てる）',
    subtitle: '住在东京、正在学日语、电车正晚点——同时听懂口语省音！',
    formula: '动词て形 ＋ います（口语省掉 い → 〜てる）',
    grammarExplain:
      '「〜ています」有两个超高频意思：① 正在进行（今、勉強しています 我正在学习）；② 持续状态（東京に住んでいます 我住在东京 / 電車が遅れています 电车正晚点）。注意日本人口语里 90% 会把「い」吞掉说成「住んでる / 遅れてる」！',
    miniExamples: [
      { jpRuby: '{今|いま}、{東京|とうきょう}に{住|す}んでいます。', zh: '我现在住在东京。' },
      { jpRuby: '{電車|でんしゃ}が{遅|おく}れています。', zh: '电车正在晚点。' },
    ],
    words: [
      { jp: '住みます', kana: 'すみます', zh: '居住', hint: '住んでいます = 住在…' },
      { jp: '働きます', kana: 'はたらきます', zh: '工作', hint: '働いています = 在…上班' },
      { jp: '遅れます', kana: 'おくれます', zh: '晚点 / 迟到', hint: '遅れています = 正晚点' },
      { jp: '降ります', kana: 'ふります', zh: '下（雨/雪）', hint: '雨が降っています 正在下雨' },
      { jp: '勉強します', kana: 'べんきょうします', zh: '学习', hint: '勉強しています 正在学' },
      { jp: '今', kana: 'いま', zh: '现在', hint: '常和 〜ています 连用' },
    ],
    dialogue: [
      {
        speaker: '朋友',
        jpPlain: '今、どこに住んでいますか。',
        jpRuby: '{今|いま}、どこに{住|す}んでいますか。',
        zh: '你现在住在哪里呀？',
        chunks: [
          { jp: '今', kana: 'いま', zh: '现在', role: 'noun' },
          { jp: 'どこに', zh: '在哪里', role: 'noun' },
          { jp: '住んで', kana: 'すんで', zh: '住(て形)', role: 'verb' },
          { jp: 'いますか', zh: '处于…状态吗', role: 'polite' },
        ],
      },
      {
        speaker: '我',
        jpPlain: '東京に住んでいます。今、日本語を勉強しています。',
        jpRuby: '{東京|とうきょう}に{住|す}んでいます。{今|いま}、{日本語|にほんご}を{勉強|べんきょう}しています。',
        zh: '我住在东京。现在正在学日语。',
        chunks: [
          { jp: '東京に', kana: 'とうきょうに', zh: '在东京', role: 'noun' },
          { jp: '住んでいます', kana: 'すんでいます', zh: '住着', role: 'verb' },
          { jp: '今', kana: 'いま', zh: '现在', role: 'noun' },
          { jp: '日本語を', kana: 'にほんごを', zh: '把日语', role: 'noun' },
          { jp: '勉強しています', kana: 'べんきょうしています', zh: '正在学习', role: 'verb' },
        ],
      },
      {
        speaker: '我',
        jpPlain: 'あ、雨が降っていますね。電車も遅れています。',
        jpRuby: 'あ、{雨|あめ}が{降|ふ}っていますね。{電車|でんしゃ}も{遅|おく}れています。',
        zh: '啊，正在下雨呢。电车也在晚点。',
        chunks: [
          { jp: '雨が', kana: 'あめが', zh: '雨(主语)', role: 'noun' },
          { jp: '降っていますね', kana: 'ふっていますね', zh: '正在下呢', role: 'verb' },
          { jp: '電車も', kana: 'でんしゃも', zh: '电车也', role: 'noun' },
          { jp: '遅れています', kana: 'おくれてます', zh: '正晚点', role: 'verb' },
        ],
      },
    ],
    checks: [
      {
        prompt: '日本人聊天说「東京に住んでるよ」，对应的标准礼貌体是？',
        options: ['東京に住んでいます', '東京に住みました', '東京に住みたいです', '東京に住んでください'],
        ans: '東京に住んでいます',
        explain: '口语里「〜ている」常省掉「い」变成「〜てる」，听懂这点听力立刻上一档！',
      },
      {
        prompt: '想表达“现在正在下雨”，正确的是？',
        options: ['今、雨が降っています。', '今、雨が降りました。', '今、雨が降りたいです。', '今、雨が降ってください。'],
        ans: '今、雨が降っています。',
        explain: '「今」+ 正在进行的自然现象，用「〜ています」。',
      },
      {
        prompt: '听音频，说话人现在在做什么？',
        audioJa: '今、日本語を勉強しています。',
        options: ['现在正在学日语。', '昨天学了日语。', '不想学日语。', '在公司工作。'],
        ans: '现在正在学日语。',
        explain: '今（现在）+ 日本語を勉強しています（正在学日语）。',
      },
    ],
    nextTip: '你已经跨过 N5 最核心门槛！最后两课（第 11、12 课）专门衔接日本生活沟通与 N4 进阶。',
  },

  /* ===================== 第 11 课 ===================== */
  {
    num: 11,
    id: 'lesson-11',
    emoji: '☂️',
    title: '礼貌说明原因与提建议：〜ので / 〜ほうがいい',
    subtitle: '生病请假、说明来意、给家人提贴心建议',
    formula: '客观原因 ＋ ので(因为) ｜ 肯定建议：た形 ＋ ほうがいい ／ 否定建议：ない形 ＋ ほうがいい',
    grammarExplain:
      '在职场或对陌生人解释原因时，用「ので」比「から」更客气柔和（注意：名词/な形容词后接「なので」，如「勉強中なので」）。给别人提建议用「〜ほうがいい（还是……比较好）」。',
    miniExamples: [
      { jpRuby: '{熱|ねつ}があるので、{今日|きょう}は{休|やす}みます。', zh: '因为发烧了，今天请假。' },
      { jpRuby: '{傘|かさ}を{持|も}って{行|い}ったほうがいいですよ。', zh: '还是带上伞比较好哦。' },
    ],
    words: [
      { jp: 'ので', kana: 'ので', zh: '因为（礼貌客观）', hint: '名词后变 なので' },
      { jp: '休みます', kana: 'やすみます', zh: '休息 / 请假', hint: '会社を休みます' },
      { jp: '傘', kana: 'かさ', zh: '雨伞', hint: '持って行く 带走' },
      { jp: '無理', kana: 'むり', zh: '勉强 / 硬撑', hint: '無理しないほうがいい' },
      { jp: '病院', kana: 'びょういん', zh: '医院', hint: '病院へ行ったほうがいい' },
      { jp: '早めに', kana: 'はやめに', zh: '早一点 / 提前', hint: '早めに休みます' },
    ],
    dialogue: [
      {
        speaker: '我',
        jpPlain: '熱があるので、今日は会社を休みます。',
        jpRuby: '{熱|ねつ}があるので、{今日|きょう}は{会社|かいしゃ}を{休|やす}みます。',
        zh: '因为发烧了，今天向公司请假。',
        chunks: [
          { jp: '熱がある', kana: 'ねつがある', zh: '发烧', role: 'verb' },
          { jp: 'ので', zh: '因为(礼貌)', role: 'particle' },
          { jp: '今日は', kana: 'きょうは', zh: '今天', role: 'topic' },
          { jp: '会社を', kana: 'かいしゃを', zh: '把公司(请假)', role: 'noun' },
          { jp: '休みます', kana: 'やすみます', zh: '请假休息', role: 'verb' },
        ],
      },
      {
        speaker: '上司',
        jpPlain: 'そうですか。無理をしないほうがいいですよ。',
        jpRuby: 'そうですか。{無理|むり}をしないほうがいいですよ。',
        zh: '这样啊，还是不要硬撑比较好哦。',
        chunks: [
          { jp: 'そうですか', zh: '这样啊', role: 'polite' },
          { jp: '無理をしない', kana: 'むりをしない', zh: '不勉强(ない形)', role: 'verb' },
          { jp: 'ほうがいいですよ', zh: '比较好哦', role: 'polite' },
        ],
      },
      {
        speaker: '上司',
        jpPlain: '早めに病院へ行ったほうがいいですよ。',
        jpRuby: '{早|はや}めに{病院|びょういん}へ{行|い}ったほうがいいですよ。',
        zh: '还是早点去医院比较好哦。',
        chunks: [
          { jp: '早めに', kana: 'はやめに', zh: '早一点', role: 'adj' },
          { jp: '病院へ', kana: 'びょういんへ', zh: '去医院', role: 'noun' },
          { jp: '行った', kana: 'いった', zh: '去(た形)', role: 'verb' },
          { jp: 'ほうがいいですよ', zh: '比较好哦', role: 'polite' },
        ],
      },
    ],
    checks: [
      {
        prompt: '“因为还在学习中，请说慢一点”：「勉強中（　）、ゆっくりお願いします。」',
        options: ['なので', 'ので', 'を', 'に'],
        ans: 'なので',
        explain: '「勉強中」是名词，接「ので」时中间必须加「な」→「勉強中なので」！',
      },
      {
        prompt: '建议朋友“早点睡比较好”：「早く（　）ほうがいいよ。」',
        options: ['寝た', '寝て', '寝ます', '寝る'],
        ans: '寝た',
        explain: '肯定建议「ほうがいい」前面习惯接动词「た形」（寝たほうがいい）。',
      },
      {
        prompt: '「無理をしないほうがいいですよ」是什么意思？',
        options: ['还是不要勉强自己比较好哦。', '必须去医院哦。', '请帮我带把伞哦。', '明天不要请假哦。'],
        ans: '还是不要勉强自己比较好哦。',
        explain: '無理をしない（不硬撑）+ ほうがいい（比较好）。',
      },
    ],
    nextTip: '只差最后一课！第 12 课打通「必须」和「试试看」，就能丝滑进入全部实战场景与 N2 阶梯啦！',
  },

  /* ===================== 第 12 课 ===================== */
  {
    num: 12,
    id: 'lesson-12',
    emoji: '🚀',
    title: '起飞衔接课：〜なければならない & 〜てみる',
    subtitle: '表达“必须做（口语なきゃ）”和“试着做做看”，正式接入场景实战！',
    formula: '必须：ない形去い ＋ ければなりません（口语：なきゃ） ｜ 试试：て形 ＋ みます',
    grammarExplain:
      '这两招是 N4→N3→N2 的核心跳板：①「〜なければならない」表示“必须做”（口语缩成超短的「行かなきゃ / やらなきゃ」）；②「〜てみる」表示“试着做做看”（食べてみる 尝尝看、話してみる 试着说说看）。学完这课，你就正式从五十音毕业，可以开始刷「🏙️ 场景句矿」和「📚 核心词汇」了！',
    miniExamples: [
      { jpRuby: '{明日|あした}は{早|はや}く{起|お}きなければなりません。', zh: '明天必须早起。' },
      { jpRuby: '{日本語|にほんご}で{注文|ちゅうもん}してみます！', zh: '我试着用日语点餐看看！' },
    ],
    words: [
      { jp: '起きます', kana: 'おきます', zh: '起床', hint: 'ない形：起きない' },
      { jp: '注文します', kana: 'ちゅうもんします', zh: '点餐 / 下单', hint: 'て形：注文して' },
      { jp: '練習します', kana: 'れんしゅうします', zh: '练习', hint: '毎日練習します' },
      { jp: '合格します', kana: 'ごうかくします', zh: '考试合格', hint: 'N2に合格します' },
      { jp: '来年', kana: 'らいねん', zh: '明年', hint: '来年N2に合格する！' },
      { jp: '少しずつ', kana: 'すこしずつ', zh: '一点一点地', hint: '每天进步一点点' },
    ],
    dialogue: [
      {
        speaker: '我',
        jpPlain: '来年N2に合格したいので、毎日練習しなければなりません。',
        jpRuby: '{来年|らいねん}N2に{合格|ごうかく}したいので、{毎日|まいにち}{練習|れんしゅう}しなければなりません。',
        zh: '因为想明年考过 N2，所以每天都必须练习。',
        chunks: [
          { jp: '来年', kana: 'らいねん', zh: '明年', role: 'noun' },
          { jp: 'N2に合格したい', kana: 'ごうかくしたい', zh: '想考过N2', role: 'verb' },
          { jp: 'ので', zh: '因为', role: 'particle' },
          { jp: '毎日', kana: 'まいにち', zh: '每天', role: 'noun' },
          { jp: '練習しなければなりません', kana: 'れんしゅうしなければなりません', zh: '必须练习', role: 'verb' },
        ],
      },
      {
        speaker: '朋友',
        jpPlain: 'すごいね！まずコンビニで日本語を使ってみるといいよ。',
        jpRuby: 'すごいね！まずコンビニで{日本語|にほんご}を{使|つか}ってみるといいよ。',
        zh: '真厉害！先试着在便利店用日语说说看很好哦。',
        chunks: [
          { jp: 'すごいね', zh: '真厉害呀', role: 'adj' },
          { jp: 'まず', zh: '首先', role: 'adj' },
          { jp: 'コンビニで', zh: '在便利店', role: 'noun' },
          { jp: '日本語を', kana: 'にほんごを', zh: '把日语', role: 'noun' },
          { jp: '使ってみる', kana: 'つかってみる', zh: '试着用用看', role: 'verb' },
          { jp: 'といいよ', zh: '挺好的哦', role: 'polite' },
        ],
      },
      {
        speaker: '我',
        jpPlain: 'はい、今日から少しずつやってみます！',
        jpRuby: 'はい、{今日|きょう}から{少|すこ}しずつやってみます！',
        zh: '好的，我从今天开始一点一点试着做！',
        chunks: [
          { jp: 'はい', zh: '好的', role: 'polite' },
          { jp: '今日から', kana: 'きょうから', zh: '从今天起', role: 'noun' },
          { jp: '少しずつ', kana: 'すこしずつ', zh: '一点点地', role: 'adj' },
          { jp: 'やってみます', zh: '试着做做看', role: 'verb' },
        ],
      },
    ],
    checks: [
      {
        prompt: '口语里常听到的「もう帰らなきゃ（必须回去了）」，对应的是哪个标准语法？',
        options: ['〜なければならない', '〜てもいい', '〜てみる', '〜たいです'],
        ans: '〜なければならない',
        explain: '「〜なければならない」在日本人日常口语里几乎全缩成「〜なきゃ」！',
      },
      {
        prompt: '“试着吃吃看这个拉面”应该怎么说？',
        options: ['食べてみます', '食べますみる', '食べないみます', '食べたみます'],
        ans: '食べてみます',
        explain: '「动词て形 + みます」表示“试着做做看”。',
      },
      {
        prompt: '恭喜走到第 12 课！下面哪句是“从今天开始一点点试着做”？',
        options: ['今日から少しずつやってみます！', '昨日からずっと寝ました。', '来年は勉強しません。', 'これはお水ですか。'],
        ans: '今日から少しずつやってみます！',
        explain: '今日から（从今天起）+ 少しずつ（一点点地）+ やってみます（试着做）！',
      },
    ],
    nextTip: '🎉 恭喜打通 Stage 1（N5-N4 零基础 12 课）！点击下方继续进入 Stage 2（第 13 课：动词普通形），正式向 N3 与 N2 进发！',
  },
];

const ALL_LESSON_ENRICH: Record<string, LessonEnrichPack> = {
  ...N5N4_LESSON_ENRICH,
  ...N3_LESSON_ENRICH,
  ...N2_LESSON_ENRICH,
  ...N1_LESSON_ENRICH,
};

function mergeLessonEnrich(lesson: JpLesson, defaultStage?: CourseStage): JpLesson {
  const stage = lesson.stage || defaultStage || 'N5N4';
  const enrich = ALL_LESSON_ENRICH[lesson.id];
  if (!enrich) return { ...lesson, stage };
  return {
    ...lesson,
    stage,
    usageNotes: enrich.usageNotes,
    commonMistakes: enrich.commonMistakes,
    miniExamples: [...lesson.miniExamples, ...enrich.extraExamples],
    jlptBridgeChecks: enrich.jlptBridgeChecks,
    checks: [...lesson.checks, ...enrich.jlptBridgeChecks],
  };
}

export const JP_ALL_LESSONS: JpLesson[] = [
  ...JP_LESSONS.map((l) => mergeLessonEnrich(l, 'N5N4')),
  ...JP_LESSONS_N3.map((l) => mergeLessonEnrich(l, 'N3')),
  ...JP_LESSONS_N2.map((l) => mergeLessonEnrich(l, 'N2')),
  ...JP_LESSONS_N1.map((l) => mergeLessonEnrich(l, 'N1')),
];

export function getLessonStage(lesson: JpLesson): CourseStage {
  return lesson.stage || 'N5N4';
}
