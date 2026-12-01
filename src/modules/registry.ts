import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

export interface IslandModuleMeta {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  colors: [string, string];
  component: LazyExoticComponent<ComponentType>;
}

/**
 * 学习岛总注册表：
 * 后续每新增一个功能模块（如古诗词、科学小实验、英语绘本），
 * 只需在 src/modules/<new-id>/index.tsx 中编写 React 组件，并在此处追加一行即可。
 * Vite 会自动将其拆分为独立按需加载包，不影响首屏加载速度。
 */
export const ISLAND_MODULES: IslandModuleMeta[] = [
  {
    id: 'hanzi',
    title: '汉字字词练习',
    subtitle: '认读 · 拼音 · 田字格描红',
    icon: '🈶',
    colors: ['#FFE9CB', '#FFC98B'],
    component: lazy(() => import('./hanzi')),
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
    id: 'essay',
    title: '小学作文工坊',
    subtitle: '扩句魔法 · 好词 · 搭积木 · 病句',
    icon: '✍️',
    colors: ['#F1E8FF', '#D4B8FF'],
    component: lazy(() => import('./essay')),
  },
  {
    id: 'word',
    title: '英文单词学习',
    subtitle: '小学核心词 · 拼写 · 短句跟读',
    icon: '📚',
    colors: ['#DFEDFF', '#A9CDFB'],
    component: lazy(() => import('./word')),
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
    id: 'phonics',
    title: '英语音标学习',
    subtitle: '48 音标 · 拼读规则 · 字母组合',
    icon: '🔤',
    colors: ['#E6F0FF', '#B9D5FF'],
    component: lazy(() => import('./phonics')),
  },
  {
    id: 'math',
    title: '数学乐园',
    subtitle: '口诀 · 加减乘除 · 比大小 · 应用题 · 极速算',
    icon: '🔢',
    colors: ['#E4F8E8', '#A6E3B6'],
    component: lazy(() => import('./math')),
  },
  {
    id: 'kata',
    title: '日语入门练习',
    subtitle: '平假名 · 片假名 · 词语短句',
    icon: '🗾',
    colors: ['#DDF6F2', '#9ADFCF'],
    component: lazy(() => import('./kata')),
  },
];

export const ISLAND_BY_ID: Record<string, IslandModuleMeta> = Object.fromEntries(
  ISLAND_MODULES.map((m) => [m.id, m]),
);
