export type ShimajiroCategory = 'baby' | 'habit' | 'song' | 'science';
export type VideoPlatform = 'bilibili' | 'youtube';

export interface WatchPhrase {
  jp: string;
  kana: string;
  zh: string;
}

export interface ShimajiroVideo {
  id: string;
  platform: VideoPlatform;
  /** B站 BV 号（platform === 'bilibili'）或 YouTube 11 位 ID（platform === 'youtube'） */
  videoId: string;
  /** B站可选 cid，加速外链播放器首帧加载 */
  cid?: number;
  /** 封面图 URL（B站图片需配合 referrerPolicy="no-referrer"） */
  coverUrl?: string;
  cat: ShimajiroCategory;
  emoji: string;
  titleZh: string;
  titleSub: string;
  ageTag: string;
  durationHint: string;
  benefit: string;
  phrases: WatchPhrase[];
  isCustom?: boolean;
}

export const SHIMAJIRO_CATEGORIES: Array<{
  id: 'all' | ShimajiroCategory | 'custom';
  emoji: string;
  label: string;
}> = [
  { id: 'all', emoji: '✨', label: '全部精选' },
  { id: 'baby', emoji: '🍼', label: '1-2岁专场' },
  { id: 'habit', emoji: '🪥', label: '生活习惯' },
  { id: 'song', emoji: '🎵', label: '儿歌律动' },
  { id: 'science', emoji: '🐾', label: '认知科普' },
  { id: 'custom', emoji: '⭐', label: '家长收藏' },
];

/**
 * 🇨🇳 国内直连精选片单（B站 Bilibili · 无需代理，国内和日本均可直接播放）
 * 全部经 B站公开视频元数据核验真实有效，涵盖 17–22 月龄巧虎合集、1–5 分钟好习惯短片及早教认知。
 */
