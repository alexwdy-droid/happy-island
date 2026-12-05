import { useMemo, useState } from 'react';
import { shuffle } from '../../core/dom';
import { beep, confetti } from '../../core/sfx';
import type { JpLevel } from './jpSrs';

interface ReadItem {
  id: string;
  jp: string;
  kana: string;
  zh: string;
  trap?: boolean;
  tip?: string;
}

interface CounterGroup {
  id: string;
  label: string;
  emoji: string;
  usage: string;
  rule: string;
  items: ReadItem[];
}

interface QuizQuestion {
  id: string;
  category: 'date' | 'counter';
  kindLabel: string;
  prompt: string;
  subPrompt?: string;
  audioJa?: string;
  options: string[];
  answer: string;
  explain: string;
  srsCard: {
    id: string;
    level: JpLevel;
    kind: 'kanji' | 'grammar' | 'sentence';
    jpRuby: string;
    zh: string;
    note: string;
  };
}

export interface JpDateCounterTrainerProps {
  onSpeak: (text: string) => void;
  onStopSpeech: () => void;
  onAddSrs: (item: {
    id: string;
    level: JpLevel;
    kind: 'kanji' | 'grammar' | 'sentence';
    jpRuby: string;
    zh: string;
    note: string;
  }) => void;
  srsIdSet: Set<string>;
}

const MONTHS: ReadItem[] = [
  { id: 'm-1', jp: '1月', kana: 'いちがつ', zh: '一月' },
  { id: 'm-2', jp: '2月', kana: 'にがつ', zh: '二月' },
  { id: 'm-3', jp: '3月', kana: 'さんがつ', zh: '三月' },
  { id: 'm-4', jp: '4月', kana: 'しがつ', zh: '四月', trap: true, tip: '不读 よんがつ，固定读 しがつ！' },
  { id: 'm-5', jp: '5月', kana: 'ごがつ', zh: '五月' },
  { id: 'm-6', jp: '6月', kana: 'ろくがつ', zh: '六月' },
  { id: 'm-7', jp: '7月', kana: 'しちがつ', zh: '七月', trap: true, tip: '不读 なながつ，固定读 しちがつ！' },
  { id: 'm-8', jp: '8月', kana: 'はちがつ', zh: '八月' },
  { id: 'm-9', jp: '9月', kana: 'くがつ', zh: '九月', trap: true, tip: '不读 きゅうがつ，固定读 くがつ！' },
  { id: 'm-10', jp: '10月', kana: 'じゅうがつ', zh: '十月' },
  { id: 'm-11', jp: '11月', kana: 'じゅういちがつ', zh: '十一月' },
  { id: 'm-12', jp: '12月', kana: 'じゅうにがつ', zh: '十二月' },
  { id: 'm-q', jp: '何月', kana: 'なんがつ', zh: '几月' },
];

const WEEKDAYS: ReadItem[] = [
  { id: 'w-1', jp: '月曜日', kana: 'げつようび', zh: '星期一' },
  { id: 'w-2', jp: '火曜日', kana: 'かようび', zh: '星期二' },
  { id: 'w-3', jp: '水曜日', kana: 'すいようび', zh: '星期三' },
  { id: 'w-4', jp: '木曜日', kana: 'もくようび', zh: '星期四' },
  { id: 'w-5', jp: '金曜日', kana: 'きんようび', zh: '星期五' },
  { id: 'w-6', jp: '土曜日', kana: 'どようび', zh: '星期六' },
  { id: 'w-7', jp: '日曜日', kana: 'にちようび', zh: '星期日' },
  { id: 'w-q', jp: '何曜日', kana: 'なんようび', zh: '星期几' },
];

const RELATIVE_TIME: ReadItem[] = [
  { id: 'rt-1', jp: '昨日', kana: 'きのう', zh: '昨天' },
  { id: 'rt-2', jp: '今日', kana: 'きょう', zh: '今天' },
  { id: 'rt-3', jp: '明日', kana: 'あした', zh: '明天', tip: '书面/正式也读 あす' },
  { id: 'rt-4', jp: '明後日', kana: 'あさって', zh: '后天', trap: true, tip: '熟字训特殊读法 あさって' },
  { id: 'rt-5', jp: '先月', kana: 'せんげつ', zh: '上个月' },
  { id: 'rt-6', jp: '今月', kana: 'こんげつ', zh: '这个月' },
  { id: 'rt-7', jp: '来月', kana: 'らいげつ', zh: '下个月' },
  { id: 'rt-8', jp: '今年', kana: 'ことし', zh: '今年', trap: true, tip: '不读 こんねん，读 ことし' },
];

