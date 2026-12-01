/** 汉字笔顺按需加载兼容层（已升级为按年级册次拆分的 2,997 字全量笔顺库） */

export {
  ensureStrokeForChar,
  getCachedStroke,
  loadTermStrokes,
} from './hanziData';

export type StrokeMap = Record<string, string[]>;
