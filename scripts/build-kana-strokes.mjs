import fs from 'node:fs';
import path from 'node:path';

const ALL_KANA = [
  ...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん',
  ...'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン',
];

function hex5(ch) {
  return ch.codePointAt(0).toString(16).padStart(5, '0');
}

function parseStartPoint(d) {
  const m = /^[Mm]\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)/.exec(d.trim());
  if (!m) return [54, 54];
  return [Number(Number(m[1]).toFixed(1)), Number(Number(m[2]).toFixed(1))];
}

function parseKanjiVgSvg(svg) {
  // 按 KanjiVG 的 s1, s2, s3... 顺序提取标准笔画 path
  const paths = [];
  const pathRe = /<path\b[^>]*\bid="kvg:[0-9a-f]+-s(\d+)"[^>]*\bd="([^"]+)"/g;
  const matched = [];
  let m;
  while ((m = pathRe.exec(svg)) !== null) {
    matched.push({ idx: Number(m[1]), d: m[2].trim() });
  }
  if (!matched.length) {
    // 兜底：若属性顺序 d 在 id 前
    const altRe = /<path\b[^>]*\bd="([^"]+)"[^>]*\bid="kvg:[0-9a-f]+-s(\d+)"/g;
    while ((m = altRe.exec(svg)) !== null) {
      matched.push({ idx: Number(m[2]), d: m[1].trim() });
    }
  }
  matched.sort((a, b) => a.idx - b.idx);
  for (const item of matched) {
    paths.push(item.d);
  }

  // 提取 KanjiVG 官方标号坐标
  const nums = [];
  const numRe = /<text\b[^>]*transform="matrix\(1 0 0 1\s+([-\d.]+)\s+([-\d.]+)\)"[^>]*>(\d+)<\/text>/g;
  const matchedNums = [];
  while ((m = numRe.exec(svg)) !== null) {
    matchedNums.push({
      idx: Number(m[3]),
      x: Number(Number(m[1]).toFixed(1)),
      y: Number(Number(m[2]).toFixed(1)),
    });
  }
  matchedNums.sort((a, b) => a.idx - b.idx);
  for (const item of matchedNums) {
    nums.push([item.x, item.y]);
  }

  const starts = paths.map(parseStartPoint);
  return { paths, nums, starts };
}

async function fetchOne(ch) {
  const code = hex5(ch);
  const urls = [
    `https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/${code}.svg`,
    `https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/${code}.svg`,
  ];
  let lastErr;
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const svg = await res.text();
      const parsed = parseKanjiVgSvg(svg);
      if (!parsed.paths.length) throw new Error('Empty paths');
      return parsed;
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(`Failed to fetch ${ch} (${code}): ${lastErr?.message || lastErr}`);
}

async function main() {
  const out = {};
  const batchSize = 8;
  for (let i = 0; i < ALL_KANA.length; i += batchSize) {
    const batch = ALL_KANA.slice(i, i + batchSize);
    const results = await Promise.all(
      batch.map(async (ch) => {
        const data = await fetchOne(ch);
        return [ch, data];
      }),
    );
    for (const [ch, data] of results) {
      out[ch] = data;
    }
  }

  const outPath = path.resolve(import.meta.dirname, '../public/data/kana-strokes.json');
  fs.writeFileSync(outPath, JSON.stringify(out));
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`Built ${Object.keys(out).length} kana stroke entries -> public/data/kana-strokes.json (${kb} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