const DAYS_OF_MONTH: ReadItem[] = [
  { id: 'd-1', jp: '1日', kana: 'ついたち', zh: '1号', trap: true, tip: '月首特殊读法 ついたち（1天读 いちにち）' },
  { id: 'd-2', jp: '2日', kana: 'ふつか', zh: '2号 / 2天', trap: true, tip: '固有训读 ふつか' },
  { id: 'd-3', jp: '3日', kana: 'みっか', zh: '3号 / 3天', trap: true, tip: '带促音 みっか' },
  { id: 'd-4', jp: '4日', kana: 'よっか', zh: '4号 / 4天', trap: true, tip: '带促音 よっか（注意与 8日 ようか 区分！）' },
  { id: 'd-5', jp: '5日', kana: 'いつか', zh: '5号 / 5天', trap: true, tip: '固有训读 いつか' },
  { id: 'd-6', jp: '6日', kana: 'むいか', zh: '6号 / 6天', trap: true, tip: '固有训读 むいか' },
  { id: 'd-7', jp: '7日', kana: 'なのか', zh: '7号 / 7天', trap: true, tip: '固有训读 なのか' },
  { id: 'd-8', jp: '8日', kana: 'ようか', zh: '8号 / 8天', trap: true, tip: '长音 ようか（最易与 4日 よっか 混淆！）' },
  { id: 'd-9', jp: '9日', kana: 'ここのか', zh: '9号 / 9天', trap: true, tip: '固有训读 ここのか' },
  { id: 'd-10', jp: '10日', kana: 'とおか', zh: '10号 / 10天', trap: true, tip: '长音 とおか' },
  { id: 'd-11', jp: '11日', kana: 'じゅういちにち', zh: '11号' },
  { id: 'd-12', jp: '12日', kana: 'じゅうににち', zh: '12号' },
  { id: 'd-13', jp: '13日', kana: 'じゅうさんにち', zh: '13号' },
  { id: 'd-14', jp: '14日', kana: 'じゅうよっか', zh: '14号', trap: true, tip: '逢 4 变 よっか → じゅうよっか！' },
  { id: 'd-15', jp: '15日', kana: 'じゅうごにち', zh: '15号' },
  { id: 'd-16', jp: '16日', kana: 'じゅうろくにち', zh: '16号' },
  { id: 'd-17', jp: '17日', kana: 'じゅうしちにち', zh: '17号', tip: '也常读 じゅうななにち' },
  { id: 'd-18', jp: '18日', kana: 'じゅうはちにち', zh: '18号' },
  { id: 'd-19', jp: '19日', kana: 'じゅうくにち', zh: '19号', tip: '也常读 じゅうきゅうにち' },
  { id: 'd-20', jp: '20日', kana: 'はつか', zh: '20号 / 20天', trap: true, tip: '超高频特殊读法 はつか！' },
  { id: 'd-21', jp: '21日', kana: 'にじゅういちにち', zh: '21号' },
  { id: 'd-22', jp: '22日', kana: 'にじゅうににち', zh: '22号' },
  { id: 'd-23', jp: '23日', kana: 'にじゅうさんにち', zh: '23号' },
  { id: 'd-24', jp: '24日', kana: 'にじゅうよっか', zh: '24号', trap: true, tip: '逢 4 变 よっか → にじゅうよっか！' },
  { id: 'd-25', jp: '25日', kana: 'にじゅうごにち', zh: '25号' },
  { id: 'd-26', jp: '26日', kana: 'にじゅうろくにち', zh: '26号' },
  { id: 'd-27', jp: '27日', kana: 'にじゅうしちにち', zh: '27号' },
  { id: 'd-28', jp: '28日', kana: 'にじゅうはちにち', zh: '28号' },
  { id: 'd-29', jp: '29日', kana: 'にじゅうくにち', zh: '29号' },
  { id: 'd-30', jp: '30日', kana: 'さんじゅうにち', zh: '30号' },
  { id: 'd-31', jp: '31日', kana: 'さんじゅういちにち', zh: '31号' },
  { id: 'd-q', jp: '何日', kana: 'なんにち', zh: '几号 / 几天', trap: true, tip: '问几号：今日は何日ですか' },
];

