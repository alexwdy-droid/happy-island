import type { LessonCheck } from './jpCourseData';

export interface JlptExampleVocab {
  jp: string;
  kana: string;
  zh: string;
}

export interface JlptExamExample {
  jpRuby: string;
  zh: string;
  point: string;
  tier?: 'basic' | 'exam';
  vocab?: JlptExampleVocab[];
}

export interface JlptLessonPack {
  jlptTag: 'JLPT N5' | 'JLPT N4' | 'JLPT N3' | 'JLPT N2' | 'JLPT N1';
  examples: JlptExamExample[];
  examCheck: LessonCheck & {
    kind: '文法填空' | '助词辨析' | '★ 排序题' | '语境辨析';
  };
}

export type CourseJlptBank = Record<string, JlptLessonPack>;

let cachedBank: CourseJlptBank | null = null;
let inflight: Promise<CourseJlptBank> | null = null;

/** 按需加载 48 课 × 5 句 = 240 句 JLPT 考场例句与 48 道仿真压轴题（PWA 离线缓存） */
export async function loadCourseJlptBank(): Promise<CourseJlptBank> {
  if (cachedBank) return cachedBank;
  if (inflight) return inflight;

  inflight = fetch('/data/jp-course-jlpt.json', { credentials: 'same-origin' })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as CourseJlptBank;
      cachedBank = data;
      return data;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}