export const BILIBILI_VIDEOS: ShimajiroVideo[] = [
  /* ===================== 🍼 1-2岁月龄专场 ===================== */
  {
    id: 'bili-m17-brush',
    platform: 'bilibili',
    videoId: 'BV1nL411k7Z9',
    cid: 1052107566,
    coverUrl: 'https://i2.hdslb.com/bfs/archive/48028effc33c77fe459b44866b45be77a276d1c3.jpg',
    cat: 'baby',
    emoji: '🪥',
    titleZh: '巧虎 17 月龄专场：小牙齿刷一刷',
    titleSub: '巧虎月龄版 · 17月龄合集（适合 18 个月宝宝）',
    ageTag: '17-18月龄',
    durationHint: '月龄合集（建议定时10分）',
    benefit: '正好贴合 18 个月月龄发育节奏！刷牙、认知与生活律动一步到位，建议配合护眼定时器分 2 次看。',
    phrases: [
      { jp: 'はみがきしよう', kana: 'はみがきしよう', zh: '来刷牙吧' },
      { jp: 'シャカシャカ', kana: 'しゃかしゃか', zh: '刷呀刷呀' },
      { jp: 'ピカピカ', kana: 'ぴかぴか', zh: '亮晶晶！' },
    ],
  },
  {
    id: 'bili-m19-share',
    platform: 'bilibili',
    videoId: 'BV1XM4y167SD',
    cid: 1049006531,
    coverUrl: 'https://i0.hdslb.com/bfs/archive/99a451a56ed292f3aa8de194866fd450e7c92f25.jpg',
    cat: 'baby',
    emoji: '🍪',
    titleZh: '巧虎 19 月龄专场：你一半，我一半',
    titleSub: '巧虎月龄版 · 19月龄合集（分享与语言启蒙）',
    ageTag: '18-19月龄',
    durationHint: '月龄合集（建议定时10分）',
    benefit: '围绕“分享、轮流、简单双词表达”的 1 岁半进阶月龄课程，刚好衔接妹妹接下来两个月的成长！',
    phrases: [
      { jp: 'はんぶんこ', kana: 'はんぶんこ', zh: '一人一半' },
      { jp: 'どうぞ', kana: 'どうぞ', zh: '给你呀' },
      { jp: 'ありがとう', kana: 'ありがとう', zh: '谢谢' },
    ],
  },
  {
    id: 'bili-m20-chore',
    platform: 'bilibili',
    videoId: 'BV13D4y1a7Vt',
    cid: 919252289,
    coverUrl: 'https://i0.hdslb.com/bfs/archive/a28f7c6806aeb7d4e6d08c092a6c546e1d86ee20.jpg',
    cat: 'baby',
    emoji: '🧹',
    titleZh: '巧虎 20 月龄专场：一起做家务',
    titleSub: '巧虎月龄版 · 20月龄合集（高口碑10万+播放）',
    ageTag: '19-20月龄',
    durationHint: '月龄合集（建议定时10分）',
    benefit: '1 岁半宝宝最爱模仿大人干活！引导宝宝顺手递纸巾、擦桌子、收玩具，培养小小成就感。',
    phrases: [
      { jp: 'おてつだい', kana: 'おてつだい', zh: '来帮忙啦' },
      { jp: 'じょうずだね', kana: 'じょうずだね', zh: '做得真好呀' },
      { jp: 'できたね', kana: 'できたね', zh: '成功啦！' },
    ],
  },
  {
    id: 'bili-m21-thanks',
    platform: 'bilibili',
    videoId: 'BV1344y197EM',
    cid: 950032555,
    coverUrl: 'https://i0.hdslb.com/bfs/archive/056ee1d08a300d5d3c798cb35955d4297a101169.jpg',
    cat: 'baby',
    emoji: '🙏',
    titleZh: '巧虎 21 月龄专场：谢谢，谢谢',
    titleSub: '巧虎月龄版 · 21月龄合集（礼貌与开口互动）',
    ageTag: '20-21月龄',
    durationHint: '月龄合集（建议定时10分）',
    benefit: '在生活小情景里反复强化“谢谢”“你好”“拜拜”，帮 1 岁半–2 岁宝宝迈出社交礼貌第一步。',
    phrases: [
      { jp: 'ありがとう', kana: 'ありがとう', zh: '谢谢' },
      { jp: 'こんにちは', kana: 'こんにちは', zh: '你好' },
      { jp: 'バイバイ', kana: 'ばいばい', zh: '拜拜' },
    ],
  },
  {
    id: 'bili-m22-potty',
    platform: 'bilibili',
    videoId: 'BV1Cg4y147RB',
    cid: 1054748945,
    coverUrl: 'https://i2.hdslb.com/bfs/archive/6a8136a58a5054bb504d309d63a1b7984de79a47.jpg',
    cat: 'baby',
    emoji: '🚽',
    titleZh: '巧虎 22 月龄专场：我去上厕所',
    titleSub: '巧虎月龄版 · 22月龄合集（如厕认知启蒙）',
    ageTag: '如厕启蒙',
    durationHint: '月龄合集（建议定时10分）',
    benefit: '为接下来如厕训练提前种草！让宝宝看巧虎坐小马桶，消除对小马桶的陌生感。',
    phrases: [
      { jp: 'トイレいこう', kana: 'といれいこう', zh: '去上厕所吧' },
      { jp: 'できたよ', kana: 'できたよ', zh: '拉出来啦' },
      { jp: 'すごいね', kana: 'すごいね', zh: '真厉害呀' },
    ],
  },

  /* ===================== 🪥 生活好习惯（短小精悍 1–5 分钟） ===================== */
  {
    id: 'bili-habit-rinse',
    platform: 'bilibili',
    videoId: 'BV1Q6Hcz8EUe',
    cid: 32709216519,
    coverUrl: 'https://i0.hdslb.com/bfs/archive/fbe8ce18448955b64ed46817d099d8fbd747fdd3.jpg',
    cat: 'habit',
    emoji: '💧',
    titleZh: '巧虎好习惯：饭后漱漱口',
    titleSub: '巧虎早教【好习惯与社交】09 · 超短护眼版',
    ageTag: '护眼短片',
    durationHint: '约 1 分 30 秒',
    benefit: '饭后 1 分半小短片，教宝宝咕噜咕噜漱口、保护小乳牙，看完马上实操不粘屏！',
    phrases: [
      { jp: 'ぶくぶくぺっ', kana: 'ぶくぶくぺっ', zh: '咕噜咕噜吐出来' },
      { jp: 'きれいになった', kana: 'きれいになった', zh: '干净啦' },
      { jp: 'おいしいね', kana: 'おいしいね', zh: '真好吃' },
    ],
  },
  {
    id: 'bili-habit-wash',
    platform: 'bilibili',
    videoId: 'BV1h24y1377h',
    cid: 1037005521,
    coverUrl: 'https://i0.hdslb.com/bfs/archive/87183edf79087f0a3442afd8d276d5fab60127d8.jpg',
    cat: 'habit',
    emoji: '🧼',
    titleZh: '饭前回家必看：洗手歌',
    titleSub: '经典低幼生活习惯儿歌 · 超短护眼版',
    ageTag: '护眼短片',
    durationHint: '约 1 分 33 秒',
    benefit: '节奏轻快、动作清晰，回家和饭前放一遍，宝宝就会主动伸出小手搓泡泡。',
    phrases: [
      { jp: 'おてて洗おう', kana: 'おててあらおう', zh: '来洗小手吧' },
      { jp: 'ゴシゴシ', kana: 'ごしごし', zh: '搓一搓' },
      { jp: 'あわあわ', kana: 'あわあわ', zh: '泡泡好多呀' },
    ],
  },
  {
    id: 'bili-habit-floorfood',
    platform: 'bilibili',
    videoId: 'BV17rWgzBEy7',
    cid: 32477939618,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/f07bc148a9f27e0b5c415692ba9f75e0a65f9d12.jpg',
    cat: 'habit',
    emoji: '🍓',
    titleZh: '巧虎好习惯：掉在地上的食物不能吃',
    titleSub: '巧虎早教【好习惯与社交】07 · 卫生安全',
    ageTag: '卫生安全',
    durationHint: '约 1 分 45 秒',
    benefit: '18 个月宝宝经常捡地上碎屑往嘴里塞！用巧虎生动演示“地上有小细菌”，比大人反复说管用。',
    phrases: [
      { jp: 'だめだよ', kana: 'だめだよ', zh: '不可以哦' },
      { jp: 'バイキン', kana: 'ばいきん', zh: '小细菌' },
      { jp: 'あぶないよ', kana: 'あぶないよ', zh: '危险哦' },
    ],
  },
  {
    id: 'bili-habit-bath',
    platform: 'bilibili',
    videoId: 'BV1RwpezbEAB',
    cid: 32461622093,
    coverUrl: 'https://i0.hdslb.com/bfs/archive/77e5e36f68657a7c83d137d96a580ca3940055ec.jpg',
    cat: 'habit',
    emoji: '🛁',
    titleZh: '巧虎好习惯：洗澡真开心',
    titleSub: '巧虎早教【好习惯与社交】42 · 爱上洗澡',
    ageTag: '护眼短片',
    durationHint: '约 2 分 30 秒',
    benefit: '如果宝宝偶尔抗拒洗头洗澡，洗澡前看这 2 分钟短片，和巧虎一起玩泡泡、冲水变香香！',
    phrases: [
      { jp: 'おふろに入ろう', kana: 'おふろにはいろう', zh: '来洗澡吧' },
      { jp: 'あったかいね', kana: 'あったかいね', zh: '暖暖的呀' },
      { jp: 'さっぱり', kana: 'さっぱり', zh: '好清爽！' },
    ],
  },
  {
    id: 'bili-habit-sleep',
    platform: 'bilibili',
    videoId: 'BV18s1rBjEG7',
    cid: 33687079988,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/d71a1218e110f7feabe272fe8f46f8ffdf6f6bff.jpg',
    cat: 'habit',
    emoji: '🌙',
    titleZh: '巧虎好习惯：早睡早起不赖床',
    titleSub: '巧虎生活作息启蒙 · 规律睡眠',
    ageTag: '作息引导',
    durationHint: '约 4 分钟',
    benefit: '建立“天黑睡觉、天亮起床”的生物钟概念，适合白天或晚饭后给宝宝做心理铺垫。',
    phrases: [
      { jp: 'おやすみ', kana: 'おやすみ', zh: '晚安' },
      { jp: 'ねんねしよう', kana: 'ねんねしよう', zh: '睡觉觉吧' },
      { jp: 'おはよう', kana: 'おはよう', zh: '早上好' },
    ],
  },
  {
    id: 'bili-habit-walk',
    platform: 'bilibili',
    videoId: 'BV1jPnvzFEau',
    cid: 32479249931,
    coverUrl: 'https://i2.hdslb.com/bfs/archive/66833ad3f2655ddc9dff9ee9615a520a3d99f8c6.jpg',
    cat: 'habit',
    emoji: '👟',
    titleZh: '巧虎好习惯：不要抱，自己走',
    titleSub: '巧虎早教【好习惯与社交】05 · 独立行走',
    ageTag: '大运动成长',
    durationHint: '约 4 分 54 秒',
    benefit: '18 个月刚走稳却总爱求抱抱？看看巧虎怎么迈开小脚丫自己勇敢走路，外出散步超管用！',
    phrases: [
      { jp: 'あるこう', kana: 'あるこう', zh: '一起走吧' },
      { jp: 'てをつなごう', kana: 'てをつなごう', zh: '牵牵小手' },
      { jp: 'がんばったね', kana: 'がんばったね', zh: '真努力呀' },
    ],
  },

  /* ===================== 🎵 儿歌律动与社交 ===================== */
  {
    id: 'bili-song-share',
    platform: 'bilibili',
    videoId: 'BV1Vi3WzKEXs',
    cid: 30803034287,
    coverUrl: 'https://i0.hdslb.com/bfs/archive/3435779104edff36da0424cf25fdc39c121863d9.jpg',
    cat: 'song',
    emoji: '🤝',
    titleZh: '巧虎社交：一起玩，宝宝懂分享',
    titleSub: '只有一块饼干怎么办？巧虎示范分享快乐',
    ageTag: '护眼短片',
    durationHint: '约 1 分 54 秒',
    benefit: '二胎家庭特别实用！教妹妹怎么和 7 岁哥哥、小区小朋友一起分享零食和玩具。',
    phrases: [
      { jp: 'いっしょに遊ぼう', kana: 'いっしょにあそぼう', zh: '一起玩吧' },
      { jp: 'どうぞ', kana: 'どうぞ', zh: '给你吃' },
      { jp: 'うれしいね', kana: 'うれしいね', zh: '真开心呀' },
    ],
  },
  {
    id: 'bili-song-toys',
    platform: 'bilibili',
    videoId: 'BV1Aun1zqEsi',
    cid: 32720290268,
    coverUrl: 'https://i2.hdslb.com/bfs/archive/78cc8e6c25ac0bba8852b5cfc51aaff9926a2508.jpg',
    cat: 'song',
    emoji: '🧸',
    titleZh: '巧虎好习惯：我会珍惜玩具',
    titleSub: '巧虎早教【好习惯与社交】34 · 爱护与收纳',
    ageTag: '收纳习惯',
    durationHint: '约 4 分 34 秒',
    benefit: '教宝宝轻轻放玩具、玩完把玩具送回“家”，培养秩序感和爱护物品意识。',
    phrases: [
      { jp: 'ないないしよう', kana: 'ないないしよう', zh: '把玩具收起来吧' },
      { jp: 'たいせつにね', kana: 'たいせつにね', zh: '要爱惜哦' },
      { jp: 'えらいね', kana: 'えらいね', zh: '真乖真棒' },
    ],
  },
  {
    id: 'bili-song-animaldance',
    platform: 'bilibili',
    videoId: 'BV1aN411a7QP',
    cid: 1210534116,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/2533a67cfe69b666c7ccc17d2374dd75b7f30d16.jpg',
    cat: 'song',
    emoji: '💃',
    titleZh: '亲子律动：《动物模仿操》',
    titleSub: '48万+播放热门幼儿律动 · 边看边跳',
    ageTag: '大运动律动',
    durationHint: '约 2 分 58 秒',
    benefit: '家长拉着宝宝的小手一起模仿小兔子跳、小鸟飞，3 分钟就能开心放电、练全身协调！',
    phrases: [
      { jp: 'ジャンプ', kana: 'じゃんぷ', zh: '跳一跳' },
      { jp: 'うさぎさん', kana: 'うさぎさん', zh: '小兔子' },
      { jp: 'パチパチ', kana: 'ぱちぱち', zh: '拍拍手' },
    ],
  },

  /* ===================== 🐾 认知与语言科普 ===================== */
  {
    id: 'bili-sci-firstwords',
    platform: 'bilibili',
    videoId: 'BV1MXFHz4EKH',
    cid: 35884960267,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/e9ed08fff7d4c33540e5cec1c9f7f333f6cbe297.jpg',
    cat: 'science',
    emoji: '🗣️',
    titleZh: '18 个月开口神器：宝宝第一个词（慢速口型）',
    titleSub: '发音 + 手势 + 儿歌启蒙 · 中文版 Ms. Rachel',
    ageTag: '语言爆发期',
    durationHint: '分次看（建议定时5-10分）',
    benefit: '35 万+高口碑真人慢速口型与婴儿手势启蒙！专门帮助 1 岁半宝宝理解词义并主动开口学说话。',
    phrases: [
      { jp: 'もう一回', kana: 'もういっかい', zh: '再来一次' },
      { jp: 'ちょうだい', kana: 'ちょうだい', zh: '给我呀' },
      { jp: 'みてみて', kana: 'みてみて', zh: '快看快看' },
    ],
  },
  {
    id: 'bili-sci-peekaboo',
    platform: 'bilibili',
    videoId: 'BV1VM411Y766',
    cid: 1000184740,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/24211ed91d47a304d335d6f5d9e4fdcae1796206.jpg',
    cat: 'science',
    emoji: '🙈',
    titleZh: '躲猫猫捉迷藏（客体永久性启蒙）',
    titleSub: '经典低幼互动儿歌 · 超短护眼版',
    ageTag: '0-2岁必看',
    durationHint: '约 1 分 18 秒',
    benefit: '1 分多钟短片，引导宝宝观察谁藏起来了、在哪里找到，是 18 个月最经典的早期逻辑游戏。',
    phrases: [
      { jp: 'いないいないばあ', kana: 'いないいないばあ', zh: '躲猫猫！' },
      { jp: 'どこかな', kana: 'どこかな', zh: '在哪里呀？' },
      { jp: 'みつけた', kana: 'みつけた', zh: '找到啦！' },
    ],
  },
  {
    id: 'bili-sci-animals',
    platform: 'bilibili',
    videoId: 'BV1uD42157J5',
    cid: 1482645102,
    coverUrl: 'https://i0.hdslb.com/bfs/archive/152787ac4f2fd1624957d4084740d6bfc417cc07.jpg',
    cat: 'science',
    emoji: '🦓',
    titleZh: '动物科普：动物的新衣服',
    titleSub: '认识动物花纹与外形特征 · 护眼短片',
    ageTag: '动物科普',
    durationHint: '约 1 分 57 秒',
    benefit: '通过斑马条纹、长颈鹿斑点等趣味细节帮宝宝建立观察力，看完可以和绘本动物做配对！',
    phrases: [
      { jp: 'だれかな', kana: 'だれかな', zh: '这是谁呀？' },
      { jp: 'おおきいね', kana: 'おおきいね', zh: '好大呀' },
      { jp: 'かわいいね', kana: 'かわいいね', zh: '好可爱呀' },
    ],
  },
  {
    id: 'bili-sci-colors',
    platform: 'bilibili',
    videoId: 'BV1Au4y147Go',
    cid: 1292246101,
    coverUrl: 'https://i1.hdslb.com/bfs/archive/0e46a22cd9ecf86cd3180e4e736afd5b21f1d34e.jpg',
    cat: 'science',
    emoji: '🌈',
    titleZh: '颜色认知启蒙（高清慢节奏）',
    titleSub: '红黄蓝绿基础颜色分类 · 视觉启蒙',
    ageTag: '颜色认知',
    durationHint: '分次看（建议定时5-10分）',
    benefit: '用常见生活物品和玩具教宝宝分辨红、黄、蓝、绿，陪看时可以顺手找家里同颜色的小物件。',
    phrases: [
      { jp: 'あか', kana: 'あか', zh: '红色' },
      { jp: 'あお', kana: 'あお', zh: '蓝色' },
      { jp: 'きいろ', kana: 'きいろ', zh: '黄色' },
    ],
  },
];