const BASIC_COUNTERS: CounterGroup[] = [
  {
    id: 'tsu',
    label: 'つ（万能个数）',
    emoji: '🍎',
    usage: '水果、箱子、问题、年龄（1-9岁）等几乎所有东西都能用！',
    rule: '1～10 全是日语固有训读，10 是 とお（不加 つ），11 以上改用数字+個。',
    items: [
      { id: 'tsu-1', jp: '一つ', kana: 'ひとつ', zh: '1个', trap: true },
      { id: 'tsu-2', jp: '二つ', kana: 'ふたつ', zh: '2个', trap: true },
      { id: 'tsu-3', jp: '三つ', kana: 'みっつ', zh: '3个', trap: true },
      { id: 'tsu-4', jp: '四つ', kana: 'よっつ', zh: '4个', trap: true },
      { id: 'tsu-5', jp: '五つ', kana: 'いつつ', zh: '5个', trap: true },
      { id: 'tsu-6', jp: '六つ', kana: 'むっつ', zh: '6个', trap: true },
      { id: 'tsu-7', jp: '七つ', kana: 'ななつ', zh: '7个', trap: true },
      { id: 'tsu-8', jp: '八つ', kana: 'やっつ', zh: '8个', trap: true },
      { id: 'tsu-9', jp: '九つ', kana: 'ここのつ', zh: '9个', trap: true },
      { id: 'tsu-10', jp: '十', kana: 'とお', zh: '10个', trap: true, tip: '注意 10 后面没有 つ！' },
      { id: 'tsu-q', jp: 'いくつ', kana: 'いくつ', zh: '几个 / 几岁' },
    ],
  },
  {
    id: 'nin',
    label: '人（人数）',
    emoji: '👨‍👩‍👧‍👦',
    usage: '餐厅报人数、家人/同事数量。',
    rule: '重点记 1人(ひとり)、2人(ふたり)、4人(よにん，不读よんにん)！',
    items: [
      { id: 'nin-1', jp: '1人', kana: 'ひとり', zh: '1个人', trap: true, tip: '不读 いちにん，读 ひとり！' },
      { id: 'nin-2', jp: '2人', kana: 'ふたり', zh: '2个人', trap: true, tip: '不读 ににん，读 ふたり！' },
      { id: 'nin-3', jp: '3人', kana: 'さんにん', zh: '3个人' },
      { id: 'nin-4', jp: '4人', kana: 'よにん', zh: '4个人', trap: true, tip: '省掉 ん，读 よにん！' },
      { id: 'nin-5', jp: '5人', kana: 'ごにん', zh: '5个人' },
      { id: 'nin-6', jp: '6人', kana: 'ろくにん', zh: '6个人' },
      { id: 'nin-7', jp: '7人', kana: 'ななにん', zh: '7个人', tip: '也可读 しちにん' },
      { id: 'nin-8', jp: '8人', kana: 'はちにん', zh: '8个人' },
      { id: 'nin-9', jp: '9人', kana: 'きゅうにん', zh: '9个人' },
      { id: 'nin-10', jp: '10人', kana: 'じゅうにん', zh: '10个人' },
      { id: 'nin-q', jp: '何人', kana: 'なんにん', zh: '几个人' },
    ],
  },
  {
    id: 'sai',
    label: '歳（年龄）',
    emoji: '🎂',
    usage: '表达几岁（医院/学校/自我介绍高频）。',
    rule: '1・8・10 发生促音变（いっさい / はっさい / じゅっさい），20 岁特殊读 はたち！',
    items: [
      { id: 'sai-1', jp: '1歳', kana: 'いっさい', zh: '1岁', trap: true },
      { id: 'sai-2', jp: '2歳', kana: 'にさい', zh: '2岁' },
      { id: 'sai-3', jp: '3歳', kana: 'さんさい', zh: '3岁' },
      { id: 'sai-4', jp: '4歳', kana: 'よんさい', zh: '4岁' },
      { id: 'sai-7', jp: '7歳', kana: 'ななさい', zh: '7岁' },
      { id: 'sai-8', jp: '8歳', kana: 'はっさい', zh: '8岁', trap: true },
      { id: 'sai-10', jp: '10歳', kana: 'じゅっさい', zh: '10岁', trap: true },
      { id: 'sai-20', jp: '20歳', kana: 'はたち', zh: '20岁', trap: true, tip: '成人礼 20 岁特殊读法 はたち！' },
      { id: 'sai-q', jp: '何歳', kana: 'なんさい', zh: '几岁' },
    ],
  },
  {
    id: 'kai',
    label: '回（次数）',
    emoji: '🔁',
    usage: '吃药一天几次、每周去几次、第几回。',
    rule: '1・6・8・10 促音变：いっかい / ろっかい / はっかい / じゅっかい。',
    items: [
      { id: 'kai-1', jp: '1回', kana: 'いっかい', zh: '1次', trap: true },
      { id: 'kai-2', jp: '2回', kana: 'にかい', zh: '2次' },
      { id: 'kai-3', jp: '3回', kana: 'さんかい', zh: '3次' },
      { id: 'kai-4', jp: '4回', kana: 'よんかい', zh: '4次' },
      { id: 'kai-6', jp: '6回', kana: 'ろっかい', zh: '6次', trap: true },
      { id: 'kai-8', jp: '8回', kana: 'はっかい', zh: '8次', trap: true },
      { id: 'kai-10', jp: '10回', kana: 'じゅっかい', zh: '10次', trap: true },
      { id: 'kai-q', jp: '何回', kana: 'なんかい', zh: '几次' },
    ],
  },
];

