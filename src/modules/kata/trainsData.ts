export interface TrainModel {
  id: string;
  category: 'shinkansen' | 'tokyo';
  img: string;
  badge: string;
  accent: string;
  jpName: string;
  kanji: string;
  ro: string;
  zhName: string;
  route: string;
  fact: string;
  sent: { j: string; r: string; z: string };
}

export interface TrainVocab {
  e: string;
  j: string;
  r: string;
  z: string;
  note?: string;
}

export interface TrainVocabGroup {
  title: string;
  items: TrainVocab[];
}

export interface TrainAnnouncement {
  e: string;
  scene: string;
  j: string;
  r: string;
  z: string;
}

export interface TrainQuizItem {
  kind: 'listen' | 'fact';
  prompt: string;
  sayJa?: string;
  sayZh?: string;
  img?: string;
  options: Array<{ label: string; sub?: string }>;
  ans: number;
  explain: string;
}

export const TRAIN_MODELS: TrainModel[] = [
  {
    id: 'n700s',
    category: 'shinkansen',
    img: '/images/trains/n700s.jpg',
    badge: '最高时速 300 km/h',
    accent: '#0066CC',
    jpName: 'しんかんせん のぞみ',
    kanji: 'N700S 新幹線',
    ro: 'shinkansen nozomi',
    zhName: 'N700S 新干线 · 希望号',
    route: '东京 ↔ 名古屋 ↔ 京都 ↔ 大阪',
    fact: '雪白车身配两道海蓝条纹，是东海道新干线的明星！车头经过空气动力学优化，钻隧道超级安静；它还自带大电池，就算遇到地震停电也能自己慢慢开到安全的地方。',
    sent: {
      j: 'しんかんせんは とても はやいです！',
      r: 'shinkansen wa totemo hayai desu!',
      z: '新干线跑得超级快！',
    },
  },
  {
    id: 'hayabusa',
    category: 'shinkansen',
    img: '/images/trains/hayabusa.jpg',
    badge: '日本最快 320 km/h',
    accent: '#00A383',
    jpName: 'はやぶさ',
    kanji: 'E5系 はやぶさ',
    ro: 'hayabusa',
    zhName: 'E5系 隼号新干线',
    route: '东京 ↔ 仙台 ↔ 新青森 ↔ 新函馆北斗',
    fact: '翡翠绿配粉色腰线，最酷的是它足足有 15 米长的尖尖鸭嘴车头！长鼻子像一把利剑切开空气，可以大大减小高速钻隧道时的轰隆声，最高时速达到 320 公里，是日本最快的新干线！',
    sent: {
      j: 'みどりの はやぶさが だいすきです。',
      r: 'midori no hayabusa ga daisuki desu.',
      z: '我最喜欢绿色的隼号新干线了。',
    },
  },
  {
    id: 'komachi',
    category: 'shinkansen',
    img: '/images/trains/komachi.jpg',
    badge: '会合体连接的红车头',
    accent: '#D93848',
    jpName: 'こまち',
    kanji: 'E6系 こまち',
    ro: 'komachi',
    zhName: 'E6系 小町号新干线',
    route: '东京 ↔ 盛冈 ↔ 秋田',
    fact: '鲜艳的茜红色车头超级抢眼！它最让小朋友尖叫的绝技叫做「连结（れんけつ）」：在东京到盛冈这一段，它会打开鼻子上的罩子，和绿色的隼号紧紧手拉手合体奔跑，到了盛冈再分开各走各的路线！',
    sent: {
      j: 'はやぶさと こまちが れんけつ します！',
      r: 'hayabusa to komachi ga renketsu shimasu!',
      z: '隼号和小町号合体连接啦！',
    },
  },
  {
    id: 'doctoryellow',
    category: 'shinkansen',
    img: '/images/trains/doctoryellow.jpg',
    badge: '传说中的幸运列车',
    accent: '#D99B00',
    jpName: 'ドクターイエロー',
    kanji: 'ドクターイエロー',
    ro: 'dokutā ierō',
    zhName: '黄色医生号 · 检修新干线',
    route: '东京 ↔ 博多（不定期秘密巡检）',
    fact: '一身亮晶晶的金黄色！它可不载普通乘客，而是专门的「铁道体检医生」，车顶和车底装满精密摄像头与传感器，一边以 270 公里时速飞奔，一边检查铁轨和电线是否安全。因为发车时间保密，日本人都说看到它就会带来好运！',
    sent: {
      j: 'ドクターイエローを みたら ラッキーだよ！',
      r: 'dokutā ierō o mitara rakkī da yo!',
      z: '要是看到黄色医生号就太幸运啦！',
    },
  },
  {
    id: 'yamanote',
    category: 'tokyo',
    img: '/images/trains/yamanote.jpg',
    badge: '东京抹茶绿大圆圈',
    accent: '#5CA927',
    jpName: 'やまのてせん',
    kanji: '山手線 E235系',
    ro: 'yamanote-sen',
    zhName: '东京山手线（环状电车）',
    route: '东京 → 上野 → 新宿 → 涩谷 → 品川（环形）',
    fact: '标志性的嫩抹茶绿色！山手线像一个巨大的圆圈绕着东京市中心不停转圈，把东京、新宿、涩谷、秋叶原等 30 个大站全部连在一起，每隔 2 到 3 分钟就有一趟，绕完整整一圈大约 1 小时。',
    sent: {
      j: 'やまのてせんは まるく はしります。',
      r: 'yamanote-sen wa maruku hashirimasu.',
      z: '山手线是绕着大圆圈奔跑的。',
    },
  },
  {
    id: 'odakyu',
    category: 'tokyo',
    img: '/images/trains/odakyu.svg',
    badge: '小田急双蓝宽体城铁',
    accent: '#0068B7',
    jpName: 'おだきゅうせん',
    kanji: '小田急線 5000形',
    ro: 'odakyū-sen',
    zhName: '小田急线 · 5000形通勤电车',
    route: '新宿 ↔ 下北泽 ↔ 町田 ↔ 小田原 / 江之岛',
    fact: '银亮车身配上两道清爽的「帝国蓝＋天空蓝」条纹，是新宿出发最忙碌的大明星！5000形专门设计了超宽敞的明亮车厢和大玻璃窗，每天载着大家往返新宿、藤子·F·不二雄博物馆和江之岛大海！',
    sent: {
      j: 'あおい ラインの おだきゅうせんが きました！',
      r: 'aoi rain no odakyū-sen ga kimashita!',
      z: '蓝色条纹的小田急电车来啦！',
    },
  },
  {
    id: 'romancecar',
    category: 'tokyo',
    img: '/images/trains/romancecar.jpg',
    badge: '最前排全景展望席',
    accent: '#D83B48',
    jpName: 'おだきゅう ロマンスカー',
    kanji: '小田急ロマンスカー GSE',
    ro: 'odakyū romansukā',
    zhName: '小田急浪漫特快 · GSE 玫瑰红',
    route: '新宿 ↔ 小田原 ↔ 箱根汤本 / 江之岛',
    fact: '耀眼的玫瑰红色城铁特急！它最让小朋友梦想成真的绝技，是把司机驾驶室搬到了车顶二楼，把车头最前面整片超大落地玻璃留给乘客当「展望席」——坐第一排看铁轨飞速迎面而来，就像自己在开电车一样酷！',
    sent: {
      j: 'ロマンスカーで はこねへ いきます！',
      r: 'romansukā de hakone e ikimasu!',
      z: '我们坐浪漫特快去箱根玩！',
    },
  },
  {
    id: 'keio',
    category: 'tokyo',
    img: '/images/trains/keio.svg',
    badge: '京王樱粉深蓝特急',
    accent: '#D81B60',
    jpName: 'けいおうせん',
    kanji: '京王線 5000系（京王ライナー）',
    ro: 'keiō-sen',
    zhName: '京王线 · 5000系（京王 Liner）',
    route: '新宿 ↔ 调布 ↔ 府中 ↔ 高尾山口 / 多摩动物园',
    fact: '酷酷的深蓝斜车头配上标志性的「樱花粉＋藏青」双色条纹！它是东京西边超有名的城铁，既能坐去风景美美的高尾山爬山，还能直达小朋友超爱的多摩动物公园和京王铁道乐园！',
    sent: {
      j: 'けいおうせんで どうぶつえんへ いきます！',
      r: 'keiō-sen de dōbutsuen e ikimasu!',
      z: '我们坐京王线去动物园玩！',
    },
  },
  {
    id: 'chuo',
    category: 'tokyo',
    img: '/images/trains/chuo.svg',
    badge: '东京活力橘红快线',
    accent: '#F15A22',
    jpName: 'ちゅうおうせん',
    kanji: 'JR 中央線快速 E233系',
    ro: 'chūō-sen',
    zhName: 'JR 中央线快速 · 活力橘红',
    route: '东京 ↔ 神田 ↔ 新宿 ↔ 吉祥寺 ↔ 立川',
    fact: '一身超亮眼的「活力橘红色」条纹，在东京街头一眼就能认出它！中央线像一把笔直的尺子横穿东京正中心，高架铁道一路笔直飞驰，串联起红砖东京站、繁华新宿和吉卜力美术馆所在的吉祥寺！',
    sent: {
      j: 'オレンジいろの ちゅうおうせんが はしります！',
      r: 'orenji-iro no chūō-sen ga hashirimasu!',
      z: '橘红色的中央线飞奔过去啦！',
    },
  },
  {
    id: 'ginza',
    category: 'tokyo',
    img: '/images/trains/ginza.svg',
    badge: '亚洲第一条黄色地铁',
    accent: '#E59500',
    jpName: 'ぎんざせん',
    kanji: '東京メトロ 銀座線 1000系',
    ro: 'ginza-sen',
    zhName: '东京地铁 银座线 · 复古柠檬黄',
    route: '浅草 ↔ 上野 ↔ 银座 ↔ 表参道 ↔ 涩谷',
    fact: '全身亮堂堂的复古柠檬黄配栗色车顶！银座线建于 1927 年，是全亚洲第一条地铁！它平时钻在东京地下奔跑，可开到涩谷站时会神奇地冲出地面，直接开进大楼三楼的玻璃站台里！',
    sent: {
      j: 'きいろい ぎんざせんは ふるい ちかてつです。',
      r: 'kiiroi ginza-sen wa furui chikatetsu desu.',
      z: '黄色的银座线是历史悠久的地铁。',
    },
  },
  {
    id: 'enoden',
    category: 'tokyo',
    img: '/images/trains/enoden.jpg',
    badge: '海边复古小电车',
    accent: '#2D7D59',
    jpName: 'えのでん',
    kanji: '江ノ電（江ノ島電鉄）',
    ro: 'enoden',
    zhName: '江之电 · 镰仓海滨电车',
    route: '镰仓 ↔ 江之岛 ↔ 藤泽',
    fact: '复古的墨绿色配奶油黄车身，已经跑了一百多年啦！它有一段路紧贴着蔚蓝的湘南大海奔跑，还会钻进民居小巷，甚至和汽车共用一段马路，经过著名的海边铁道口时会响起清脆的「叮当叮当」声！',
    sent: {
      j: 'えのでんは うみの そばを はしります。',
      r: 'enoden wa umi no soba o hashirimasu.',
      z: '江之电沿着大海边轻轻奔跑。',
    },
  },
  {
    id: 'nex',
    category: 'tokyo',
    img: '/images/trains/nex.jpg',
    badge: '红白黑空港特急',
    accent: '#C62828',
    jpName: 'なりた エクスプレス',
    kanji: '成田エクスプレス (N\'EX)',
    ro: 'narita ekusupuresu',
    zhName: '成田特快 · 机场快线',
    route: '成田机场 ↔ 东京 ↔ 新宿 / 横滨',
    fact: '酷炫的红、白、黑三色涂装！它是专门接送坐飞机来日本旅行的小朋友的「空港特急」，从成田机场出发一路不停小站，最快不到 1 小时就能直达东京站，车厢里还有专门放超大行李箱的地方。',
    sent: {
      j: 'くうこうから とっきゅうに のります。',
      r: 'kūkō kara tokkyū ni norimasu.',
      z: '我们从机场坐特急电车出发。',
    },
  },
  {
    id: 'skyliner',
    category: 'tokyo',
    img: '/images/trains/skyliner.jpg',
    badge: '城铁闪电 160 km/h',
    accent: '#184FA8',
    jpName: 'スカイライナー',
    kanji: '京成スカイライナー AE形',
    ro: 'sukairainā',
    zhName: '京成 Skyliner · 空港闪电特快',
    route: '成田机场 ↔ 日暮里 ↔ 京成上野',
    fact: '帅气的雪白车身配深邃蓝宝石面罩！它是非新干线普通轨道上跑得最快的日本城铁列车之一，最高时速达到 160 公里，像一道蓝色闪电从成田机场出发，只要 36 分钟就能冲进东京市区！',
    sent: {
      j: 'スカイライナーは かぜのように はやいです！',
      r: 'sukairainā wa kaze no yō ni hayai desu!',
      z: 'Skyliner 像风一样飞快！',
    },
  },
  {
    id: 'yurikamome',
    category: 'tokyo',
    img: '/images/trains/yurikamome.jpg',
    badge: '无人驾驶海鸥城铁',
    accent: '#0097A7',
    jpName: 'ゆりかもめ',
    kanji: 'ゆりかもめ（东京临海新交通）',
    ro: 'yurikamome',
    zhName: '东京海鸥线 · 无人驾驶城铁',
    route: '新桥 ↔ 彩虹大桥 ↔ 台场 ↔ 丰洲',
    fact: '这辆城铁竟然没有司机，完全由电脑全自动安全驾驶！它不用铁轮子，而是用像大汽车一样的橡胶轮胎稳稳跑在空中轨道上。坐在车头第一排穿过东京湾彩虹大桥，还能看到大摩天轮和大海！',
    sent: {
      j: 'ゆりかもめは にじの はしを わたります。',
      r: 'yurikamome wa niji no hashi o watarimasu.',
      z: '海鸥线电车正开过彩虹大桥。',
    },
  },
  {
    id: 'monorail',
    category: 'tokyo',
    img: '/images/trains/monorail.jpg',
    badge: '飞在空中的单轨',
    accent: '#0288D1',
    jpName: 'モノレール',
    kanji: 'モノレール',
    ro: 'monorēru',
    zhName: '单轨电车（空中轨道）',
    route: '羽田机场 · 冲绳 · 湘南 / 千叶',
    fact: '普通电车踩在两条钢轨上，而单轨电车只靠「一条」高架轨道就能稳稳飞奔！有的骑在水泥梁上面（如东京羽田单轨），有的甚至倒挂在轨道下面，坐上去就像在半空中飞行一样酷！',
    sent: {
      j: 'モノレールが そらを はしります！',
      r: 'monorēru ga sora o hashirimasu!',
      z: '单轨电车像在天空中奔跑！',
    },
  },
];

