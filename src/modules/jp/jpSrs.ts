/**
 * 爸爸的日语馆 · 轻量级 SM-2 科学间隔复习引擎 + 个人句矿本
 * - 本地 localStorage 持久化，打开即用、零延迟
 * - 支持收藏任意场景句、开口回译卡、易错读音/语法，或随时录入生活中遇到的好句子
 */

export type JpLevel = 'L1' | 'L2' | 'L3';
export type SrsCardKind = 'sentence' | 'speaking' | 'kanji' | 'grammar' | 'custom';
export type SrsQuality = 'again' | 'hard' | 'good';

export interface SrsCard {
  id: string;
  level: JpLevel;
  kind: SrsCardKind;
  /** 带注音标记的日文，如 "{駅|えき}まで{歩|ある}きます。" */
  jpRuby: string;
  /** 纯日文文本（供 Google Chirp 3 东京语音朗读） */
  jpPlain: string;
  zh: string;
  note?: string;
  altRegister?: string;
  reps: number;
  intervalDays: number;
  ease: number;
  dueAt: number;
  addedAt: number;
}

const STORAGE_KEY = 'hi_jp_srs_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

/** 去除 {漢字|かな} 标记，返回纯日文（用于语音朗读或去假名展示） */
export function stripRuby(text: string): string {
  return text.replace(/\{([^|{}]+)\|[^|{}]+\}/g, '$1');
}

export function loadSrsCards(): SrsCard[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SrsCard[]) : [];
  } catch {
    return [];
  }
}

export function saveSrsCards(cards: SrsCard[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
  } catch {
    // ignore storage quota errors
  }
}

export function upsertSrsCard(
  cards: SrsCard[],
  input: {
    id: string;
    level: JpLevel;
    kind: SrsCardKind;
    jpRuby: string;
    zh: string;
    note?: string;
    altRegister?: string;
  },
): SrsCard[] {
  const exists = cards.find((c) => c.id === input.id);
  const now = Date.now();
  if (exists) {
    const updated = cards.map((c) =>
      c.id === input.id
        ? {
            ...c,
            jpRuby: input.jpRuby,
            jpPlain: stripRuby(input.jpRuby),
            zh: input.zh,
            note: input.note ?? c.note,
            altRegister: input.altRegister ?? c.altRegister,
          }
        : c,
    );
    saveSrsCards(updated);
    return updated;
  }

  const next: SrsCard = {
    id: input.id,
    level: input.level,
    kind: input.kind,
    jpRuby: input.jpRuby,
    jpPlain: stripRuby(input.jpRuby),
    zh: input.zh,
    note: input.note,
    altRegister: input.altRegister,
    reps: 0,
    intervalDays: 0,
    ease: 2.5,
    dueAt: now,
    addedAt: now,
  };
  const list = [next, ...cards];
  saveSrsCards(list);
  return list;
}

export function removeSrsCard(cards: SrsCard[], id: string): SrsCard[] {
  const next = cards.filter((c) => c.id !== id);
  saveSrsCards(next);
  return next;
}

/** 按简化 SM-2 算法计算下一次复习时间 */
export function reviewSrsCard(cards: SrsCard[], id: string, quality: SrsQuality): SrsCard[] {
  const now = Date.now();
  const next = cards.map((card) => {
    if (card.id !== id) return card;

    if (quality === 'again') {
      return {
        ...card,
        reps: 0,
        intervalDays: 0,
        ease: Math.max(1.3, Number((card.ease - 0.2).toFixed(2))),
        // 10 分钟后可重刷，保持在今日待复习列表中
        dueAt: now + 10 * 60 * 1000,
      };
    }

    if (quality === 'hard') {
      const nextDays = card.reps === 0 ? 1 : Math.max(2, Math.round(card.intervalDays * 1.25));
      return {
        ...card,
        reps: Math.max(1, card.reps),
        intervalDays: nextDays,
        ease: Math.max(1.3, Number((card.ease - 0.12).toFixed(2))),
        dueAt: now + nextDays * DAY_MS,
      };
    }

    // quality === 'good'
    const nextReps = card.reps + 1;
    let nextDays = 1;
    if (nextReps === 1) nextDays = 1;
    else if (nextReps === 2) nextDays = 3;
    else if (nextReps === 3) nextDays = 7;
    else nextDays = Math.min(60, Math.round(card.intervalDays * card.ease));

    return {
      ...card,
      reps: nextReps,
      intervalDays: nextDays,
      ease: Math.min(2.8, Number((card.ease + 0.08).toFixed(2))),
      dueAt: now + nextDays * DAY_MS,
    };
  });

  saveSrsCards(next);
  return next;
}

export function getDueCards(cards: SrsCard[], now = Date.now()): SrsCard[] {
  // 10 分钟内答错的卡片也允许立刻继续复习，所以 dueAt <= now + 15min 均算今日待练
  const cutoff = now + 15 * 60 * 1000;
  return cards
    .filter((c) => c.dueAt <= cutoff)
    .sort((a, b) => a.dueAt - b.dueAt);
}

export function formatNextDue(card: SrsCard, now = Date.now()): string {
  const diff = card.dueAt - now;
  if (diff <= 15 * 60 * 1000) return '今日待复习';
  const days = Math.max(1, Math.round(diff / DAY_MS));
  return `${days} 天后复习`;
}