const SPECIAL_COUNTERS: CounterGroup[] = [
  {
    id: 'hon',
    label: '本（细长物）',
    emoji: '✏️',
    usage: '铅笔、瓶装饮料、雨伞、香蕉、电车班次、电影/电话。',
    rule: 'H行经典音变：1・6・8・10 变 っぽん，3・何 变 ぼん！',
    items: [
      { id: 'hon-1', jp: '1本', kana: 'いっぽん', zh: '1支/瓶', trap: true },
      { id: 'hon-2', jp: '2本', kana: 'にほん', zh: '2支/瓶' },
      { id: 'hon-3', jp: '3本', kana: 'さんぼん', zh: '3支/瓶', trap: true, tip: '浊音 さんぼん！' },
      { id: 'hon-4', jp: '4本', kana: 'よんほん', zh: '4支/瓶' },
      { id: 'hon-5', jp: '5本', kana: 'ごほん', zh: '5支/瓶' },
      { id: 'hon-6', jp: '6本', kana: 'ろっぽん', zh: '6支/瓶', trap: true },
      { id: 'hon-7', jp: '7本', kana: 'ななほん', zh: '7支/瓶' },
      { id: 'hon-8', jp: '8本', kana: 'はっぽん', zh: '8支/瓶', trap: true },
      { id: 'hon-9', jp: '9本', kana: 'きゅうほん', zh: '9支/瓶' },
      { id: 'hon-10', jp: '10本', kana: 'じゅっぽん', zh: '10支/瓶', trap: true },
      { id: 'hon-q', jp: '何本', kana: 'なんぼん', zh: '几支/瓶', trap: true },
    ],
  },
  {
    id: 'mai',
    label: '枚（扁平物）',
    emoji: '📄',
    usage: '纸张、车票、衣服/衬衫、盘子、照片、邮票、披萨片。',
    rule: '最友好助数词：1～10 全部无音变，直接读 数字＋まい！',
    items: [
      { id: 'mai-1', jp: '1枚', kana: 'いちまい', zh: '1张/件' },
      { id: 'mai-2', jp: '2枚', kana: 'にまい', zh: '2张/件' },
      { id: 'mai-3', jp: '3枚', kana: 'さんまい', zh: '3张/件' },
      { id: 'mai-4', jp: '4枚', kana: 'よんまい', zh: '4张/件' },
      { id: 'mai-5', jp: '5枚', kana: 'ごまい', zh: '5张/件' },
      { id: 'mai-6', jp: '6枚', kana: 'ろくまい', zh: '6张/件' },
      { id: 'mai-7', jp: '7枚', kana: 'ななまい', zh: '7张/件' },
      { id: 'mai-8', jp: '8枚', kana: 'はちまい', zh: '8张/件' },
      { id: 'mai-9', jp: '9枚', kana: 'きゅうまい', zh: '9张/件' },
      { id: 'mai-10', jp: '10枚', kana: 'じゅうまい', zh: '10张/件' },
      { id: 'mai-q', jp: '何枚', kana: 'なんまい', zh: '几张/件' },
    ],
  },
  {
    id: 'hai',
    label: '杯（杯/碗）',
    emoji: '☕',
    usage: '咖啡、茶、啤酒、拉面、米饭（日本餐厅点单必用）。',
    rule: '同 H 行规律：1・6・8・10 变 っぱい，3・何 变 ばい！',
    items: [
      { id: 'hai-1', jp: '1杯', kana: 'いっぱい', zh: '1杯/碗', trap: true },
      { id: 'hai-2', jp: '2杯', kana: 'にはい', zh: '2杯/碗' },
      { id: 'hai-3', jp: '3杯', kana: 'さんばい', zh: '3杯/碗', trap: true },
      { id: 'hai-4', jp: '4杯', kana: 'よんはい', zh: '4杯/碗' },
      { id: 'hai-5', jp: '5杯', kana: 'ごはい', zh: '5杯/碗' },
      { id: 'hai-6', jp: '6杯', kana: 'ろっぱい', zh: '6杯/碗', trap: true },
      { id: 'hai-7', jp: '7杯', kana: 'ななはい', zh: '7杯/碗' },
      { id: 'hai-8', jp: '8杯', kana: 'はっぱい', zh: '8杯/碗', trap: true },
      { id: 'hai-9', jp: '9杯', kana: 'きゅうはい', zh: '9杯/碗' },
      { id: 'hai-10', jp: '10杯', kana: 'じゅっぱい', zh: '10杯/碗', trap: true },
      { id: 'hai-q', jp: '何杯', kana: 'なんばい', zh: '几杯/碗', trap: true },
    ],
  },
  {
    id: 'hiki',
    label: '匹（小动物）',
    emoji: '🐱',
    usage: '猫、狗、鱼、昆虫等中小型动物（大象/牛等大型动物用「頭 とう」，鸟/兔用「羽 わ」）。',
    rule: '同 H 行规律：1・6・8・10 变 っぴき，3・何 变 びき！',
    items: [
      { id: 'hiki-1', jp: '1匹', kana: 'いっぴき', zh: '1只', trap: true },
      { id: 'hiki-2', jp: '2匹', kana: 'にひき', zh: '2只' },
      { id: 'hiki-3', jp: '3匹', kana: 'さんびき', zh: '3只', trap: true },
      { id: 'hiki-4', jp: '4匹', kana: 'よんひき', zh: '4只' },
      { id: 'hiki-5', jp: '5匹', kana: 'ごひき', zh: '5只' },
      { id: 'hiki-6', jp: '6匹', kana: 'ろっぴき', zh: '6只', trap: true },
      { id: 'hiki-7', jp: '7匹', kana: 'ななひき', zh: '7只' },
      { id: 'hiki-8', jp: '8匹', kana: 'はっぴき', zh: '8只', trap: true },
      { id: 'hiki-9', jp: '9匹', kana: 'きゅうひき', zh: '9只' },
      { id: 'hiki-10', jp: '10匹', kana: 'じゅっぴき', zh: '10只', trap: true },
      { id: 'hiki-q', jp: '何匹', kana: 'なんびき', zh: '几只', trap: true },
    ],
  },
  {
    id: 'dai',
    label: '台（机器/车辆）',
    emoji: '🚗',
    usage: '汽车、自行车、电脑、手机、电视、洗衣机、钢琴。',
    rule: '完全无音变：1～10 直接读 数字＋だい！',
    items: [
      { id: 'dai-1', jp: '1台', kana: 'いちだい', zh: '1台/辆' },
      { id: 'dai-2', jp: '2台', kana: 'にだい', zh: '2台/辆' },
      { id: 'dai-3', jp: '3台', kana: 'さんだい', zh: '3台/辆' },
      { id: 'dai-4', jp: '4台', kana: 'よんだい', zh: '4台/辆' },
      { id: 'dai-5', jp: '5台', kana: 'ごだい', zh: '5台/辆' },
      { id: 'dai-6', jp: '6台', kana: 'ろくだい', zh: '6台/辆' },
      { id: 'dai-7', jp: '7台', kana: 'ななだい', zh: '7台/辆' },
      { id: 'dai-8', jp: '8台', kana: 'はちだい', zh: '8台/辆' },
      { id: 'dai-9', jp: '9台', kana: 'きゅうだい', zh: '9台/辆' },
      { id: 'dai-10', jp: '10台', kana: 'じゅうだい', zh: '10台/辆' },
      { id: 'dai-q', jp: '何台', kana: 'なんだい', zh: '几台/辆' },
    ],
  },
  {
    id: 'satsu',
    label: '冊（书籍/本子）',
    emoji: '📚',
    usage: '书、绘本、笔记本、杂志、词典。',
    rule: '1・8・10 发生促音变：いっさつ / はっさつ / じゅっさつ。',
    items: [
      { id: 'sat-1', jp: '1冊', kana: 'いっさつ', zh: '1本', trap: true },
      { id: 'sat-2', jp: '2冊', kana: 'にさつ', zh: '2本' },
      { id: 'sat-3', jp: '3冊', kana: 'さんさつ', zh: '3本' },
      { id: 'sat-4', jp: '4冊', kana: 'よんさつ', zh: '4本' },
      { id: 'sat-5', jp: '5冊', kana: 'ごさつ', zh: '5本' },
      { id: 'sat-6', jp: '6冊', kana: 'ろくさつ', zh: '6本' },
      { id: 'sat-7', jp: '7冊', kana: 'ななさつ', zh: '7本' },
      { id: 'sat-8', jp: '8冊', kana: 'はっさつ', zh: '8本', trap: true },
      { id: 'sat-9', jp: '9冊', kana: 'きゅうさつ', zh: '9本' },
      { id: 'sat-10', jp: '10冊', kana: 'じゅっさつ', zh: '10本', trap: true },
      { id: 'sat-q', jp: '何冊', kana: 'なんさつ', zh: '几本' },
    ],
  },
  {
    id: 'floor',
    label: '階（楼层）',
    emoji: '🏢',
    usage: '商场楼层、电梯按键、公寓几楼。',
    rule: '1・6・8・10 促音变，3階・何階 浊音变 さんがい / なんがい！',
    items: [
      { id: 'fl-1', jp: '1階', kana: 'いっかい', zh: '1楼', trap: true },
      { id: 'fl-2', jp: '2階', kana: 'にかい', zh: '2楼' },
      { id: 'fl-3', jp: '3階', kana: 'さんがい', zh: '3楼', trap: true, tip: '注意浊音 さんがい！' },
      { id: 'fl-4', jp: '4階', kana: 'よんかい', zh: '4楼' },
      { id: 'fl-5', jp: '5階', kana: 'ごかい', zh: '5楼' },
      { id: 'fl-6', jp: '6階', kana: 'ろっかい', zh: '6楼', trap: true },
      { id: 'fl-7', jp: '7階', kana: 'ななかい', zh: '7楼' },
      { id: 'fl-8', jp: '8階', kana: 'はっかい', zh: '8楼', trap: true },
      { id: 'fl-9', jp: '9階', kana: 'きゅうかい', zh: '9楼' },
      { id: 'fl-10', jp: '10階', kana: 'じゅっかい', zh: '10楼', trap: true },
      { id: 'fl-q', jp: '何階', kana: 'なんがい', zh: '几楼', trap: true },
    ],
  },
  {
    id: 'fun',
    label: '分（分钟）',
    emoji: '⏱️',
    usage: '电车几分钟到、会议时长、具体几点几分。',
    rule: '1・3・4・6・8・10・何 全变 ぷん（半浊音）！尤其注意 3分 さんぷん、4分 よんぷん！',
    items: [
      { id: 'fn-1', jp: '1分', kana: 'いっぷん', zh: '1分钟', trap: true },
      { id: 'fn-2', jp: '2分', kana: 'にふん', zh: '2分钟' },
      { id: 'fn-3', jp: '3分', kana: 'さんぷん', zh: '3分钟', trap: true },
      { id: 'fn-4', jp: '4分', kana: 'よんぷん', zh: '4分钟', trap: true },
      { id: 'fn-5', jp: '5分', kana: 'ごふん', zh: '5分钟' },
      { id: 'fn-6', jp: '6分', kana: 'ろっぷん', zh: '6分钟', trap: true },
      { id: 'fn-7', jp: '7分', kana: 'ななふん', zh: '7分钟' },
      { id: 'fn-8', jp: '8分', kana: 'はっぷん', zh: '8分钟', trap: true },
      { id: 'fn-9', jp: '9分', kana: 'きゅうふん', zh: '9分钟' },
      { id: 'fn-10', jp: '10分', kana: 'じゅっぷん', zh: '10分钟', trap: true },
      { id: 'fn-q', jp: '何分', kana: 'なんぷん', zh: '几分钟', trap: true },
    ],
  },
];

