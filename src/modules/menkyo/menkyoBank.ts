import type { MenkyoCatId, MenkyoQuestion } from './menkyoTypes';
import { MENKYO_CATEGORIES } from './menkyoTypes';
import { Q_BASIC } from './data/basic';
import { Q_SIGNAL } from './data/signal';
import { Q_SIGN } from './data/sign';
import { Q_LANE } from './data/lane';
import { Q_SPEED } from './data/speed';
import { Q_OVERTAKE } from './data/overtake';
import { Q_INTERSECTION } from './data/intersection';
import { Q_PEDESTRIAN } from './data/pedestrian';
import { Q_PARKING } from './data/parking';
import { Q_HAZARD } from './data/hazard';
import { Q_HIGHWAY } from './data/highway';
import { Q_EMERGENCY } from './data/emergency';

const BY_CAT: Record<MenkyoCatId, MenkyoQuestion[]> = {
  basic: Q_BASIC,
  signal: Q_SIGNAL,
  sign: Q_SIGN,
  lane: Q_LANE,
  speed: Q_SPEED,
  overtake: Q_OVERTAKE,
  intersection: Q_INTERSECTION,
  pedestrian: Q_PEDESTRIAN,
  parking: Q_PARKING,
  hazard: Q_HAZARD,
  highway: Q_HIGHWAY,
  emergency: Q_EMERGENCY,
};

export const MENKYO_BANK: MenkyoQuestion[] = MENKYO_CATEGORIES.flatMap((c) => BY_CAT[c.id] ?? []);

export const MENKYO_BY_ID: Record<string, MenkyoQuestion> = Object.fromEntries(
  MENKYO_BANK.map((q) => [q.id, q]),
);

export function questionsOfCat(cat: MenkyoCatId): MenkyoQuestion[] {
  return BY_CAT[cat] || [];
}

export const EXAM_SIZE = 50;
export const EXAM_PASS = 45;
export const EXAM_MINUTES = 30;

function shuffleArr<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export { shuffleArr };

/**
 * 按各分类题量比例分层抽取 50 题（每类至少 2 题），并尽量让 ○/× 比例接近 1:1。
 */
export function buildExamPaper(size = EXAM_SIZE): MenkyoQuestion[] {
  const total = MENKYO_BANK.length;
  if (total <= size) return shuffleArr(MENKYO_BANK);
  const quotas = MENKYO_CATEGORIES.map((c) => {
    const n = (BY_CAT[c.id] ?? []).length;
    return { id: c.id, n, quota: Math.max(2, Math.floor((n / total) * size)) };
  });
  let sum = quotas.reduce((s, q) => s + q.quota, 0);
  // 补齐 / 削减到正好 size 题
  const byRemainder = quotas
    .slice()
    .sort((a, b) => (b.n / total) * size - b.quota - ((a.n / total) * size - a.quota));
  let k = 0;
  while (sum < size && byRemainder.length) {
    const q = byRemainder[k % byRemainder.length];
    if (q.quota < q.n) {
      q.quota += 1;
      sum += 1;
    }
    k += 1;
  }
  k = 0;
  while (sum > size) {
    const q = byRemainder[byRemainder.length - 1 - (k % byRemainder.length)];
    if (q.quota > 2) {
      q.quota -= 1;
      sum -= 1;
    }
    k += 1;
  }
  const picked: MenkyoQuestion[] = [];
  for (const q of quotas) {
    picked.push(...shuffleArr(BY_CAT[q.id] ?? []).slice(0, q.quota));
  }
  return shuffleArr(picked);
}
