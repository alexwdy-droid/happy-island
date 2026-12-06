export type JlptStageId = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type PillarCategory = 'grammar' | 'vocabulary' | 'comprehension' | 'tokyo_quest';

export type SkillStatus = 'todo' | 'learning' | 'mastered';

export type RoadmapJumpTab = 'course' | 'scenes' | 'vocab' | 'speak' | 'exam' | 'srs';

export interface SkillNode {
  id: string;
  pillar: PillarCategory;
  title: string;
  coreConcept: string;
  examples: string[];
  status: SkillStatus;
  tags?: string[];
  jumpTab?: RoadmapJumpTab;
  jumpLabel?: string;
}

export interface JlptStage {
  id: JlptStageId;
  stageNum: number;
  levelName: string;
  shortTitle: string;
  positioning: string;
  targetDate?: string;
  isGoal?: boolean;
  isCurrentFocus?: boolean;
  skills: SkillNode[];
}

export interface PillarMeta {
  id: PillarCategory;
  icon: string;
  label: string;
  subtitle: string;
}

export const PILLAR_META: PillarMeta[] = [
  {
    id: 'grammar',
    icon: '⚙️',
    label: '语法引擎',
    subtitle: '规则与连接件',
  },
  {
    id: 'vocabulary',
    icon: '📦',
    label: '词汇弹药库',
    subtitle: '生活具象到汉语抽象',
  },
  {
    id: 'comprehension',
    icon: '🔌',
    label: '输入解码器',
    subtitle: '听说信息抓取能力',
  },
  {
    id: 'tokyo_quest',
    icon: '🗼',
    label: '东京生活实战',
    subtitle: '现实世界验证节点',
  },
];

export const PILLAR_MAP: Record<PillarCategory, PillarMeta> = {
  grammar: PILLAR_META[0],
  vocabulary: PILLAR_META[1],
  comprehension: PILLAR_META[2],
  tokyo_quest: PILLAR_META[3],
};

export const N2_TARGET_DATE = '2027-12-05';

