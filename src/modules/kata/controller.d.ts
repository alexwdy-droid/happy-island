export interface KanaCharItem {
  k: string;
  r: string;
}

export interface KanaLessonEntry {
  tip: string;
  ex: { e: string; w: string; r: string; z: string };
  words: Array<{ w: string; r: string; z: string }>;
  sent: { j: string; r: string; z: string };
}

export declare const HIRA_DATA: KanaCharItem[];
export declare const KATA_DATA: KanaCharItem[];
export declare const KA_LESSONS: {
  hira: KanaLessonEntry[];
  kata: KanaLessonEntry[];
};
export declare function mount(root: HTMLElement): () => void;