/**
 * 🇯🇵 海外/日本线路：全部精选自 Benesse 官方「しまじろうチャンネル（YouTube）」公开可嵌入片源
 * （在日本或海外网络下可直连流畅观看；中国大陆网络请默认使用上方的「🇨🇳 国内直连 · B站」）
 */
export const YOUTUBE_VIDEOS: ShimajiroVideo[] = [
  /* ===================== 🍼 1-2岁宝宝专场 ===================== */
  {
    id: 'sj-baby-onomatopoeia',
    platform: 'youtube',
    videoId: 'uOv96co4wJg',
    cat: 'baby',
    emoji: '🎶',
    titleZh: '宝宝最爱：拟声词启蒙儿歌',
    titleSub: '【5分】赤ちゃんよろこぶ♪うたまとめ｜0歳1歳2歳｜オノマトペ',
    ageTag: '0–2岁首选',
    durationHint: '约 5 分钟',
    benefit: '通过温和重复的日语拟声词与节奏刺激听觉和早期开口模仿，单次 5 分钟刚刚好护眼。',
    phrases: [
      { jp: 'たのしいね', kana: 'たのしいね', zh: '真好玩呀' },
      { jp: 'もう一回', kana: 'もういっかい', zh: '再来一次' },
      { jp: 'パチパチ', kana: 'ぱちぱち', zh: '拍拍手' },
    ],
  },
  {
    id: 'sj-baby-peekaboo',
    platform: 'youtube',
    videoId: '97r3h5tiCn4',
    cat: 'baby',
    emoji: '🙈',
    titleZh: '和巧虎玩躲猫猫（いないいないばあ）',
    titleSub: 'しまじろうとあそぼ✈ 赤ちゃんよろこぶ☆うたアニメ｜いないいないばあ',
    ageTag: '0–2岁首选',
    durationHint: '短片合集',
    benefit: '训练 1 岁半宝宝的「客体永久性」与期待感，爸爸可以边看边用手遮脸一起玩躲猫猫。',
    phrases: [
      { jp: 'いないいないばあ', kana: 'いないいないばあ', zh: '躲猫猫！' },
      { jp: 'どこかな', kana: 'どこかな', zh: '在哪里呀？' },
      { jp: 'いたいた', kana: 'いたいた', zh: '找到啦！' },
    ],
  },
  {
    id: 'sj-baby-smile',
    platform: 'youtube',
    videoId: 'u-OLW4YEc1o',
    cat: 'baby',
    emoji: '🌞',
    titleZh: '让宝宝咯咯笑的律动儿歌',
    titleSub: '【5分】赤ちゃんわらう🌞うたまとめ｜0歳1歳2歳｜オノマトペ',
    ageTag: '0–2岁首选',
    durationHint: '约 5 分钟',
    benefit: '轻快不刺耳的 5 分钟小短片，激发笑声与亲子肢体互动，适合情绪安抚和午后亲子时光。',
    phrases: [
      { jp: 'にこにこ', kana: 'にこにこ', zh: '笑眯眯' },
      { jp: 'いっしょに', kana: 'いっしょに', zh: '一起玩吧' },
      { jp: 'すごいね', kana: 'すごいね', zh: '真棒呀' },
    ],
  },
  {
    id: 'sj-baby-cooking',
    platform: 'youtube',
    videoId: '2WLJbIl0cyI',
    cat: 'baby',
    emoji: '🍳',
    titleZh: '和巧虎一起过家家做饭',
    titleSub: '【9分】しまじろうとおりょうりをしよう！｜おままごと｜1・2歳向け',
    ageTag: '1–2岁推荐',
    durationHint: '约 9 分钟',
    benefit: '〈こどもちゃれんじぷち〉1-2 岁专属启蒙！通过做饭过家家认识食材、动作与模仿力。',
    phrases: [
      { jp: 'トントン', kana: 'とんとん', zh: '咚咚切菜' },
      { jp: 'まぜまぜ', kana: 'まぜまぜ', zh: '搅一搅拌一拌' },
      { jp: 'おいしいね', kana: 'おいしいね', zh: '真好吃呀' },
    ],
  },
  {
    id: 'sj-baby-apple',
    platform: 'youtube',
    videoId: 'LP1gPWjKrYE',
    cat: 'baby',
    emoji: '🍎',
    titleZh: '红苹果捉迷藏启蒙动画',
    titleSub: 'しまじろうとあそぼ🍎 赤ちゃん喜ぶ🎶うたアニメ｜かくれんぼ',
    ageTag: '0–2岁首选',
    durationHint: '短片合集',
    benefit: '结合水果认知与捉迷藏视觉追踪，锻炼 18 个月宝宝的观察力与专注力。',
    phrases: [
      { jp: 'りんご', kana: 'りんご', zh: '苹果' },
      { jp: 'あかいね', kana: 'あかいね', zh: '红红的呀' },
      { jp: 'みつけた', kana: 'みつけた', zh: '找到啦！' },
    ],
  },

  /* ===================== 🪥 生活习惯 ===================== */
  {
    id: 'sj-habit-brush',
    platform: 'youtube',
    videoId: 'Ixc4ajY2HJw',
    cat: 'habit',
    emoji: '🪥',
    titleZh: '和巧虎一起刷牙歌（シャカシャカ）',
    titleSub: 'はみがきのうた｜しまじろうと一緒にしゃかしゃかぴっかり！',
    ageTag: '生活习惯',
    durationHint: '单曲短片',
    benefit: '解决 1 岁半抗拒刷牙神器！看巧虎张大嘴「あーん」和「シャカシャカ」，宝宝会主动配合刷牙。',
    phrases: [
      { jp: 'あーんして', kana: 'あーんして', zh: '张大嘴“啊——”' },
      { jp: 'シャカシャカ', kana: 'しゃかしゃか', zh: '刷呀刷呀' },
      { jp: 'ピカピカ', kana: 'ぴかぴか', zh: '亮晶晶啦！' },
    ],
  },
  {
    id: 'sj-habit-wash',
    platform: 'youtube',
    videoId: 'Wq17nRKqyqs',
    cat: 'habit',
    emoji: '🧼',
    titleZh: '一起来洗手（Wash Your Hands）',
    titleSub: '【童謡】手洗いやってみよう！Wash Your Hands Song',
    ageTag: '生活习惯',
    durationHint: '单曲短片',
    benefit: '回家和饭前播放！用泡沫和搓手动作引导宝宝爱上洗手，建立卫生好习惯。',
    phrases: [
      { jp: 'おてて洗おう', kana: 'おててあらおう', zh: '来洗小手吧' },
      { jp: 'ゴシゴシ', kana: 'ごしごし', zh: '搓一搓' },
      { jp: 'きれいになった', kana: 'きれいになった', zh: '洗干净啦' },
    ],
  },
  {
    id: 'sj-habit-eat',
    platform: 'youtube',
    videoId: 'po1KcegO8I8',
    cat: 'habit',
    emoji: '🍙',
    titleZh: '吃饭时间到！乖乖坐好大口吃',
    titleSub: '【15分歌まとめ】ごはんの時間だ★ちゃんと座って食べようね',
    ageTag: '饮食习惯',
    durationHint: '精选歌单（建议定时 5-10 分）',
    benefit: '围绕好好坐餐椅、大口咀嚼、说「いただきます」的食育儿歌合集，可配合护眼定时器分次看。',
    phrases: [
      { jp: 'いただきます', kana: 'いただきます', zh: '我开动啦' },
      { jp: 'モグモグ', kana: 'もぐもぐ', zh: '嚼一嚼' },
      { jp: 'ごちそうさま', kana: 'ごちそうさま', zh: '我吃饱啦' },
    ],
  },
  {
    id: 'sj-habit-routine',
    platform: 'youtube',
    videoId: 'gYbhk2CmOz4',
    cat: 'habit',
    emoji: '👕',
    titleZh: '0–2 岁穿衣与生活小规矩',
    titleSub: '【10分歌まとめ】0歳・1歳・2歳｜ルール・生活習慣｜着替え',
    ageTag: '0–2岁专享',
    durationHint: '约 10 分钟',
    benefit: '专为 0–2 岁制作的穿衣、问好、日常小规矩儿歌动画，帮助宝宝建立生活秩序感。',
    phrases: [
      { jp: 'おきがえしよう', kana: 'おきがえしよう', zh: '来换衣服吧' },
      { jp: 'できたね', kana: 'できたね', zh: '做到啦！' },
      { jp: 'ありがとう', kana: 'ありがとう', zh: '谢谢' },
    ],
  },

  /* ===================== 🎵 儿歌律动 ===================== */
  {
    id: 'sj-song-jamjam',
    platform: 'youtube',
    videoId: 'lZRNUvDOzmY',
    cat: 'song',
    emoji: '💃',
    titleZh: '巧虎招牌体操《ハッピー・ジャムジャム》',
    titleSub: 'ハッピー・ジャムジャム｜しまじろうコンサート連動曲',
    ageTag: '必看经典',
    durationHint: '单曲舞蹈',
    benefit: '日本小朋友几乎都会跳的国民体操！锻炼 18 个月宝宝的大运动协调、拍手与原地摇摆。',
    phrases: [
      { jp: 'いっしょに踊ろう', kana: 'いっしょにおどろう', zh: '一起来跳舞吧' },
      { jp: 'ジャンプ', kana: 'じゃんぷ', zh: '跳一跳' },
      { jp: 'ばんざい', kana: 'ばんざい', zh: '举高高万岁' },
    ],
  },
  {
    id: 'sj-song-jamjam10',
    platform: 'youtube',
    videoId: 'IIbSO0HCqs0',
    cat: 'song',
    emoji: '🎉',
    titleZh: '《ハッピー・ジャムジャム》动画 10 周年版',
    titleSub: 'テレビ番組「しまじろうのわお！」ハッピー・ジャムジャム～10周年バージョン～',
    ageTag: '亲子律动',
    durationHint: '单曲动画',
    benefit: '色彩明快温暖的电视动画版片尾舞，巧虎、琪琪、桃乐比、妙妙一起互动，哥哥妹妹都能一起跳。',
    phrases: [
      { jp: 'しまじろう', kana: 'しまじろう', zh: '巧虎' },
      { jp: 'てをたたこう', kana: 'てをたたこう', zh: '拍拍小手' },
      { jp: 'じょうずだね', kana: 'じょうずだね', zh: '跳得真好呀' },
    ],
  },
  {
    id: 'sj-song-medley',
    platform: 'youtube',
    videoId: 'Z6IQTDbInQs',
    cat: 'song',
    emoji: '🌟',
    titleZh: '巧虎人气歌舞串烧合集',
    titleSub: '【しまじろう】ハッピー・ジャムジャム｜すてきなワンダーランド｜人気のうた＆ダンスメドレー',
    ageTag: '音乐启蒙',
    durationHint: '歌舞串烧',
    benefit: '多首高人气节奏儿歌串烧，雨天在家放电或做背景音乐磨耳朵都很棒。',
    phrases: [
      { jp: 'うたおう', kana: 'うたおう', zh: '唱歌吧' },
      { jp: 'バイバイ', kana: 'ばいばい', zh: '拜拜' },
      { jp: 'またね', kana: 'またね', zh: '待会儿见' },
    ],
  },

  /* ===================== 🐾 动物与颜色科普 ===================== */
  {
    id: 'sj-sci-fluffy',
    platform: 'youtube',
    videoId: 'JdSsbFCSHRI',
    cat: 'science',
    emoji: '🐾',
    titleZh: '毛茸茸动物大集合！猜猜是谁？',
    titleSub: 'もふもふ動物大集合☆この動物はだれかな？｜しまじろうのわお！ミニ',
    ageTag: '动物科普',
    durationHint: '迷你科普',
    benefit: '通过真实可爱的动物特征猜名字，最贴合 18 个月宝宝的早期自然科普启蒙！',
    phrases: [
      { jp: 'だれかな', kana: 'だれかな', zh: '这是谁呀？' },
      { jp: 'もふもふ', kana: 'もふもふ', zh: '毛茸茸的' },
      { jp: 'かわいいね', kana: 'かわいいね', zh: '好可爱呀' },
    ],
  },
  {
    id: 'sj-sci-iroppi',
    platform: 'youtube',
    videoId: 'U95ijHzvCkk',
    cat: 'science',
    emoji: '🎨',
    titleZh: '巧虎与颜色小精灵（いろっぴ）',
    titleSub: '「しまじろうと いろっぴ」1・2・3歳向け（こどもちゃれんじぷち）',
    ageTag: '1–3岁颜色',
    durationHint: '经典启蒙',
    benefit: '日本巧虎早教王牌角色「いろっぴ」！用拟人化红黄蓝小精灵让宝宝秒懂基本颜色。',
    phrases: [
      { jp: 'あか', kana: 'あか', zh: '红色' },
      { jp: 'あお', kana: 'あお', zh: '蓝色' },
      { jp: 'きいろ', kana: 'きいろ', zh: '黄色' },
    ],
  },
  {
    id: 'sj-sci-colorsong',
    platform: 'youtube',
    videoId: 'rL-669mDKVk',
    cat: 'science',
    emoji: '🌈',
    titleZh: '你最喜欢什么颜色？（颜色认知歌）',
    titleSub: 'どの色がすき？ | 色を学ぶ | 色のうた | 子ども向け童謡詰め合わせ',
    ageTag: '颜色启蒙',
    durationHint: '颜色歌单',
    benefit: '把日常物品（苹果、香蕉、天空）和颜色绑定记忆，帮宝宝建立颜色分类概念。',
    phrases: [
      { jp: 'どの色がすき', kana: 'どのいろがすき', zh: '喜欢哪种颜色？' },
      { jp: 'みどり', kana: 'みどり', zh: '绿色' },
      { jp: 'ぴんく', kana: 'ぴんく', zh: '粉色' },
    ],
  },
  {
    id: 'sj-sci-nature',
    platform: 'youtube',
    videoId: 't-mqVaEkbSA',
    cat: 'science',
    emoji: '🦁',
    titleZh: '去大自然找小动物！（自然科普歌）',
    titleSub: '【17分歌まとめ】大自然へ！どうぶつを探しにいこう！ | 自然・科学 | 知育',
    ageTag: '自然科普',
    durationHint: '精选歌单（建议定时 5-10 分）',
    benefit: '认识大自然里的小动物名字、叫声与生活环境，陪看时可以指着动物让宝宝学叫声。',
    phrases: [
      { jp: 'おおきいね', kana: 'おおきいね', zh: '好大呀' },
      { jp: 'ちいさいね', kana: 'ちいさいね', zh: '好小呀' },
      { jp: 'みてみて', kana: 'みてみて', zh: '快看快看！' },
    ],
  },
];

