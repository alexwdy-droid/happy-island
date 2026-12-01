/** 汉字笔顺数据按需加载器（384 KB JSON 仅在打开汉字岛时首次拉取，并由内存与 PWA 双层缓存） */

export type StrokeMap = Record<string, string[]>;

let strokeCache: StrokeMap | null = null;
let inflight: Promise<StrokeMap> | null = null;

export function getCachedStrokes(): StrokeMap | null {
  return strokeCache;
}

export function loadStrokeData(): Promise<StrokeMap> {
  if (strokeCache) return Promise.resolve(strokeCache);
  if (!inflight) {
    inflight = fetch('/data/hz-stroke.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<StrokeMap>;
      })
      .then((data) => {
        strokeCache = data;
        return data;
      })
      .catch((err) => {
        inflight = null;
        throw err;
      });
  }
  return inflight;
}
