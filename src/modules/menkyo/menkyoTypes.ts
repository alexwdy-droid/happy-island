/**
 * 外免切替「知識確認」练习 · 题库类型定义
 *
 * 2025-10-01 起新规：50 道文字○×题 / 30 分钟 / 答对 45 题（90%）合格，取消插图题。
 * 题库依据国家公安委员会《交通の方法に関する教則》原创编写（非官方真题）。
 */

export type MenkyoCatId =
  | 'basic'
  | 'signal'
  | 'sign'
  | 'lane'
  | 'speed'
  | 'overtake'
  | 'intersection'
  | 'pedestrian'
  | 'parking'
  | 'hazard'
  | 'highway'
  | 'emergency';

export interface MenkyoQuestion {
  /** 全局唯一，格式 `<cat>-<3位序号>`，如 `signal-007`。上线后不可改动（错题本/云同步依赖） */
  id: string;
  cat: MenkyoCatId;
  /** 日语题干：考场风格的完整陈述句，以「。」结尾，不含注音标记 */
  ja: string;
  /** 正确答案：true = ○，false = × */
  ans: boolean;
  /** 题干中文翻译（忠实直译） */
  zh: string;
  /** 中文解析：为什么对/错，错题必须指出错在哪里、正确规定是什么 */
  exp: string;
  /** 可选：题干里的陷阱关键词（日语原文片段，必须是 ja 的子串），用于高亮 */
  trap?: string;
  /** 可选：与中国大陆交规/驾驶习惯明显不同、中国司机容易凭经验答错 */
  diff?: boolean;
  /** 可选：《教則》对应章节，如「第3章第2節」 */
  ref?: string;
  /** 可选：手动指定配图 ID（未指定时自动按题干关键词匹配） */
  visual?: string;
}

export interface MenkyoCategoryMeta {
  id: MenkyoCatId;
  icon: string;
  title: string;
  /** 一句话说明考点范围 */
  desc: string;
}

/** 全部规划中的分类（含尚未编写题库的分类） */
export const MENKYO_ALL_CATEGORIES: MenkyoCategoryMeta[] = [
  { id: 'basic', icon: '🪪', title: '驾驶者心得与基本义务', desc: '免许携带・饮酒・手机・安全带・儿童座椅・车辆点检・装载' },
  { id: 'signal', icon: '🚦', title: '信号与手势信号', desc: '信号灯各色含义・闪烁・箭头・警察手势・停止位置' },
  { id: 'sign', icon: '🛑', title: '标志与标线', desc: '规制/指示/警戒标志・辅助标志・路面标示・黄线白线' },
  { id: 'lane', icon: '🛣️', title: '通行区分与变道', desc: '靠左通行・车道・路侧带・变更进路・转向灯・掉头倒车' },
  { id: 'speed', icon: '⏱️', title: '速度・徐行・车距', desc: '法定速度・徐行场所・停止距离・制动・车间距离' },
  { id: 'overtake', icon: '🚗', title: '超车与并行', desc: '追越し禁止场所・方法・追抜き・被超车时义务' },
  { id: 'intersection', icon: '✖️', title: '交叉路口与优先', desc: '左右转方法・优先道路・环岛・一时停止・让行' },
  { id: 'pedestrian', icon: '🚸', title: '行人・自行车保护', desc: '人行横道・儿童老人・残障人士・自行车・安全间隔' },
  { id: 'parking', icon: '🅿️', title: '停车与临时停车', desc: '驻停车禁止场所・距离规定・停车方法・灯火' },
  { id: 'hazard', icon: '🌧️', title: '铁道口・坡道・夜间・恶劣天气', desc: '踏切・坂道・弯道・隧道・灯光・雨雪雾・危险预测' },
  { id: 'highway', icon: '🛤️', title: '高速公路', desc: '最高/最低速度・合流・路肩・故障处置・牵引' },
  { id: 'emergency', icon: '🚑', title: '紧急车辆・事故・违法责任', desc: '紧急车让行・公交优先・事故处置・违法点数・保险' },
];

/** 已上线题库的分类（全部 12 类已补齐） */
export const MENKYO_READY_CAT_IDS: MenkyoCatId[] = [
  'basic',
  'signal',
  'sign',
  'lane',
  'speed',
  'overtake',
  'intersection',
  'pedestrian',
  'parking',
  'hazard',
  'highway',
  'emergency',
];

/** 当前对用户展示 / 参与组卷的分类 */
export const MENKYO_CATEGORIES: MenkyoCategoryMeta[] = MENKYO_ALL_CATEGORIES.filter((c) =>
  MENKYO_READY_CAT_IDS.includes(c.id),
);