/** 自动识别 B站（BV号/链接）或 YouTube（ID/链接） */
export function parseVideoInput(
  input: string,
): { platform: VideoPlatform; videoId: string } | null {
  const s = input.trim();
  if (!s) return null;

  // 1) B站 BV 号（直接粘贴 BV 号、bilibili.com/video/BV... 或 player.bilibili.com/...bvid=BV...）
  const bvMatch = s.match(/BV[0-9A-Za-z]{10}/);
  if (bvMatch) {
    return { platform: 'bilibili', videoId: bvMatch[0] };
  }

  // 2) YouTube 11 位 ID 或常见链接
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) {
    return { platform: 'youtube', videoId: s };
  }
  try {
    const u = new URL(s.startsWith('http') ? s : `https://${s}`);
    if (u.hostname.includes('youtu.be')) {
      const seg = u.pathname.replace(/^\/+/, '').split('/')[0];
      if (/^[A-Za-z0-9_-]{11}$/.test(seg)) {
        return { platform: 'youtube', videoId: seg };
      }
    }
    if (u.hostname.includes('youtube.com') || u.hostname.includes('youtube-nocookie.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) {
        return { platform: 'youtube', videoId: v };
      }
      const parts = u.pathname.split('/').filter(Boolean);
      const idx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (idx >= 0 && parts[idx + 1] && /^[A-Za-z0-9_-]{11}$/.test(parts[idx + 1])) {
        return { platform: 'youtube', videoId: parts[idx + 1] };
      }
    }
  } catch {
    // ignore invalid URL
  }
  return null;
}

export function getEmbedUrl(v: ShimajiroVideo): string {
  if (v.platform === 'bilibili') {
    const cidPart = v.cid ? `&cid=${v.cid}` : '';
    return `https://player.bilibili.com/player.html?bvid=${v.videoId}${cidPart}&page=1&danmaku=0&high_quality=1&autoplay=0`;
  }
  return `https://www.youtube-nocookie.com/embed/${v.videoId}?rel=0&modestbranding=1&playsinline=1&hl=ja&autoplay=1`;
}

export function getWatchUrl(v: ShimajiroVideo): string {
  if (v.platform === 'bilibili') {
    return `https://www.bilibili.com/video/${v.videoId}`;
  }
  return `https://www.youtube.com/watch?v=${v.videoId}`;
}

export function getCoverUrl(v: ShimajiroVideo): string | null {
  if (v.coverUrl) return v.coverUrl;
  if (v.platform === 'youtube') {
    return `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`;
  }
  return null;
}
