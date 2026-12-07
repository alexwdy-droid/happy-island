export interface LevelTreeLeaf {
  id: string;
  label: string;
  icon: string;
  whatYouLearn: string;
  keyFocus: string[];
  knowledgePoints: Array<{
    name: string;
    detail: string;
  }>;
}

export interface LevelTreeBranch {
  id: string;
  title: string;
  icon: string;
  leaves: LevelTreeLeaf[];
}

export interface LevelTreeNode {
  id: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
  badge: string;
  roleTitle: string;
  roleDesc: string;
  stats: string;
  accent: string;
  branches: LevelTreeBranch[];
}

export const JP_LEVEL_TREE_DATA: LevelTreeNode[] = [
  {
    id: 'N5',
    badge: 'N5',
    roleTitle: '破冰生存级 · 看懂招牌、完成基础问答',
    roleDesc:
      '建立日语底层语感与文字系统，能自我介绍、问路、点餐、购物，听懂慢速日常短句。',
    stats: '约 800 词 · 100 汉字 · 80 语法',
    accent: '#10b981',
    branches: [
      {
        id: 'n5-foundation',
        title: '文字与核心骨架',
        icon: '🧱',
        leaves: [
          {
            id: 'n5-kana-sound',
            label: '五十音与发音规则',
            icon: '🔤',
            whatYouLearn:
              '掌握平假名、片假名读写，以及长音、促音、拗音、浊音/半浊音等日语语音核心规律。',
            keyFocus: [
              '分清长音与短音（如 おばさん 阿姨 vs おばあさん 奶奶）',
              '促音（っ）的停顿节奏感，避免读成滑音',
              '片假名是外来语高频坑，必须和外来词一起记',
            ],
            knowledgePoints: [
              { name: '平假名 / 片假名（清音 46 音）', detail: '日语拼读与词尾变化的地基' },
              { name: '浊音 / 半浊音 / 拗音', detail: 'がざだば行、ぱ行及 きゃ/しゅ/ちょ 组合' },
              { name: '长音 / 促音 / 拨音', detail: '决定词义与地道节奏的三大节拍规则' },
            ],
          },
          {
            id: 'n5-basic-grammar',
            label: '基础句型与核心助词',
            icon: '📐',
            whatYouLearn:
              '学会「主语+宾语+谓语」的日语语序，用核心助词把名词、形容词和动词串成完整句子。',
            keyFocus: [
              '牢记日语动词永远在句尾，否定/过去时全看句尾变形',
              '区分 は（主题）与 が（主语/新信息）、に（静态存在/目的地）与 で（动作场所/工具）',
              'い形容词和な形容词的肯定/否定/过去变形不能混用',
            ],
            knowledgePoints: [
              { name: '判断句：A は B です / ではありません', detail: '最基础的自我介绍与事物说明' },
              { name: '核心助词：は・が・を・に・で・へ・と・の・も', detail: '决定句子成分关系的胶水' },
              { name: '存在句：～に～があります / います', detail: '区分无生命物（ある）与人/动物（いる）' },
              { name: '形容词四态变形', detail: 'い形（高い→高くない/高かった）与な形（静かだ）' },
            ],
          },
        ],
      },
      {
        id: 'n5-action',
        title: '动词起步与生活场景',
        icon: '🚶',
        leaves: [
          {
            id: 'n5-verb-intro',
            label: '动词ます形与て形入门',
            icon: '⚙️',
            whatYouLearn:
              '认识日语动词一/二/三类分类，掌握礼貌体（ます形）和最万能的连接形（て形）。',
            keyFocus: [
              '动词分组（五段/一段/サ変・カ変）是整个日语语法的地基',
              'て形变位口诀必须练到脱口而出，后续 N4/N3 语法全靠它',
            ],
            knowledgePoints: [
              { name: 'ます / ません / ました / ませんでした', detail: '礼貌体的现在、否定与过去' },
              { name: '～てください / ～てもいいですか', detail: '礼貌请求别人做事、征求许可' },
              { name: '～ています（正在进行）', detail: '表达正在做某事或当前状态' },
              { name: '～たいです / ～ましょう', detail: '表达个人意愿与发出邀请' },
            ],
          },
          {
            id: 'n5-daily-scene',
            label: '高频生活词汇与旅游生存',
            icon: '🧳',
            whatYouLearn:
              '掌握时间、数字、量词、星期、方位以及餐厅/便利店/车站的基础表达。',
            keyFocus: [
              '日语量词与数字组合常有音变（如 1本 いっぽん、3本 さんぼん）',
              '时间点用 に，时间段不加 に',
            ],
            knowledgePoints: [
              { name: '数字、时间、日期与价格', detail: '听懂收银台报数、预约时间与车次' },
              { name: '指示代词：これ・それ・あれ / ここ・そこ・あそこ', detail: '点餐购物指物必备' },
              { name: '高频量词：つ・個・人・本・枚・杯', detail: '点几杯咖啡、买几张票' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'N4',
    badge: 'N4',
    roleTitle: '日常自由行级 · 连贯表达想法与经历',
    roleDesc:
      '打通日语动词全部核心变形，能用简体/敬体自如切换，自由行无压力、能进行日常话题聊天。',
    stats: '约 1,500 词 · 300 汉字 · 180 语法',
    accent: '#3b82f6',
    branches: [
      {
        id: 'n4-verbs',
        title: '动词全变形通关',
        icon: '🔧',
        leaves: [
          {
            id: 'n4-plain-forms',
            label: '简体体系（辞书形・ない形・た形）',
            icon: '💬',
            whatYouLearn:
              '告别只会说「～ます」，掌握动词简体与名词修饰句，开始能造出长句子。',
            keyFocus: [
              '简体不仅是朋友间聊天用，更是所有复合句（～と思います、～前に、名词修饰）的接续前提',
              '名词修饰句里不能随意混用です/ます',
            ],
            knowledgePoints: [
              { name: '辞书形 / ない形 / た形', detail: '现在肯定、否定、过去的简体基础' },
              { name: '～ことができます / ～ことがあります', detail: '表达能力与曾经做过的经历' },
              { name: '～と思います / ～と言いました', detail: '表达观点与转述他人说话' },
              { name: '名词修饰（定语从句）', detail: '把整句话放在名词前作修饰（昨日買った本）' },
            ],
          },
          {
            id: 'n4-voice-forms',
            label: '可能・意向・条件・被动・使役',
            icon: '⚡',
            whatYouLearn:
              '掌握日语最核心的五大态变形，能够表达「能做、打算做、如果、被做、让别人做」。',
            keyFocus: [
              '区分自动词与他动词（如 開く vs 開ける），避免中式直译',
              '条件句 と・ば・たら・なら 的核心语感差异',
              '被动与使役在日语中常带有「受损/麻烦」或「允许」的语气',
            ],
            knowledgePoints: [
              { name: '可能形（食べられる・話せる）', detail: '表达具备某种能力或条件允许' },
              { name: '意向形（行こう・食べよう）', detail: '表达打算（～ようと思う）与邀约' },
              { name: '条件句：～たら / ～ば / ～と / ～なら', detail: '假设、必然结果与承接话题建议' },
              { name: '被动形（～られる）与使役形（～させる）', detail: '描述被动遭遇与让/允许某人做某事' },
            ],
          },
        ],
      },
      {
        id: 'n4-communication',
        title: '人际授受与敬语入门',
        icon: '🤝',
        leaves: [
          {
            id: 'n4-keigo-giving',
            label: '授受表达与基础敬语',
            icon: '🎁',
            whatYouLearn:
              '学会日本人最看重的「谁给谁帮忙」的视角表达，以及店员/职场最基础的尊敬语和自谦语。',
            keyFocus: [
              '牢记「我方视角」：别人给我/我方用 くれる，我给别人用 あげる，我从别人那得到用 もらう',
              '～てあげる 带有施恩感，对长辈/上级慎用',
            ],
            knowledgePoints: [
              { name: 'あげる / くれる / もらう 及 ～て形式', detail: '表达物品与动作的恩惠往来' },
              { name: '～てみる / ～てしまう / ～ておく', detail: '尝试做、做完/遗憾、提前做好准备' },
              { name: '基础尊敬语与自谦语', detail: 'いらっしゃる・おっしゃる・いただく・参る' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'N3',
    badge: 'N3',
    roleTitle: '流利过渡级 · 看懂日剧动漫与日常文章',
    roleDesc:
      '从「教科书日语」跨越到「真实世界日语」的分水岭，能理解日常新闻大意、表达复杂逻辑与情绪。',
    stats: '约 3,500 词 · 650 汉字 · 320 语法',
    accent: '#8b5cf6',
    branches: [
      {
        id: 'n3-logic',
        title: '逻辑连接与语气 nuance',
        icon: '🧩',
        leaves: [
          {
            id: 'n3-compound-grammar',
            label: '复杂逻辑与句型组合',
            icon: '🔗',
            whatYouLearn:
              '不再只能说短句，学会用更地道的中级句型表达原因、转折、对比、推量、目的和传闻。',
            keyFocus: [
              '区分 ようだ（主观感觉）、らしい（传闻/典型特征）、そうだ（样态/传闻）',
              '掌握书面语与口语的对应关系（如 ～のに vs ～にもかかわらず）',
            ],
            knowledgePoints: [
              { name: '原因与结果：～おかげで / ～せいで / ～ために', detail: '区分正面归因、负面归因与客观原因' },
              { name: '推量与传闻：～はずだ / ～わけだ / ～に違いない', detail: '表达合乎逻辑的推断与确信' },
              { name: '时间与伴随：～うちに / ～最中に / ～ついでに', detail: '精准描述动作发生的时间窗口' },
              { name: '逆接与对比：～わりに / ～くせに / ～に対して', detail: '表达出乎意料、抱怨与对比' },
            ],
          },
          {
            id: 'n3-spoken-contraction',
            label: '口语缩约与真实听力',
            icon: '🎧',
            whatYouLearn:
              '听懂日本人平时说话时的省略、缩约和语气助词，摆脱「课本听得懂、日剧听不懂」的困境。',
            keyFocus: [
              '掌握日常高频口语缩约，听力速度才能跟上',
              '注意句尾语气词（よ・ね・かな・っけ・じゃん）传递的说话人态度',
            ],
            knowledgePoints: [
              { name: '～ている → ～てる / ～ておく → ～とく', detail: '口语中最常见的缩略形式' },
              { name: '～てしまう → ～ちゃう / ～なければ → ～なきゃ', detail: '日剧和日常聊天超高频' },
              { name: '副词与拟声拟态词（オノマトペ）', detail: 'ぴったり・うっかり・わくわく 等地道表达' },
            ],
          },
        ],
      },
      {
        id: 'n3-reading',
        title: '中篇阅读与汉字词汇扩张',
        icon: '📖',
        leaves: [
          {
            id: 'n3-reading-vocab',
            label: '中级词汇与中篇阅读理解',
            icon: '📰',
            whatYouLearn:
              '开始系统积累抽象名词、复合动词（～出す/～切る/～直す），能够读懂日常说明文和随笔。',
            keyFocus: [
              '复合动词拆解记忆法（如 思い出す、食べ切る、やり直す）',
              '阅读时先抓「主干谓语」和「接续词（しかし・つまり）」定位作者观点',
            ],
            knowledgePoints: [
              { name: '高频复合动词', detail: '～始める・～続ける・～出す・～直す・～かける' },
              { name: '接续词路标', detail: 'しかし・ところが・つまり・したがって・それに対して' },
              { name: '中级实用阅读', detail: '通知邮件、说明书、生活专栏与人物采访' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'N2',
    badge: 'N2',
    roleTitle: '职场留学通关级 · 赴日工作/升学的硬门槛',
    roleDesc:
      '能读懂新闻社论、商务邮件与专业说明，能听懂自然语速的新闻与会议讨论，是求职与留学的核心证明。',
    stats: '约 6,000 词 · 1,000 汉字 · 500 语法',
    accent: '#f59e0b',
    branches: [
      {
        id: 'n2-written-business',
        title: '书面语法与商务职场',
        icon: '💼',
        leaves: [
          {
            id: 'n2-formal-grammar',
            label: '书面高频句型与近义辨析',
            icon: '📜',
            whatYouLearn:
              '系统掌握新闻、合同、议论文中高频出现的书面句型，能在阅读和写作中精准区分细微语义。',
            keyFocus: [
              'N2 语法核心在于「近义句型辨析」和「固定搭配（呼应副词）」',
              '学会按功能归类记忆（如限定、递进、让步、主张），不要死背字母顺序',
            ],
            knowledgePoints: [
              { name: '限定与范围：～に限らず / ～のみならず / ～にわたって', detail: '新闻与报告高频表达' },
              { name: '关联与递进：～に伴って / ～につれて / ～ばかりか', detail: '描述变化趋势与层层递进' },
              { name: '判断与主张：～にほかならない / ～ざるを得ない / ～かねない', detail: '表达强烈断言、迫不得已与负面担忧' },
              { name: '敬语进阶与商务邮件套语', detail: '二重敬语避坑、クッション言葉（缓冲语）运用' },
            ],
          },
          {
            id: 'n2-long-reading',
            label: '长难句拆解与信息检索',
            icon: '🔍',
            whatYouLearn:
              '具备在限定时间内速读长篇议论文、对比两篇文章观点，以及从复杂公告中快速定位关键信息的能力。',
            keyFocus: [
              '学会剥离长定语修饰，先看主语和句尾结论',
              '关注指示代词（これ・そうした）的指代范围和作者的转折立场',
            ],
            knowledgePoints: [
              { name: '短/中/长篇评论文阅读', detail: '抓取作者核心主张（筆者の一番言いたいこと）' },
              { name: '综合理解（A/B 双文对比）', detail: '提炼两篇文章的共同点与分歧点' },
              { name: '信息检索（公告/招聘/手册）', detail: '先看题干条件再回原文精准排雷' },
            ],
          },
        ],
      },
      {
        id: 'n2-listening-vocab',
        title: '常速听力与高频词汇',
        icon: '🎙️',
        leaves: [
          {
            id: 'n2-listening-skills',
            label: '自然语速听力与即时应答',
            icon: '⚡',
            whatYouLearn:
              '适应 NHK 新闻、职场对话、校园讨论等自然语速场景，听懂言外之意与委婉拒绝。',
            keyFocus: [
              '职场对话常出现「先同意再转折」和「委婉拒绝（ちょっと…）」',
              '边听边记关键词（谁、做什么、先后顺序、最终决定）',
            ],
            knowledgePoints: [
              { name: '课题理解 / 重点理解', detail: '听清下一步行动与真正原因' },
              { name: '概要理解', detail: '无选项提示下抓取整段独白的主旨' },
              { name: '即时应答（惯用语与敬语）', detail: '快速反应对方语气与职场寒暄' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'N1',
    badge: 'N1',
    roleTitle: '母语深水级 · 深度阅读、专业商务与文化洞察',
    roleDesc:
      '能够读懂社论、学术评论文与文学作品，听懂高密度专业讲座与辩论，理解言外之意与文化语境。',
    stats: '约 10,000+ 词 · 2,000 常用汉字 · 700+ 语法',
    accent: '#ef4444',
    branches: [
      {
        id: 'n1-mastery',
        title: '高阶表达与深度理解',
        icon: '🏔️',
        leaves: [
          {
            id: 'n1-advanced-grammar',
            label: '文语残余与高阶修辞句型',
            icon: '🪶',
            whatYouLearn:
              '掌握源自古日语的书面表达、正式公文/演讲句型，以及极具表现力的高阶修辞。',
            keyFocus: [
              '许多 N1 句型日常口语极少用，但在新闻社论、法律条款、正式演讲和文学作品中频繁出现',
              '重在理解句型背后的「感情色彩」（赞叹、无奈、严厉禁止、极度强调）',
            ],
            knowledgePoints: [
              { name: '文语系句型：～べからず / ～んばかりに / ～ごとき', detail: '古语演变而来的书面高阶表达' },
              { name: '极致与强调：～極まりない / ～の至り / ～を禁じ得ない', detail: '表达强烈情感与高度评价' },
              { name: '条件与让步：～ともなると / ～であれ / ～たところで', detail: '严密论述与假设推演' },
            ],
          },
          {
            id: 'n1-abstract-reading',
            label: '抽象思辨阅读与高阶词汇',
            icon: '🧠',
            whatYouLearn:
              '攻克哲学、社会学、经济评论等高抽象度文章，掌握大量四字熟语、惯用句与近义汉语词汇辨析。',
            keyFocus: [
              '区分中文汉字词与日语同形异义词（如 結構・無理・手紙・愛人 等进阶陷阱）',
              '结合上下文语感读懂隐喻、反讽和留白',
            ],
            knowledgePoints: [
              { name: '抽象汉语词汇与和语动词', detail: '如 培う・携わる・踏まえる・凌ぐ 等高阶动词' },
              { name: '惯用句与四字熟语', detail: '如 腑に落ちない・本末転倒・一朝一夕' },
              { name: '高密度讲座与多方讨论听力', detail: '在多方观点交锋中快速理清各自立场与结论' },
            ],
          },
        ],
      },
    ],
  },
];
