export type ShimajiroCategory = 'baby' | 'habit' | 'song' | 'science';

export interface WatchPhrase {
  jp: string;
  kana: string;
  zh: string;
}

export interface ShimajiroVideo {
  id: string;
  videoId: string;
  cat: ShimajiroCategory;
  emoji: string;
  titleZh: string;
  titleJa: string;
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
  { id: 'science', emoji: '🐾', label: '动物颜色' },
  { id: 'custom', emoji: '⭐', label: '家长收藏' },
];

/**
 * 全部精选自 Benesse 官方「しまじろうチャンネル（YouTube）」公开可嵌入片源，
 * 专为 18 个月左右低幼宝宝筛选（慢节奏、生活习惯、拟声词、动物与颜色认知）。
 */
export const SHIMAJIRO_VIDEOS: ShimajiroVideo[] = [
  /* ===================== 🍼 1-2岁宝宝专场 ===================== */
  {
    id: 'sj-baby-onomatopoeia',
    videoId: 'uOv96co4wJg',
    cat: 'baby',
    emoji: '🎶',
    titleZh: '宝宝最爱：拟声词启蒙儿歌',
    titleJa: '【5分】赤ちゃんよろこぶ♪うたまとめ｜0歳1歳2歳｜オノマトペ',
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
    videoId: '97r3h5tiCn4',
    cat: 'baby',
    emoji: '🙈',
    titleZh: '和巧虎玩躲猫猫（いないいないばあ）',
    titleJa: 'しまじろうとあそぼ✈ 赤ちゃんよろこぶ☆うたアニメ｜いないいないばあ',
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
    videoId: 'u-OLW4YEc1o',
    cat: 'baby',
    emoji: '🌞',
    titleZh: '让宝宝咯咯笑的律动儿歌',
    titleJa: '【5分】赤ちゃんわらう🌞うたまとめ｜0歳1歳2歳｜オノマトペ',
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
    videoId: '2WLJbIl0cyI',
    cat: 'baby',
    emoji: '🍳',
    titleZh: '和巧虎一起过家家做饭',
    titleJa: '【9分】しまじろうとおりょうりをしよう！｜おままごと｜1・2歳向け',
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
    videoId: 'LP1gPWjKrYE',
    cat: 'baby',
    emoji: '🍎',
    titleZh: '红苹果捉迷藏启蒙动画',
    titleJa: 'しまじろうとあそぼ🍎 赤ちゃん喜ぶ🎶うたアニメ｜かくれんぼ',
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
    videoId: 'Ixc4ajY2HJw',
    cat: 'habit',
    emoji: '🪥',
    titleZh: '和巧虎一起刷牙歌（シャカシャカ）',
    titleJa: 'はみがきのうた｜しまじろうと一緒にしゃかしゃかぴっかり！',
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
    videoId: 'Wq17nRKqyqs',
    cat: 'habit',
    emoji: '🧼',
    titleZh: '一起来洗手（Wash Your Hands）',
    titleJa: '【童謡】手洗いやってみよう！Wash Your Hands Song',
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
    videoId: 'po1KcegO8I8',
    cat: 'habit',
    emoji: '🍙',
    titleZh: '吃饭时间到！乖乖坐好大口吃',
    titleJa: '【15分歌まとめ】ごはんの時間だ★ちゃんと座って食べようね',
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
    videoId: 'gYbhk2CmOz4',
    cat: 'habit',
    emoji: '👕',
    titleZh: '0–2 岁穿衣与生活小规矩',
    titleJa: '【10分歌まとめ】0歳・1歳・2歳｜ルール・生活習慣｜着替え',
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
    videoId: 'lZRNUvDOzmY',
    cat: 'song',
    emoji: '💃',
    titleZh: '巧虎招牌体操《ハッピー・ジャムジャム》',
    titleJa: 'ハッピー・ジャムジャム｜しまじろうコンサート連動曲',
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
    videoId: 'IIbSO0HCqs0',
    cat: 'song',
    emoji: '🎉',
    titleZh: '《ハッピー・ジャムジャム》动画 10 周年版',
    titleJa: 'テレビ番組「しまじろうのわお！」ハッピー・ジャムジャム～10周年バージョン～',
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
    videoId: 'Z6IQTDbInQs',
    cat: 'song',
    emoji: '🌟',
    titleZh: '巧虎人气歌舞串烧合集',
    titleJa: '【しまじろう】ハッピー・ジャムジャム｜すてきなワンダーランド｜人気のうた＆ダンスメドレー',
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
    videoId: 'JdSsbFCSHRI',
    cat: 'science',
    emoji: '🐾',
    titleZh: '毛茸茸动物大集合！猜猜是谁？',
    titleJa: 'もふもふ動物大集合☆この動物はだれかな？｜しまじろうのわお！ミニ',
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
    videoId: 'U95ijHzvCkk',
    cat: 'science',
    emoji: '🎨',
    titleZh: '巧虎与颜色小精灵（いろっぴ）',
    titleJa: '「しまじろうと いろっぴ」1・2・3歳向け（こどもちゃれんじぷち）',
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
    videoId: 'rL-669mDKVk',
    cat: 'science',
    emoji: '🌈',
    titleZh: '你最喜欢什么颜色？（颜色认知歌）',
    titleJa: 'どの色がすき？ | 色を学ぶ | 色のうた | 子ども向け童謡詰め合わせ',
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
    videoId: 't-mqVaEkbSA',
    cat: 'science',
    emoji: '🦁',
    titleZh: '去大自然找小动物！（自然科普歌）',
    titleJa: '【17分歌まとめ】大自然へ！どうぶつを探しにいこう！ | 自然・科学 | 知育',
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

/** 从常见 YouTube 链接或纯 ID 中安全提取 11 位视频 ID */
export function extractYoutubeId(input: string): string | null {
  const s = input.trim();
  if (!s) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s.startsWith('http') ? s : `https://${s}`);
    if (u.hostname.includes('youtu.be')) {
      const seg = u.pathname.replace(/^\/+/, '').split('/')[0];
      return /^[A-Za-z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    if (u.hostname.includes('youtube.com') || u.hostname.includes('youtube-nocookie.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      const idx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (idx >= 0 && parts[idx + 1] && /^[A-Za-z0-9_-]{11}$/.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
  } catch {
    // ignore invalid URL
  }
  return null;
}