const COUNTER_MATCH_ITEMS = [
  { obj: '铅笔 / 矿泉水 / 雨伞（细长物）', counter: '本（ほん）', wrong: ['枚（まい）', '台（だい）', '匹（ひき）'], ex: '鉛筆を3本（さんぼん）买いました。' },
  { obj: '纸张 / 车票 / 衬衫（扁平物）', counter: '枚（まい）', wrong: ['本（ほん）', '冊（さつ）', '杯（はい）'], ex: '切符を2枚（にまい）ください。' },
  { obj: '咖啡 / 拉面 / 啤酒（杯碗装）', counter: '杯（はい）', wrong: ['本（ほん）', '枚（まい）', '台（だい）'], ex: 'コーヒーを1杯（いっぱい）お願いします。' },
  { obj: '小猫 / 小狗 / 金鱼（中小动物）', counter: '匹（ひき）', wrong: ['本（ほん）', '台（だい）', '枚（まい）'], ex: '家に猫が2匹（にひき）います。' },
  { obj: '汽车 / 电脑 / 自行车（机器车辆）', counter: '台（だい）', wrong: ['本（ほん）', '枚（まい）', '冊（さつ）'], ex: 'パソコンを1台（いちだい）買いました。' },
  { obj: '书本 / 绘本 / 笔记本（装订书册）', counter: '冊（さつ）', wrong: ['枚（まい）', '本（ほん）', '台（だい）'], ex: '図書館で本を3冊（さんさつ）借りました。' },
];