export const TRAIN_VOCAB_GROUPS: TrainVocabGroup[] = [
  {
    title: '🚄 车型与铁道 · 点卡片听东京标准发音',
    items: [
      { e: '🚃', j: 'でんしゃ', r: 'densha', z: '电车', note: '電車' },
      { e: '🚅', j: 'しんかんせん', r: 'shinkansen', z: '新干线', note: '新幹線' },
      { e: '🚇', j: 'ちかてつ', r: 'chikatetsu', z: '地铁', note: '地下鉄' },
      { e: '🚄', j: 'とっきゅう', r: 'tokkyū', z: '特急列车', note: '特急' },
      { e: '🚂', j: 'きかんしゃ', r: 'kikansha', z: '蒸汽火车头', note: '機関車' },
      { e: '🛤️', j: 'せんろ', r: 'senro', z: '铁轨', note: '線路' },
      { e: '🚧', j: 'ふみきり', r: 'fumikiri', z: '铁路平交道口', note: '踏切' },
      { e: '⛰️', j: 'トンネル', r: 'tonneru', z: '隧道', note: '外来语' },
    ],
  },
  {
    title: '🚉 车站与乘车 · 坐电车必会词语',
    items: [
      { e: '🚉', j: 'えき', r: 'eki', z: '车站', note: '駅' },
      { e: '🚏', j: 'ホーム', r: 'hōmu', z: '站台', note: 'Platform' },
      { e: '🚪', j: 'かいさつ', r: 'kaisatsu', z: '检票口', note: '改札' },
      { e: '🎫', j: 'きっぷ', r: 'kippu', z: '车票', note: '切符' },
      { e: '💳', j: 'ICカード', r: 'ai-shī kādo', z: '交通卡（西瓜卡等）', note: 'Suica / ICOCA' },
      { e: '🔁', j: 'のりかえ', r: 'norikae', z: '换乘', note: '乗り換え' },
      { e: '🏁', j: 'しゅうてん', r: 'shūten', z: '终点站', note: '終点' },
      { e: '⏱️', j: 'はっしゃ', r: 'hassha', z: '发车', note: '発車' },
    ],
  },
  {
    title: '👨‍✈️ 工作人员与电车声音',
    items: [
      { e: '👨‍✈️', j: 'うんてんし', r: 'untenshi', z: '电车司机', note: '運転士' },
      { e: '📣', j: 'しゃしょう', r: 'shashō', z: '列车员（车掌）', note: '車掌' },
      { e: '🧢', j: 'えきいん', r: 'ekiin', z: '站务员', note: '駅員' },
      { e: '🔗', j: 'れんけつ', r: 'renketsu', z: '列车合体连接', note: '連結' },
      { e: '💺', j: 'ざせき', r: 'zaseki', z: '座位', note: '座席' },
      { e: '🎵', j: 'ガタンゴトン', r: 'gatangoton', z: '电车咣当咣当声', note: '拟声词' },
      { e: '🔔', j: 'カンカンカン', r: 'kankankan', z: '道口叮当叮当声', note: '拟声词' },
      { e: '🚀', j: 'しゅっぱつ', r: 'shuppatsu', z: '出发！', note: '出発' },
    ],
  },
];

