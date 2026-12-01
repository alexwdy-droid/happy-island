export interface HanziItem {
  c: string;
  py: string;
  words: string[];
  g: number;
  t: string;
}
export declare const HANZI: HanziItem[];
export declare function mount(root: HTMLElement): () => void;
