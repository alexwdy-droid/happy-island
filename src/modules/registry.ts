import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

export interface IslandModuleMeta {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  colors: [string, string];
  section?: 'kids' | 'toddler' | 'adult';
  component: LazyExoticComponent<ComponentType>;
}

/**
 * 学习岛总注册表：
 * 首页按三层家庭分区展示：
 * - kids（默认）：等等的小学岛（高频学科与考试天地置前）
 * - toddler：妹妹启蒙角（1-3 岁启蒙与巧虎动画）
 * - adult：爸爸进阶专区（JLPT 日语馆）
 */
export const ISLAND_MODULES: IslandModuleMeta[] = [
  {
    id: 'exam',
    title: '考试天地',
    subtitle: '每日一练 · 期中期末卷 · 语数英 · 错题重考',
    icon: '📝',
    colors: ['#DCF4FF', '#9DDDFB'],
    component: lazy(() => import('./exam')),
  },
  {
    id: 'hanzi',
    title: '汉字字词练习',
    subtitle: '人教版全套一二类字 · 笔顺 · 自动听写',
    icon: '🈶',
    colors: ['#FFE9CB', '#FFC98B'],
    component: lazy(() => import('./hanzi')),
  },
  {
    id: 'math',
    title: '数学乐园',
    subtitle: '口诀 · 钟表时刻表 · 单位余数 · 极速算',
    icon: '🔢',
    colors: ['#E4F8E8', '#A6E3B6'],
    component: lazy(() => import('./math')),
  },
  {
    id: 'essay',
    title: '小学作文工坊',
    subtitle: '2-6年级分层 · 课本词库 · 扩句 · 搭积木',
    icon: '✍️',
    colors: ['#F1E8FF', '#D4B8FF'],
    component: lazy(() => import('./essay')),
  },
  {
    id: 'poetry',
    title: '古诗词朗诵馆',
    subtitle: '部编版必背 · 拼音朗诵 · 故事闯关',
    icon: '📜',
    colors: ['#FFF0DA', '#FFD29D'],
    component: lazy(() => import('./poetry')),
  },
  {
    id: 'word',
    title: '英文单词学习',
    subtitle: '单词 · 自动听写 · 对话与语法',
    icon: '📚',
    colors: ['#DFEDFF', '#A9CDFB'],
    component: lazy(() => import('./word')),
  },
  {
    id: 'pinyin',
    title: '拼音练习',
    subtitle: '声母 · 韵母 · 整体认读',
    icon: '📣',
    colors: ['#D9F6E7', '#9FE3B8'],
    component: lazy(() => import('./pinyin')),
  },
  {
    id: 'kata',
    title: '日语入门练习',
    subtitle: '五十音 · 笔顺描红 · 词语短句 · 日本电车馆',
    icon: '🗾',
    colors: ['#DDF6F2', '#9ADFCF'],
    component: lazy(() => import('./kata')),
  },
  {
    id: 'phonics',
    title: '英语音标学习',
    subtitle: '48 音标 · 拼读规则 · 字母组合',
    icon: '🔤',
    colors: ['#E6F0FF', '#B9D5FF'],
    component: lazy(() => import('./phonics')),
  },
  {
    id: 'letters',
    title: '英文字母学习',
    subtitle: '26 个字母 · 5 种玩法',
    icon: '🔠',
    colors: ['#FFE1EE', '#FFB3CE'],
    component: lazy(() => import('./letters')),
  },
  {
    id: 'baby',
    title: '宝宝启蒙屋',
    subtitle: '1-3岁 · 点读卡 · 躲猫猫 · 彩虹琴 · 磨耳朵',
    icon: '🍼',
    colors: ['#FFE6EF', '#FFC2D9'],
    section: 'toddler',
    component: lazy(() => import('./baby')),
  },
  {
    id: 'shimajiro',
    title: '巧虎动画影院',
    subtitle: '1-2岁 · 巧虎早教 · 国内直连 · 护眼定时',
    icon: '🐯',
    colors: ['#FFF1C9', '#FFD37A'],
    section: 'toddler',
    component: lazy(() => import('./shimajiro')),
  },
  {
    id: 'jp',
    title: '爸爸的日语馆',
    subtitle: 'N5起步 → N1巅峰 · 48课 · 9,220词 · 云端同步 · 模考',
    icon: '🗼',
    colors: ['#1E3356', '#2D4E80'],
    section: 'adult',
    component: lazy(() => import('./jp')),
  },
  {
    id: 'menkyo',
    title: '外免切替 学科练习',
    subtitle: '50题新规 · ○×模拟考 · 日语朗读 · 陷阱速记 · 云同步',
    icon: '🚗',
    colors: ['#0F3D3E', '#1F6F72'],
    section: 'adult',
    component: lazy(() => import('./menkyo')),
  },
];

export const ISLAND_BY_ID: Record<string, IslandModuleMeta> = Object.fromEntries(
  ISLAND_MODULES.map((m) => [m.id, m]),
);
