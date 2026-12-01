export interface WordItem {
  w: string;
  zh: string;
  e: string;
  lv: number;
  s: string;
  z: string;
}
export declare const WORD_DATA: WordItem[];
export declare function mount(root: HTMLElement): () => void;