function buildQuizRound(scope: 'all' | 'date' | 'counter'): QuizQuestion[] {
  const qs: QuizQuestion[] = [];

  const dateTraps = [
    ...MONTHS.filter((x) => x.trap),
    ...DAYS_OF_MONTH.filter((x) => x.trap),
    ...RELATIVE_TIME.filter((x) => x.trap),
  ];
  const allDateItems = [...MONTHS, ...DAYS_OF_MONTH];

  const counterTraps = [
    ...BASIC_COUNTERS.flatMap((g) => g.items.filter((x) => x.trap)),
    ...SPECIAL_COUNTERS.flatMap((g) => g.items.filter((x) => x.trap)),
  ];
  const allCounterItems = [
    ...BASIC_COUNTERS.flatMap((g) => g.items),
    ...SPECIAL_COUNTERS.flatMap((g) => g.items),
  ];

  const addReadingQ = (item: ReadItem, pool: ReadItem[], category: 'date' | 'counter') => {
    const distractors = shuffle(
      pool.filter((x) => x.id !== item.id && x.kana !== item.kana),
    )
      .slice(0, 3)
      .map((x) => x.kana);
    qs.push({
      id: `dc-r-${item.id}-${Math.random().toString(36).slice(2, 6)}`,
      category,
      kindLabel: category === 'date' ? '📅 日期读音' : '🔢 数量音变',
      prompt: `「${item.jp}（${item.zh}）」正确的日语读音是？`,
      audioJa: item.kana,
      options: shuffle([item.kana, ...distractors]),
      answer: item.kana,
      explain: `${item.jp} = ${item.kana}（${item.zh}）。${item.tip || ''}`,
      srsCard: {
        id: `dc-${item.id}`,
        level: 'L1',
        kind: 'kanji',
        jpRuby: `{${item.jp}|${item.kana}}`,
        zh: `【日期数量】${item.zh}`,
        note: item.tip || `${item.jp} 读作 ${item.kana}`,
      },
    });
  };

  const addListenQ = (item: ReadItem, pool: ReadItem[], category: 'date' | 'counter') => {
    const distractors = shuffle(
      pool.filter((x) => x.id !== item.id && x.jp !== item.jp),
    )
      .slice(0, 3)
      .map((x) => `${x.jp}（${x.zh}）`);
    const ansLabel = `${item.jp}（${item.zh}）`;
    qs.push({
      id: `dc-l-${item.id}-${Math.random().toString(36).slice(2, 6)}`,
      category,
      kindLabel: '🎧 听音辨词',
      prompt: '听日语发音，选出听到的日期或数量：',
      subPrompt: '点上方喇叭可反复重听',
      audioJa: item.kana,
      options: shuffle([ansLabel, ...distractors]),
      answer: ansLabel,
      explain: `刚才读的是：${item.jp}（${item.kana} · ${item.zh}）。${item.tip || ''}`,
      srsCard: {
        id: `dc-${item.id}`,
        level: 'L1',
        kind: 'kanji',
        jpRuby: `{${item.jp}|${item.kana}}`,
        zh: `【日期数量】${item.zh}`,
        note: item.tip || `${item.jp} 读作 ${item.kana}`,
      },
    });
  };

  if (scope === 'date') {
    const picked = shuffle(dateTraps).slice(0, 10);
    picked.forEach((it, idx) => {
      if (idx % 3 === 0) addListenQ(it, allDateItems, 'date');
      else addReadingQ(it, allDateItems, 'date');
    });
  } else if (scope === 'counter') {
    const picked = shuffle(counterTraps).slice(0, 7);
    picked.forEach((it, idx) => {
      if (idx % 3 === 0) addListenQ(it, allCounterItems, 'counter');
      else addReadingQ(it, allCounterItems, 'counter');
    });
    shuffle(COUNTER_MATCH_ITEMS)
      .slice(0, 3)
      .forEach((m, idx) => {
        qs.push({
          id: `dc-m-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          category: 'counter',
          kindLabel: '📦 选对助数词',
          prompt: `数「${m.obj}」应该用哪个助数词？`,
          options: shuffle([m.counter, ...m.wrong]),
          answer: m.counter,
          explain: `数「${m.obj}」用 ${m.counter}。例：${m.ex}`,
          srsCard: {
            id: `dc-match-${m.counter}`,
            level: 'L1',
            kind: 'grammar',
            jpRuby: m.counter,
            zh: `【助数词】${m.obj}`,
            note: m.ex,
          },
        });
      });
  } else {
    const dPicked = shuffle(dateTraps).slice(0, 4);
    const cPicked = shuffle(counterTraps).slice(0, 4);
    dPicked.forEach((it, i) => (i === 0 ? addListenQ(it, allDateItems, 'date') : addReadingQ(it, allDateItems, 'date')));
    cPicked.forEach((it, i) => (i === 0 ? addListenQ(it, allCounterItems, 'counter') : addReadingQ(it, allCounterItems, 'counter')));
    shuffle(COUNTER_MATCH_ITEMS)
      .slice(0, 2)
      .forEach((m, idx) => {
        qs.push({
          id: `dc-mx-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          category: 'counter',
          kindLabel: '📦 选对助数词',
          prompt: `数「${m.obj}」应该用哪个助数词？`,
          options: shuffle([m.counter, ...m.wrong]),
          answer: m.counter,
          explain: `数「${m.obj}」用 ${m.counter}。例：${m.ex}`,
          srsCard: {
            id: `dc-match-${m.counter}`,
            level: 'L1',
            kind: 'grammar',
            jpRuby: m.counter,
            zh: `【助数词】${m.obj}`,
            note: m.ex,
          },
        });
      });
  }

  return shuffle(qs).slice(0, 10);
}