export const DEFAULT_ROADMAP_STAGES: JlptStage[] = [
  {
    id: 'N5',
    stageNum: 1,
    levelName: 'Stage 1 · N5 生存与造句引擎',
    shortTitle: '生存与造句',
    positioning: '搭起日语骨架：能准确说出“谁在何时何地做了什么”，完成东京日常生存闭环。',
    skills: [
      {
        id: 'n5-g-particles',
        pillar: 'grammar',
        title: '核心助词骨架（は/が/を/に/で/へ）',
        coreConcept: '助词是日语的“胶水”，决定每个名词在句子里演什么角色，比语序更重要。',
        examples: [
          '毎日7時に家でコーヒーを飲みます。',
          '週末に家族と公園へ行きます。',
        ],
        status: 'mastered',
        tags: ['は', 'が', 'を', 'に', 'で', '助词'],
        jumpTab: 'course',
        jumpLabel: '去主线课巩固',
      },
      {
        id: 'n5-g-verb-basic',
        pillar: 'grammar',
        title: '动词四大基础变形（ます / て / ない / 辞书形）',
        coreConcept: '所有高阶语法都建立在这 4 个变形之上，看到原型能 2 秒反应出 て形/ない形 才算过关。',
        examples: [
          'ここに名前を書いてください。',
          '今日は遅いから、電車に乗らないで帰ります。',
        ],
        status: 'mastered',
        tags: ['ます形', 'て形', 'ない形', '辞书形', '动词变形'],
        jumpTab: 'exam',
        jumpLabel: '去动词变形特训',
      },
      {
        id: 'n5-v-daily',
        pillar: 'vocabulary',
        title: '800 核心生活和语词 + 时间/数量量词',
        coreConcept: '吃穿住行、日期星期、个/本/枚/人等量词，是开口不卡壳的最小弹药包。',
        examples: [
          'りんごを三つと、牛乳を一本ください。',
          '来月の五日に友達と会います。',
        ],
        status: 'mastered',
        tags: ['量词', '日期', '基础词汇', '和语'],
        jumpTab: 'vocab',
        jumpLabel: '去 N5 词汇库',
      },
      {
        id: 'n5-v-katakana',
        pillar: 'vocabulary',
        title: '高频片假名外来语直觉识别',
        coreConcept: '把菜单、便利店、电脑里的片假名直接映射回英文/实物，不再逐字拼读。',
        examples: [
          'アイスコーヒーのレシートをお願いします。',
          'クレジットカードで払えますか。',
        ],
        status: 'mastered',
        tags: ['片假名', '外来语', '菜单'],
        jumpTab: 'vocab',
        jumpLabel: '去刷片假名',
      },
      {
        id: 'n5-c-slow',
        pillar: 'comprehension',
        title: '慢速清晰句子的逐字解码',
        coreConcept: '听清句尾是肯定/否定/过去，能抓出时间、地点、价格三个关键数字。',
        examples: [
          '全部で1,280円になります。',
          '次の電車は10時15分発です。',
        ],
        status: 'mastered',
        tags: ['听力', '数字', '价格'],
        jumpTab: 'exam',
        jumpLabel: '去听力特训',
      },
      {
        id: 'n5-t-conbini',
        pillar: 'tokyo_quest',
        title: '便利店 / 餐厅点单 & 电车看站名',
        coreConcept: '在 7-11/松屋独立完成加热、要袋子、刷 Suica 结账，坐山手线不坐反方向。',
        examples: [
          '温めてください。袋は大丈夫です。',
          '新宿方面のホームは3番線です。',
        ],
        status: 'mastered',
        tags: ['便利店', '点单', '电车', '实战'],
        jumpTab: 'scenes',
        jumpLabel: '去东京场景练',
      },
    ],
  },
  {
    id: 'N4',
    stageNum: 2,
    levelName: 'Stage 2 · N4 动作交互与视角',
    shortTitle: '动作交互与视角',
    positioning: '突破“只会说简单句”的瓶颈，掌握人与人之间的授受、被动、使役与条件表达。',
    isCurrentFocus: true,
    skills: [
      {
        id: 'n4-g-voices',
        pillar: 'grammar',
        title: '动词高阶态（可能 / 被动 / 使役 / 使役被动）',
        coreConcept: '日语极度看重“谁承受了动作”，搞定这四种变形才能听懂职场与生活里的委婉表达。',
        examples: [
          '雨に降られて、服がぬれてしまいました。',
          '子供に毎日ピアノを練習させています。',
        ],
        status: 'learning',
        tags: ['可能态', '被动态', '使役态', '使役被动', 'られる', 'させる'],
        jumpTab: 'exam',
        jumpLabel: '去动词变形练',
      },
      {
        id: 'n4-g-giving',
        pillar: 'grammar',
        title: '授受动词与恩惠视角（あげる / もらう / くれる）',
        coreConcept: '用“～てくれる / ～てもらう”表达“别人帮了我”，这是日本人说话最有温度的核心句型。',
        examples: [
          '同僚が資料をチェックしてくれました。',
          '駅まで車で送ってもらいました。',
        ],
        status: 'learning',
        tags: ['授受', 'あげる', 'もらう', 'くれる', 'てくれる'],
        jumpTab: 'course',
        jumpLabel: '去主线课看',
      },
      {
        id: 'n4-g-condition',
        pillar: 'grammar',
        title: '四大条件句区分（と / ば / たら / なら）',
        coreConcept: '日常口语首选「たら」，自然规律用「と」，承接对方话题提建议用「なら」。',
        examples: [
          '東京に着いたら、すぐ連絡してください。',
          '安いカメラを買うなら、新宿がいいですよ。',
        ],
        status: 'learning',
        tags: ['条件句', 'たら', 'ば', 'なら', 'と'],
        jumpTab: 'exam',
        jumpLabel: '去语法辨析',
      },
      {
        id: 'n4-v-1500',
        pillar: 'vocabulary',
        title: 'N4 核心 1,500 词 + 自动词/他动词配对',
        coreConcept: '分清“门自己开了（開く）”和“我把门打开（開ける）”，避免开口像翻译腔。',
        examples: [
          '電車のドアが開きます（自动词）。',
          '窓を開けてください（他动词）。',
        ],
        status: 'learning',
        tags: ['自他动词', '1500词', 'N4词汇'],
        jumpTab: 'vocab',
        jumpLabel: '去 N4 词汇库',
      },
      {
        id: 'n4-c-short-dialog',
        pillar: 'comprehension',
        title: '生活短对话抓“结论与理由”',
        coreConcept: '听到「～から」「～ので」「でも」立刻竖起耳朵，后面才是对方真正要表达的重点。',
        examples: [
          '頭が痛いので、今日は早く帰ってもいいですか。',
          '行きたいんですが、ちょっと用事があって…。',
        ],
        status: 'todo',
        tags: ['短对话', '理由', '委婉拒绝'],
        jumpTab: 'exam',
        jumpLabel: '去听力特训',
      },
      {
        id: 'n4-t-ward-hospital',
        pillar: 'tokyo_quest',
        title: '区役所办手续 & 医院描述症状',
        coreConcept: '能向区役所窗口说明住民票/迁入需求，或在诊所说清发烧、咳嗽、过敏史。',
        examples: [
          '住民票を一通発行してもらいたいんですが。',
          '昨日から喉が痛くて、少し熱があります。',
        ],
        status: 'todo',
        tags: ['区役所', '医院', '住民票', '看病', '实战'],
        jumpTab: 'scenes',
        jumpLabel: '去东京场景练',
      },
    ],
  },
  {
    id: 'N3',
    stageNum: 3,
    levelName: 'Stage 3 · N3 长句逻辑枢纽',
    shortTitle: '长句逻辑枢纽',
    positioning: '从“短句罗列”进化为“长难句逻辑嵌套”，打通真实日本社会与自然口语的桥梁。',
    skills: [
      {
        id: 'n3-g-modifier',
        pillar: 'grammar',
        title: '长定语修饰与主干提取',
        coreConcept: '日语定语全放在名词前面，先找最后面的主语和谓语，再回头看修饰成分就不晕了。',
        examples: [
          '昨日駅の前で買ったケーキはとてもおいしかったです。',
          '来週東京に来る予定の友達と食事をします。',
        ],
        status: 'todo',
        tags: ['定语修饰', '长难句', '主干'],
        jumpTab: 'course',
        jumpLabel: '去 N3 主线课',
      },
      {
        id: 'n3-g-inference',
        pillar: 'grammar',
        title: '推量、传闻与比喻（らしい / ようだ / そうだ / はず）',
        coreConcept: '精准表达“听说 / 看起来像 / 按理说应该”，不再所有猜测都只会说「たぶん」。',
        examples: [
          '天気予報によると、明日は雨が降るそうです。',
          'さっき連絡したから、もうすぐ着くはずです。',
        ],
        status: 'todo',
        tags: ['らしい', 'ようだ', 'そうだ', 'はず', '推量', '传闻'],
        jumpTab: 'exam',
        jumpLabel: '去语法辨析',
      },
      {
        id: 'n3-g-connectors',
        pillar: 'grammar',
        title: '转折、让步与原因书面表达（のに / にもかかわらず / おかげで / せいで）',
        coreConcept: '把零散句子拧成有逻辑张力的复句，表达感谢（おかげで）或抱怨（せいで）。',
        examples: [
          '先生のおかげで、試験に合格できました。',
          '雨のせいで、試合が中止になりました。',
        ],
        status: 'todo',
        tags: ['おかげで', 'せいで', 'のに', '复句'],
        jumpTab: 'course',
        jumpLabel: '去 N3 主线课',
      },
      {
        id: 'n3-v-3700',
        pillar: 'vocabulary',
        title: 'N3 核心 3,700 词 + 汉字音读规律起步',
        coreConcept: '开始利用母语中文红利：记住高频汉字的固定音读（如 生=セイ、動=ドウ），批量解锁双字词。',
        examples: [
          '生活（せいかつ）と行動（こうどう）の習慣を見直す。',
          '経験（けいけん）を積んで自信をつける。',
        ],
        status: 'todo',
        tags: ['音读', '汉字词', '3700词', 'N3词汇'],
        jumpTab: 'vocab',
        jumpLabel: '去 N3 词汇库',
      },
      {
        id: 'n3-c-contractions',
        pillar: 'comprehension',
        title: '意群抓取 + 口语缩略音（～てる / ～ちゃう / ～なきゃ）',
        coreConcept: '日本人平时不说「～てしまう」，全缩成「～ちゃう」；听懂缩略音，日剧和聊天瞬间清晰。',
        examples: [
          'あ、財布忘れちゃった！（忘れてしまった）',
          'そろそろ行かなきゃ。（行かなければならない）',
        ],
        status: 'todo',
        tags: ['口语缩略', 'ちゃう', 'てる', 'なきゃ', '听力'],
        jumpTab: 'speak',
        jumpLabel: '去回译练口语',
      },
      {
        id: 'n3-t-license-house',
        pillar: 'tokyo_quest',
        title: '驾照考场听懂考官指令 & 租房/银行沟通',
        coreConcept: '在府中/鲛洲驾照考场听懂“右转/靠边停/确认后方”，或与房产中介讨论礼金、押金、朝向。',
        examples: [
          '次の交差点を右に曲がって、電柱の先に止めてください。',
          '初期費用と管理費は合計いくらになりますか。',
        ],
        status: 'todo',
        tags: ['驾照', '府中', '租房', '银行', '实战'],
        jumpTab: 'scenes',
        jumpLabel: '去东京场景练',
      },
    ],
  },
  {
    id: 'N2',
    stageNum: 4,
    levelName: 'Stage 4 · N2 职场实战与抽象思维',
    shortTitle: 'N2 决战目标 ★',
    positioning: '2027 年 12 月决战节点：拿下 180 个核心功能词、商务敬语与评论文快读，实现职场无障碍沟通。',
    targetDate: N2_TARGET_DATE,
    isGoal: true,
    skills: [
      {
        id: 'n2-g-functional',
        pillar: 'grammar',
        title: '180 个 N2 高级功能词与固定句型',
        coreConcept: '按语义归类记忆（时间/限定/逆接/必然），如「～に際して」「～かねない」「～ざるを得ない」。',
        examples: [
          '契約を結ぶに際して、条件をよくご確認ください。',
          'このまま放置すると、大きな事故になりかねない。',
        ],
        status: 'todo',
        tags: ['に際して', 'かねない', 'ざるを得ない', 'N2语法', '功能词'],
        jumpTab: 'course',
        jumpLabel: '去 N2 主线课',
      },
      {
        id: 'n2-g-keigo',
        pillar: 'grammar',
        title: '完整商务敬语体系（尊敬语 / 谦让语 / 缓冲句）',
        coreConcept: '抬高对方用尊敬语，放低自己用谦让语，加上「恐れ入りますが」等缓冲词立刻显专业。',
        examples: [
          '恐れ入りますが、少々お待ちいただけますでしょうか。',
          '先ほどお送りした資料をご確認いただけますと幸いです。',
        ],
        status: 'todo',
        tags: ['敬语', '尊敬语', '谦让语', '商务邮件'],
        jumpTab: 'scenes',
        jumpLabel: '去商务场景练',
      },
      {
        id: 'n2-v-6000',
        pillar: 'vocabulary',
        title: '6,000 词中国人红利区：双字汉字音读词 + 中日微差词',
        coreConcept: '集中收割抽象书面词（検討/把握/妥協），并重点排雷中日同形异义词（勉強/手紙/大丈夫/愛人）。',
        examples: [
          '現状を正確に把握した上で、対策を検討しましょう。',
          '無理をせず、遠慮なく相談してください。',
        ],
        status: 'todo',
        tags: ['汉字红利', '同形异义', '6000词', 'N2词汇'],
        jumpTab: 'vocab',
        jumpLabel: '去 N2 词汇库',
      },
      {
        id: 'n2-c-essay',
        pillar: 'comprehension',
        title: '3 分钟抓评论文结论（～のだ / つまり / しかし）',
        coreConcept: 'N2 阅读不靠逐句翻译，紧盯「しかし」「つまり」「～のではないか」直接定位作者核心观点。',
        examples: [
          '効率も大切だが、本当に重要なのは信頼関係なのではないか。',
          'つまり、技術そのものではなく使い方が問われているのだ。',
        ],
        status: 'todo',
        tags: ['评论文', '阅读技巧', 'つまり', 'しかし', 'のだ'],
        jumpTab: 'exam',
        jumpLabel: '去真题模考',
      },
      {
        id: 'n2-c-realtime',
        pillar: 'comprehension',
        title: '常速新闻与职场即时应答',
        coreConcept: '跟上 NHK 常速播报与会议讨论节奏，听完能用「要するに〜ということですね」复述确认。',
        examples: [
          '要するに、来週の金曜までに初版を出せばよいということですね。',
          '一点確認させてください。予算の上限は決まっていますか。',
        ],
        status: 'todo',
        tags: ['即时应答', '会议', 'NHK', '听力'],
        jumpTab: 'exam',
        jumpLabel: '去听力特训',
      },
      {
        id: 'n2-t-workplace',
        pillar: 'tokyo_quest',
        title: '职场会议听懂 80% & 独立阅读合同与邮件',
        coreConcept: '能独立看懂日本公司邮件、租房/工作合同关键条款，并在会议中用日语清晰表达方案与风险。',
        examples: [
          '本件について、スケジュール面のリスクが二点あります。',
          'ご確認のほど、よろしくお願いいたします。',
        ],
        status: 'todo',
        tags: ['职场', '会议', '合同', '邮件', '实战'],
        jumpTab: 'scenes',
        jumpLabel: '去职场实战',
      },
    ],
  },
  {
    id: 'N1',
    stageNum: 5,
    levelName: 'Stage 5 · N1 深度表达与母语级拓展',
    shortTitle: 'N1 深度拓展',
    positioning: 'N2 通关后的进阶拓展：读懂社论、法律/技术白皮书与微妙语感，游刃有余地深度融入日本社会。',
    skills: [
      {
        id: 'n1-g-literary',
        pillar: 'grammar',
        title: '书面高阶文语与修辞句型（～を余儀なくされる / ～極まりない）',
        coreConcept: '高频出现在新闻社论、正式公告和深度评论中，能准确识别语气强弱与正式程度。',
        examples: [
          '台風の影響で、計画の変更を余儀なくされた。',
          'その対応は実に遺憾極まりない。',
        ],
        status: 'todo',
        tags: ['N1语法', '余儀なくされる', '極まりない', '书面语'],
        jumpTab: 'course',
        jumpLabel: '去 N1 主线课',
      },
      {
        id: 'n1-v-10000',
        pillar: 'vocabulary',
        title: '10,000 词 + 惯用句/四字熟语/拟声拟态词',
        coreConcept: '掌握「耳が痛い」「腑に落ちる」等惯用表达和细腻拟态词，让表达地道传神。',
        examples: [
          '彼の説明を聞いて、ようやく腑に落ちた。',
          '準備を万端にして、本番に臨む。',
        ],
        status: 'todo',
        tags: ['惯用句', '四字熟语', '拟态词', 'N1词汇'],
        jumpTab: 'vocab',
        jumpLabel: '去 N1 词汇库',
      },
      {
        id: 'n1-c-nuance',
        pillar: 'comprehension',
        title: '长篇社论批判性阅读与言外之意捕捉',
        coreConcept: '读懂日本人“话里有话”的委婉措辞，快速对比两篇不同立场的观点文章。',
        examples: [
          '一概に否定はできないものの、慎重な議論が求められる。',
          '前向きに検討します（需结合语境判断是否为委婉推脱）。',
        ],
        status: 'todo',
        tags: ['言外之意', '社论', '批判性阅读'],
        jumpTab: 'exam',
        jumpLabel: '去提分特训',
      },
      {
        id: 'n1-t-negotiation',
        pillar: 'tokyo_quest',
        title: '深度谈判、家长会/社区沟通与专业演讲',
        coreConcept: '能在东京学校家长会、商务谈判或技术分享会上自然幽默地展开深度交流。',
        examples: [
          '本日はお忙しい中、お時間をいただき誠にありがとうございます。',
          '双方にとってメリットのある着地点を探りたいと考えております。',
        ],
        status: 'todo',
        tags: ['谈判', '演讲', '家长会', '实战'],
        jumpTab: 'scenes',
        jumpLabel: '去高阶场景',
      },
    ],
  },
];