export const TRAIN_ANNOUNCEMENTS: TrainAnnouncement[] = [
  {
    e: '📢',
    scene: '站台进站广播',
    j: 'まもなく でんしゃが まいります。',
    r: 'mamonaku densha ga mairimasu.',
    z: '电车马上就要进站了。',
  },
  {
    e: '🟡',
    scene: '站台安全提示',
    j: 'きいろい せんの うちがわで おまち ください。',
    r: 'kiiroi sen no uchigawa de omachi kudasai.',
    z: '请在黄线以内候车。',
  },
  {
    e: '🚪',
    scene: '关门提示广播',
    j: 'ドアが しまります。ごちゅうい ください。',
    r: 'doa ga shimarimasu. gochūi kudasai.',
    z: '车门即将关闭，请注意安全。',
  },
  {
    e: '🗼',
    scene: '车厢报站广播',
    j: 'つぎは とうきょう、とうきょう です。',
    r: 'tsugi wa Tōkyō, Tōkyō desu.',
    z: '下一站是东京、东京站。',
  },
  {
    e: '👨‍✈️',
    scene: '小司机发车口号',
    j: 'しゅっぱつ しんこう！',
    r: 'shuppatsu shinkō!',
    z: '出发，前进！',
  },
  {
    e: '🎫',
    scene: '刷卡进站',
    j: 'かいさつで カードを タッチ します。',
    r: 'kaisatsu de kādo o tacchi shimasu.',
    z: '在检票口刷一下交通卡。',
  },
  {
    e: '🔗',
    scene: '看新干线合体',
    j: 'はやぶさと こまちが れんけつ します！',
    r: 'hayabusa to komachi ga renketsu shimasu!',
    z: '隼号和小町号合体连接啦！',
  },
  {
    e: '❤️',
    scene: '电车迷宣言',
    j: 'ぼくは にほんの でんしゃが だいすきです！',
    r: 'boku wa nihon no densha ga daisuki desu!',
    z: '我最喜欢日本的电车了！',
  },
];