export function JpDateCounterTrainer({
  onSpeak,
  onStopSpeech,
  onAddSrs,
  srsIdSet,
}: JpDateCounterTrainerProps) {
  const [mode, setMode] = useState<'chart' | 'quiz'>('chart');
  const [topic, setTopic] = useState<'months' | 'days' | 'basic' | 'counters'>('months');
  const [activeCounterId, setActiveCounterId] = useState<string>(SPECIAL_COUNTERS[0].id);
  const [comboDate, setComboDate] = useState<{ jp: string; kana: string }>(() => ({
    jp: '4月8日',
    kana: 'しがつようか',
  }));

  // 测验状态
  const [quizScope, setQuizScope] = useState<'all' | 'date' | 'counter'>('all');
  const [questions, setQuestions] = useState<QuizQuestion[]>(() => buildQuizRound('all'));
  const [qIdx, setQIdx] = useState<number>(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState<number>(0);
  const [wrongs, setWrongs] = useState<QuizQuestion[]>([]);
  const [done, setDone] = useState<boolean>(false);

  const activeCounter = useMemo(
    () => SPECIAL_COUNTERS.find((c) => c.id === activeCounterId) || SPECIAL_COUNTERS[0],
    [activeCounterId],
  );

  const curQ = questions[qIdx];

  const rollComboDate = () => {
    const m = MONTHS[Math.floor(Math.random() * 12)];
    const d = DAYS_OF_MONTH[Math.floor(Math.random() * 31)];
    const next = { jp: `${m.jp}${d.jp}`, kana: `${m.kana}${d.kana}` };
    setComboDate(next);
    onSpeak(next.kana);
  };

  const startQuiz = (nextScope: 'all' | 'date' | 'counter' = quizScope) => {
    onStopSpeech();
    const list = buildQuizRound(nextScope);
    setQuizScope(nextScope);
    setQuestions(list);
    setQIdx(0);
    setPicked(null);
    setScore(0);
    setWrongs([]);
    setDone(false);
    setMode('quiz');
    if (list[0]?.kindLabel === '🎧 听音辨词' && list[0].audioJa) {
      onSpeak(list[0].audioJa);
    }
  };

  const handleChoose = (opt: string) => {
    if (!curQ || picked !== null) return;
    setPicked(opt);
    if (opt === curQ.answer) {
      setScore((s) => s + 1);
      beep('ok');
      if (curQ.audioJa) onSpeak(curQ.audioJa);
    } else {
      beep('no');
      setWrongs((prev) => [...prev, curQ]);
      if (curQ.audioJa) onSpeak(curQ.audioJa);
    }
  };

  const handleNextQ = () => {
    onStopSpeech();
    if (qIdx + 1 >= questions.length) {
      setDone(true);
      if (score >= 8) confetti(36);
      return;
    }
    const nextIdx = qIdx + 1;
    setQIdx(nextIdx);
    setPicked(null);
    const nextQ = questions[nextIdx];
    if (nextQ?.kindLabel === '🎧 听音辨词' && nextQ.audioJa) {
      onSpeak(nextQ.audioJa);
    }
  };

  const renderCardGrid = (items: ReadItem[]) => (
    <div className="jp-dc-grid">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          className={`jp-dc-card${it.trap ? ' trap' : ''}`}
          onClick={() => onSpeak(it.kana)}
          title={it.tip || `${it.jp} ${it.kana}`}
        >
          {it.trap && <span className="jp-dc-trap">⚠️ 必记</span>}
          <span className="jp-dc-jp">{it.jp}</span>
          <span className="jp-dc-kana">{it.kana}</span>
          <span className="jp-dc-zh">{it.zh}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="jp-dc-wrap">
      <div className="jp-dc-top">
        <div className="jp-dc-mode-pills" role="tablist" aria-label="日期与数量模式">
          <button
            type="button"
            className={`jp-scaf-btn${mode === 'chart' ? ' on' : ''}`}
            onClick={() => {
              onStopSpeech();
              setMode('chart');
            }}
          >
            📖 速查点读表（红标音变）
          </button>
          <button
            type="button"
            className={`jp-scaf-btn${mode === 'quiz' ? ' on' : ''}`}
            onClick={() => startQuiz(quizScope)}
          >
            🎯 专项快刷测验（10 题）
          </button>
        </div>
      </div>

      {mode === 'chart' ? (
        <>
          <div className="jp-dc-topics" role="tablist" aria-label="日期与数量分类">
            <button
              type="button"
              className={`hz-chip${topic === 'months' ? ' on' : ''}`}
              onClick={() => setTopic('months')}
            >
              📅 月份与星期
            </button>
            <button
              type="button"
              className={`hz-chip${topic === 'days' ? ' on' : ''}`}
              onClick={() => setTopic('days')}
            >
              🗓️ 1日～31日
            </button>
            <button
              type="button"
              className={`hz-chip${topic === 'basic' ? ' on' : ''}`}
              onClick={() => setTopic('basic')}
            >
              🔢 个数/人/岁/回
            </button>
            <button
              type="button"
              className={`hz-chip${topic === 'counters' ? ' on' : ''}`}
              onClick={() => setTopic('counters')}
            >
              📦 助数词音变（8类）
            </button>
          </div>

          {topic === 'months' && (
            <div className="jp-dc-sec-list">
              <div className="jp-dc-sec">
                <div className="jp-dc-sec-head">
                  <b>📅 1月 ～ 12月（重点红标：4月 しがつ、7月 しちがつ、9月 くがつ）</b>
                </div>
                {renderCardGrid(MONTHS)}
              </div>
              <div className="jp-dc-sec">
                <div className="jp-dc-sec-head">
                  <b>📆 星期一 ～ 星期日</b>
                </div>
                {renderCardGrid(WEEKDAYS)}
              </div>
              <div className="jp-dc-sec">
                <div className="jp-dc-sec-head">
                  <b>⏰ 常用相对时间词</b>
                </div>
                {renderCardGrid(RELATIVE_TIME)}
              </div>
            </div>
          )}

          {topic === 'days' && (
            <div className="jp-dc-sec-list">
              <div className="jp-dc-combo">
                <div>
                  <span className="jp-dc-combo-tag">🎲 实战「月 + 日」连读练习</span>
                  <div className="jp-dc-combo-val">
                    <b>{comboDate.jp}</b>
                    <span>{comboDate.kana}</span>
                  </div>
                </div>
                <div className="jp-line-tools">
                  <button type="button" className="jp-tool-btn" onClick={() => onSpeak(comboDate.kana)}>
                    🔊 再听一遍
                  </button>
                  <button type="button" className="btn primary sm" onClick={rollComboDate}>
                    🎲 随机换一天
                  </button>
                </div>
              </div>

              <div className="jp-dc-sec">
                <div className="jp-dc-sec-head">
                  <b>🗓️ 1日 ～ 31日 完整表（红标为 14 个必背特殊读音，点卡片即听）</b>
                </div>
                {renderCardGrid(DAYS_OF_MONTH)}
              </div>
            </div>
          )}

          {topic === 'basic' && (
            <div className="jp-dc-sec-list">
              {BASIC_COUNTERS.map((g) => (
                <div key={g.id} className="jp-dc-sec">
                  <div className="jp-dc-sec-head">
                    <b>
                      {g.emoji} {g.label}
                    </b>
                    <small>{g.usage} · {g.rule}</small>
                  </div>
                  {renderCardGrid(g.items)}
                </div>
              ))}
            </div>
          )}

          {topic === 'counters' && (
            <div className="jp-dc-sec-list">
              <div className="jp-dc-counter-pills">
                {SPECIAL_COUNTERS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`jp-scaf-btn${activeCounter.id === c.id ? ' on' : ''}`}
                    onClick={() => setActiveCounterId(c.id)}
                  >
                    {c.emoji} {c.label}
                  </button>
                ))}
              </div>
              <div className="jp-dc-sec">
                <div className="jp-dc-sec-head">
                  <b>
                    {activeCounter.emoji} {activeCounter.label}
                  </b>
                  <small>适用：{activeCounter.usage}</small>
                  <small className="jp-dc-rule">💡 音变规律：{activeCounter.rule}</small>
                </div>
                {renderCardGrid(activeCounter.items)}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="jp-quiz-box">
          <div className="jp-dc-topics">
            {(
              [
                ['all', '🔥 综合混合（日期+数量）'],
                ['date', '📅 只练日期（月/日）'],
                ['counter', '📦 只练数量与助数词'],
              ] as const
            ).map(([sc, lbl]) => (
              <button
                key={sc}
                type="button"
                className={`hz-chip${quizScope === sc ? ' on' : ''}`}
                onClick={() => startQuiz(sc)}
              >
                {lbl}
              </button>
            ))}
          </div>

          {!done && curQ ? (
            <>
              <div className="dt-meta-bar">
                <span className="q-badge">
                  {curQ.kindLabel} · 第 {qIdx + 1} / {questions.length} 题 · 得分 {score}
                </span>
                {curQ.audioJa && (
                  <button
                    type="button"
                    className="jp-tool-btn"
                    onClick={() => onSpeak(curQ.audioJa!)}
                  >
                    🔊 听发音
                  </button>
                )}
              </div>

              <div className="jp-kanji-hero">
                <div className="jp-kanji-word" style={{ fontSize: 'clamp(20px, 5vw, 26px)' }}>
                  {curQ.prompt}
                </div>
                {curQ.subPrompt && <div className="jp-kanji-zh">{curQ.subPrompt}</div>}
              </div>

              <div className="jp-opt-grid">
                {curQ.options.map((opt) => {
                  const isRight = opt === curQ.answer;
                  const cls =
                    picked === null ? '' : isRight ? ' ok' : opt === picked ? ' bad' : '';
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`jp-opt-btn${cls}`}
                      disabled={picked !== null}
                      onClick={() => handleChoose(opt)}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {picked !== null && (
                <div className={`jp-fb ${picked === curQ.answer ? 'ok' : 'bad'}`}>
                  <div>
                    {picked === curQ.answer ? '✅ 答对啦！' : `❌ 正确答案：${curQ.answer}。`}
                    {curQ.explain}
                  </div>
                  <div className="jp-fb-actions">
                    <button
                      type="button"
                      className="jp-tool-btn"
                      disabled={srsIdSet.has(curQ.srsCard.id)}
                      onClick={() => onAddSrs(curQ.srsCard)}
                    >
                      {srsIdSet.has(curQ.srsCard.id) ? '✅ 已在复习本' : '➕ 收进复习本'}
                    </button>
                    <button type="button" className="btn primary sm" onClick={handleNextQ}>
                      {qIdx + 1 >= questions.length ? '查看成绩 🏆' : '下一题 ▶'}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="jp-dc-result">
              <div className="jp-dc-res-emo">{score >= 8 ? '🏆' : score >= 6 ? '🎉' : '💪'}</div>
              <h3>
                本轮答对 {score} / {questions.length} 题
              </h3>
              <p>
                {wrongs.length === 0
                  ? '全对！日语日期与数量音变已经非常稳啦！'
                  : `本轮有 ${wrongs.length} 道易错音变，可以一键加入 🧠 复习本按遗忘曲线巩固。`}
              </p>
              <div className="btn-row">
                {wrongs.length > 0 && (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => {
                      wrongs.forEach((w) => onAddSrs(w.srsCard));
                      confetti(20);
                    }}
                  >
                    📥 本轮 {wrongs.length} 道错题全部收进复习本
                  </button>
                )}
                <button type="button" className="btn primary" onClick={() => startQuiz(quizScope)}>
                  🔁 再刷 10 题
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