export interface RoadmapStorageState {
  statuses: Record<string, SkillStatus>;
  focusIds: string[];
  selectedStage: JlptStageId;
}

const ROADMAP_STORAGE_KEY = 'hi_jp_roadmap_v1';

export function buildDefaultStatusMap(): Record<string, SkillStatus> {
  const map: Record<string, SkillStatus> = {};
  for (const stage of DEFAULT_ROADMAP_STAGES) {
    for (const skill of stage.skills) {
      map[skill.id] = skill.status;
    }
  }
  return map;
}

export function loadRoadmapState(): RoadmapStorageState {
  const defaults: RoadmapStorageState = {
    statuses: buildDefaultStatusMap(),
    focusIds: ['n4-g-voices', 'n4-v-1500'],
    selectedStage: 'N4',
  };
  try {
    const raw = window.localStorage.getItem(ROADMAP_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<RoadmapStorageState>;
    const mergedStatuses: Record<string, SkillStatus> = { ...defaults.statuses };
    if (parsed.statuses && typeof parsed.statuses === 'object') {
      for (const [k, v] of Object.entries(parsed.statuses)) {
        if (v === 'todo' || v === 'learning' || v === 'mastered') {
          mergedStatuses[k] = v;
        }
      }
    }
    const validStages: JlptStageId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
    const selectedStage: JlptStageId =
      parsed.selectedStage && validStages.includes(parsed.selectedStage)
        ? parsed.selectedStage
        : defaults.selectedStage;
    const focusIds = Array.isArray(parsed.focusIds)
      ? parsed.focusIds.filter((id): id is string => typeof id === 'string').slice(0, 3)
      : defaults.focusIds;
    return {
      statuses: mergedStatuses,
      focusIds,
      selectedStage,
    };
  } catch {
    return defaults;
  }
}

export function saveRoadmapState(state: RoadmapStorageState): void {
  try {
    window.localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function nextSkillStatus(cur: SkillStatus): SkillStatus {
  if (cur === 'todo') return 'learning';
  if (cur === 'learning') return 'mastered';
  return 'todo';
}

export function getStageStats(
  stage: JlptStage,
  statuses: Record<string, SkillStatus>,
): { total: number; mastered: number; learning: number; percent: number } {
  const total = stage.skills.length;
  let mastered = 0;
  let learning = 0;
  for (const s of stage.skills) {
    const st = statuses[s.id] ?? s.status;
    if (st === 'mastered') mastered += 1;
    else if (st === 'learning') learning += 1;
  }
  const percent = total > 0 ? Math.round(((mastered + learning * 0.4) / total) * 100) : 0;
  return { total, mastered, learning, percent: Math.min(100, percent) };
}