export const TRAIN_QUIZ_BANK: TrainQuizItem[] = [
  {
    kind: 'fact',
    prompt: '哪一辆新干线是专门给铁轨做体检、看到就会带来好运的「黄色医生号」？',
    sayZh: '哪一辆新干线是专门给铁轨做体检、看到就会带来好运的黄色医生号？',
    options: [
      { label: 'ドクターイエロー', sub: '黄色医生号' },
      { label: 'やまのてせん', sub: '山手线' },
      { label: 'えのでん', sub: '江之电' },
      { label: 'モノレール', sub: '单轨电车' },
    ],
    ans: 0,
    explain: 'ドクターイエロー（Doctor Yellow）全身金黄色，不载普通乘客，专门在高速行驶中检查铁轨和电线！',
  },
  {
    kind: 'fact',
    prompt: '哪两辆新干线会打开车头鼻子，手拉手「合体连接（れんけつ）」一起飞奔？',
    sayZh: '哪两辆新干线会打开车头鼻子，手拉手合体连接一起飞奔？',
    img: '/images/trains/komachi.jpg',
    options: [
      { label: 'はやぶさ ＋ こまち', sub: '绿隼号 ＋ 红小町号' },
      { label: 'のぞみ ＋ えのでん', sub: '希望号 ＋ 江之电' },
      { label: 'やまのてせん ＋ モノレール', sub: '山手线 ＋ 单轨' },
      { label: 'ちかてつ ＋ きかんしゃ', sub: '地铁 ＋ 蒸汽火车' },
    ],
    ans: 0,
    explain: '翡翠绿的 E5「はやぶさ（隼号）」和茜红色的 E6「こまち（小町号）」会在东京到盛冈区间合体奔跑！',
  },
  {
    kind: 'listen',
    prompt: '听一听这段日语读音，指的是下面哪一个？',
    sayJa: 'しんかんせん',
    options: [
      { label: '🚅 新干线', sub: 'しんかんせん' },
      { label: '🚇 地铁', sub: 'ちかてつ' },
      { label: '🚉 车站', sub: 'えき' },
      { label: '🎫 车票', sub: 'きっぷ' },
    ],
    ans: 0,
    explain: 'しんかんせん（shinkansen）就是「新干线」的意思！',
  },
  {
    kind: 'fact',
    prompt: '东京最出名的「抹茶绿」环状电车，绕着市中心不停转大圆圈的是哪一条？',
    sayZh: '东京最出名的抹茶绿环状电车，绕着市中心不停转大圆圈的是哪一条？',
    img: '/images/trains/yamanote.jpg',
    options: [
      { label: 'やまのてせん', sub: '山手线' },
      { label: 'なりた エクスプレス', sub: '成田特快' },
      { label: 'えのでん', sub: '江之电' },
      { label: 'ドクターイエロー', sub: '黄色医生号' },
    ],
    ans: 0,
    explain: 'やまのてせん（山手线）串联了东京、新宿、涩谷、上野等 30 个大站，是东京的绿色大圆圈！',
  },
  {
    kind: 'listen',
    prompt: '听一听这段日语读音，在坐电车时是什么意思？',
    sayJa: 'ふみきり',
    options: [
      { label: '🚧 铁路平交道口', sub: 'ふみきり' },
      { label: '👨‍✈️ 电车司机', sub: 'うんてんし' },
      { label: '🚏 站台', sub: 'ホーム' },
      { label: '⛰️ 隧道', sub: 'トンネル' },
    ],
    ans: 0,
    explain: 'ふみきり（fumikiri）是「铁路平交道口」，电车快开过来时会响起 カンカンカン 的叮当声！',
  },
  {
    kind: 'fact',
    prompt: '「E5系 はやぶさ（隼号）」为什么要长出一个足足 15 米的尖尖长鼻子？',
    sayZh: 'E5系隼号为什么要长出一个足足 15 米的尖尖长鼻子？',
    img: '/images/trains/hayabusa.jpg',
    options: [
      { label: '减少钻隧道的噪音与风阻', sub: '跑得又快又安静' },
      { label: '用来装小朋友的零食', sub: '零食仓库' },
      { label: '为了能在水里游泳', sub: '潜水功能' },
      { label: '方便挂上很多气球', sub: '节日装饰' },
    ],
    ans: 0,
    explain: '超长流线型车头能把空气温柔地推向两边，大幅减少 320 km/h 冲进隧道时的音爆轰隆声！',
  },
  {
    kind: 'listen',
    prompt: '听一听小司机喊的这句超酷日语，是什么意思？',
    sayJa: 'しゅっぱつ しんこう！',
    options: [
      { label: '🚀 出发，前进！', sub: 'しゅっぱつ しんこう' },
      { label: '🚪 车门关闭', sub: 'ドアが しまります' },
      { label: '🏁 到达终点站', sub: 'しゅうてん' },
      { label: '🔁 准备换乘', sub: 'のりかえ' },
    ],
    ans: 0,
    explain: 'しゅっぱつ しんこう！（出発進行）是日本电车司机确认绿灯后超帅气的发车口号！',
  },
  {
    kind: 'fact',
    prompt: '哪一种电车不用两条钢轨，而是踩在（或挂在）「一条」空中轨道上飞奔？',
    sayZh: '哪一种电车不用两条钢轨，而是踩在或挂在一条空中轨道上飞奔？',
    img: '/images/trains/monorail.jpg',
    options: [
      { label: 'モノレール', sub: '单轨电车' },
      { label: 'えのでん', sub: '江之电' },
      { label: 'しんかんせん のぞみ', sub: '希望号新干线' },
      { label: 'ちかてつ', sub: '地铁' },
    ],
    ans: 0,
    explain: 'モノレール（Monorail）中「Mono」就是「单、一」的意思，只靠一条高架轨道就能在空中稳稳飞奔！',
  },
  {
    kind: 'fact',
    prompt: '哪一辆玫瑰红色的日本城铁特急，把司机请上二楼，把车头最前排的大玻璃留给乘客看风景？',
    sayZh: '哪一辆玫瑰红色的日本城铁特急，把司机请上二楼，把车头最前排的大玻璃留给乘客看风景？',
    img: '/images/trains/romancecar.jpg',
    options: [
      { label: 'おだきゅう ロマンスカー', sub: '小田急浪漫特快' },
      { label: 'やまのてせん', sub: '山手线' },
      { label: 'ドクターイエロー', sub: '黄色医生号' },
      { label: 'えのでん', sub: '江之电' },
    ],
    ans: 0,
    explain: '小田急浪漫特快（ロマンスカー）GSE 拥有超受欢迎的「最前排全景展望席」，坐车去箱根视野超震撼！',
  },
  {
    kind: 'fact',
    prompt: '穿过东京湾彩虹大桥、没有司机由电脑自动驾驶、穿橡胶轮胎的城铁是哪一条？',
    sayZh: '穿过东京湾彩虹大桥、没有司机由电脑自动驾驶、穿橡胶轮胎的城铁是哪一条？',
    img: '/images/trains/yurikamome.jpg',
    options: [
      { label: 'ゆりかもめ', sub: '东京海鸥线' },
      { label: 'モノレール', sub: '单轨电车' },
      { label: 'スカイライナー', sub: '京成 Skyliner' },
      { label: 'はやぶさ', sub: '隼号新干线' },
    ],
    ans: 0,
    explain: 'ゆりかもめ（海鸥线）是全自动无人驾驶橡胶轮胎新交通城铁，坐车头第一排看彩虹大桥超棒！',
  },
  {
    kind: 'fact',
    prompt: '从新宿出发、有着标志性「樱花粉＋深蓝」双条纹，能坐去多摩动物园和高尾山的东京城铁是哪一条？',
    sayZh: '从新宿出发、有着标志性樱花粉加深蓝双条纹，能坐去多摩动物园和高尾山的东京城铁是哪一条？',
    img: '/images/trains/keio.svg',
    options: [
      { label: 'けいおうせん', sub: '京王线' },
      { label: 'おだきゅうせん', sub: '小田急线' },
      { label: 'ちゅうおうせん', sub: '中央线' },
      { label: 'ぎんざせん', sub: '银座线' },
    ],
    ans: 0,
    explain: 'けいおうせん（京王线）的樱花粉配深蓝条纹超好认，还能坐去京王铁道乐园和多摩动物园！',
  },
  {
    kind: 'fact',
    prompt: '建于 1927 年、全身复古柠檬黄色、全亚洲最古老的第一条地铁是哪一条？',
    sayZh: '建于 1927 年、全身复古柠檬黄色、全亚洲最古老的第一条地铁是哪一条？',
    img: '/images/trains/ginza.svg',
    options: [
      { label: 'ぎんざせん', sub: '东京地铁 银座线' },
      { label: 'やまのてせん', sub: '山手线' },
      { label: 'ちゅうおうせん', sub: '中央线' },
      { label: 'おだきゅうせん', sub: '小田急线' },
    ],
    ans: 0,
    explain: 'ぎんざせん（银座线）是亚洲第一条地铁，标志性的柠檬黄色复古车厢超可爱！',
  },
];
