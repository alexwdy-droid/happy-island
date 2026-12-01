import { shuffle } from '../../core/dom';

function rand(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function fmtTime(h: number, m: number): string {
  const hh = ((h - 1 + 12) % 12) + 1;
  return `${hh}:${pad2(m)}`;
}

function sayTime(h: number, m: number): string {
  const hh = ((h - 1 + 12) % 12) + 1;
  if (m === 0) return `${hh}点整`;
  if (m === 30) return `${hh}点半`;
  return `${hh}点${m}分`;
}

export function renderClockSvg(hour: number, minute: number): string {
  const hAngle = ((hour % 12) + minute / 60) * 30;
  const mAngle = minute * 6;
  const ticks: string[] = [];
  for (let i = 0; i < 60; i++) {
    const isHour = i % 5 === 0;
    const deg = i * 6;
    const rad = ((deg - 90) * Math.PI) / 180;
    const r1 = isHour ? 68 : 73;
    const r2 = 78;
    const x1 = 90 + Math.cos(rad) * r1;
    const y1 = 90 + Math.sin(rad) * r1;
    const x2 = 90 + Math.cos(rad) * r2;
    const y2 = 90 + Math.sin(rad) * r2;
    ticks.push(
      `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${isHour ? '#2B4A6F' : '#B5C8DC'}" stroke-width="${isHour ? 2.6 : 1.3}" stroke-linecap="round"/>`,
    );
  }
  const nums: string[] = [];
  for (let n = 1; n <= 12; n++) {
    const rad = ((n * 30 - 90) * Math.PI) / 180;
    const x = 90 + Math.cos(rad) * 55;
    const y = 90 + Math.sin(rad) * 55;
    nums.push(
      `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="Baloo 2, sans-serif" font-size="14" font-weight="800" fill="#1F3B5C">${n}</text>`,
    );
  }

  return (
    '<svg class="mc-clock-svg" viewBox="0 0 180 180" width="168" height="168" role="img" aria-label="时钟表盘">' +
    '<circle cx="90" cy="90" r="85" fill="#EAF5FF" stroke="#53A8F5" stroke-width="5"/>' +
    '<circle cx="90" cy="90" r="79" fill="#FFFFFF"/>' +
    ticks.join('') +
    nums.join('') +
    `<g transform="rotate(${hAngle.toFixed(1)} 90 90)"><line x1="90" y1="96" x2="90" y2="50" stroke="#EF5350" stroke-width="6.2" stroke-linecap="round"/></g>` +
    `<g transform="rotate(${mAngle.toFixed(1)} 90 90)"><line x1="90" y1="98" x2="90" y2="33" stroke="#1E88E5" stroke-width="4.2" stroke-linecap="round"/></g>` +
    '<circle cx="90" cy="90" r="6" fill="#2B4A6F" stroke="#fff" stroke-width="2"/>' +
    '</svg>'
  );
}

const TRAINS_FOR_MATH = [
  { e: '🚅', name: 'E5 隼号新干线', line: '东北新干线' },
  { e: '🚅', name: 'N700S 希望号', line: '东海道新干线' },
  { e: '🚄', name: '小田急浪漫特快', line: '新宿 → 箱根' },
  { e: '🚃', name: '山手线电车', line: '东京环状线' },
  { e: '🚃', name: '京王线电车', line: '新宿 → 多摩动物园' },
  { e: '🚃', name: '江之电海滨电车', line: '镰仓 → 江之岛' },
  { e: '🚝', name: '海鸥线无人城铁', line: '新桥 → 台场' },
];

function uniqueStringOpts(ans: string, candidates: string[]): string[] {
  const set = new Set<string>([ans]);
  for (const c of shuffle(candidates)) {
    if (set.size >= 4) break;
    if (c && c !== ans) set.add(c);
  }
  return shuffle(Array.from(set));
}

export function genClockQ(lv: number) {
  if (lv === 1) {
    const h = rand(1, 12);
    const mins = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
    const m = mins[rand(0, mins.length - 1)];
    const ans = fmtTime(h, m);
    const altH1 = (h % 12) + 1;
    const altH2 = ((h + 10) % 12) + 1;
    const altM1 = (m + 15) % 60;
    const altM2 = (m + 30) % 60;
    const altM3 = (m + 5) % 60;
    const opts = uniqueStringOpts(ans, [
      fmtTime(altH1, m),
      fmtTime(h, altM1),
      fmtTime(h, altM2),
      fmtTime(altH2, altM3),
    ]);
    const minTip = m === 0 ? '长蓝针正指着 12，是整点' : `长蓝针指着数字 ${m / 5}，每大格 5 分钟，是 ${m} 分`;
    return {
      type: 'clock',
      clockSvg: renderClockSvg(h, m),
      badge: '🕒 认一认钟表',
      text: '看一看表盘，现在是几时几分？（短红针是时针，长蓝针是分针）',
      q: `钟表认读 ${ans}`,
      ans,
      opts,
      say: '看一看钟表表盘，现在是几时几分？',
      tip: `短红针刚过 ${h}，${minTip}，合起来是 ${ans}！`,
    };
  }

  const tr = TRAINS_FOR_MATH[rand(0, TRAINS_FOR_MATH.length - 1)];
  if (lv === 2) {
    const h = rand(7, 11);
    const startM = [0, 5, 10, 15, 20, 25][rand(0, 5)];
    const dur = [10, 15, 20, 25, 30][rand(0, 4)];
    const endM = startM + dur;
    const ans = fmtTime(h, endM);
    const opts = uniqueStringOpts(ans, [
      fmtTime(h, Math.max(0, endM - 10)),
      fmtTime(h, (endM + 10) % 60),
      fmtTime(h, (endM + 15) % 60),
      fmtTime(h + 1, Math.max(0, endM - 5)),
    ]);
    const text = `${tr.e} ${tr.name} ${fmtTime(h, startM)} 发车，行驶 ${dur} 分钟到站，到站是几时几分？`;
    return {
      type: 'clock',
      clockSvg: renderClockSvg(h, startM),
      badge: `${tr.e} ${tr.line} · 时刻表`,
      text,
      q: `${fmtTime(h, startM)} + ${dur}分`,
      ans,
      opts,
      say: `${tr.name}${sayTime(h, startM)}发车，行驶${dur}分钟到站，到站是几时几分？`,
      tip: `${startM} 分 + ${dur} 分 = ${endM} 分，所以 ${ans} 到站！`,
    };
  }

  // lv === 3: 跨整点时刻表 or 求行驶时间
  if (Math.random() < 0.55) {
    const h = rand(8, 11);
    const startM = [35, 40, 45, 50][rand(0, 3)];
    const dur = [20, 25, 30, 35, 40][rand(0, 4)];
    const totalM = startM + dur;
    const endH = h + Math.floor(totalM / 60);
    const endM = totalM % 60;
    const ans = fmtTime(endH, endM);
    const opts = uniqueStringOpts(ans, [
      fmtTime(h, endM),
      fmtTime(endH, (endM + 10) % 60),
      fmtTime(endH, (endM + 55) % 60),
      fmtTime(endH + 1, endM),
    ]);
    const text = `${tr.e} ${tr.name} ${fmtTime(h, startM)} 出发，开了 ${dur} 分钟到达，到站是几时几分？`;
    return {
      type: 'clock',
      clockSvg: renderClockSvg(h, startM),
      badge: `${tr.e} 跨整点时刻表挑战`,
      text,
      q: `${fmtTime(h, startM)} + ${dur}分`,
      ans,
      opts,
      say: `${tr.name}${sayTime(h, startM)}出发，开了${dur}分钟到达，到站是几时几分？`,
      tip: `满 60 分进 1 小时：${startM} + ${dur} = ${totalM} 分 = 1 时 ${endM} 分，所以是 ${ans}！`,
    };
  }

  const h = rand(8, 11);
  const startM = [10, 15, 20, 25][rand(0, 3)];
  const dur = [15, 20, 25, 30, 35][rand(0, 4)];
  const endM = startM + dur;
  const ans = `${dur} 分钟`;
  const opts = uniqueStringOpts(ans, [
    `${dur - 5} 分钟`,
    `${dur + 5} 分钟`,
    `${dur + 10} 分钟`,
    `${Math.max(10, dur - 10)} 分钟`,
  ]);
  const text = `${tr.e} ${tr.name} ${fmtTime(h, startM)} 发车，${fmtTime(h, endM)} 到达终点站，一共坐了多少分钟？`;
  return {
    type: 'clock',
    clockSvg: renderClockSvg(h, startM),
    badge: `${tr.e} 算算坐车时间`,
    text,
    q: `${fmtTime(h, endM)} - ${fmtTime(h, startM)}`,
    ans,
    opts,
    say: `${tr.name}${sayTime(h, startM)}发车，${sayTime(h, endM)}到达终点站，一共坐了多少分钟？`,
    tip: `结束减开始：${endM} - ${startM} = ${dur} 分钟！`,
  };
}

function genRemainderQ(lv: number) {
  if (lv === 3 && Math.random() < 0.55) {
    // 二年级下经典「有余数进一法 / 去尾法」电车应用题
    const cap = rand(4, 7);
    const full = rand(3, 6);
    const rem = rand(1, cap - 1);
    const total = cap * full + rem;
    const need = full + 1;
    const ans = `${need} 节`;
    const opts = uniqueStringOpts(ans, [`${full} 节`, `${need + 1} 节`, `${Math.max(2, full - 1)} 节`]);
    const text = `🚃 有 ${total} 位小朋友坐江之电，每节小车厢最多坐 ${cap} 人，至少需要几节车厢才能全部坐下？`;
    return {
      type: 'story',
      scene: `🧒×${total}　🚃 每节 ${cap} 人`,
      text,
      eq: `${total} ÷ ${cap} = ${full}（节）…… ${rem}（人）→ ${full} + 1 = ${need}（节）`,
      q: `${total} ÷ ${cap}（进一法）`,
      ans,
      opts,
      say: `有${total}位小朋友坐江之电，每节小车厢最多坐${cap}人，至少需要几节车厢才能全部坐下？`,
      tip: `剩下的 ${rem} 位小朋友也要坐车哦！${full} + 1 = ${need} 节（进一法）！`,
    };
  }

  const div = lv === 1 ? rand(2, 5) : rand(4, 9);
  const quo = lv === 1 ? rand(2, 6) : rand(3, 9);
  const rem = rand(1, div - 1);
  const dividend = div * quo + rem;
  const ans = `${quo} …… ${rem}`;
  const opts = uniqueStringOpts(ans, [
    `${quo} …… ${rem + 1 >= div ? Math.max(1, rem - 1) : rem + 1}`,
    `${Math.max(1, quo - 1)} …… ${rem + div}`,
    `${quo + 1} …… ${rem}`,
    `${Math.max(1, quo - 1)} …… ${rem}`,
  ]);
  return {
    type: 'unitrem',
    q: `${dividend} ÷ ${div}`,
    ans,
    opts,
    say: `${dividend}除以${div}，商几余几？`,
    tip: `${quo} × ${div} = ${quo * div}，${dividend} - ${quo * div} = ${rem}（记住：余数 ${rem} 一定要比除数 ${div} 小！）`,
  };
}

function genUnitQ(lv: number) {
  const bank1 = [
    () => {
      const m = rand(2, 9);
      const ans = `${m * 100} 厘米`;
      return {
        q: `${m} 米 = ( ? )`,
        ans,
        opts: uniqueStringOpts(ans, [`${m * 10} 厘米`, `${m * 1000} 厘米`, `${m + 100} 厘米`]),
        say: `${m}米等于多少厘米？`,
        tip: `1 米 = 100 厘米，所以 ${m} 米 = ${m * 100} 厘米！`,
      };
    },
    () => {
      const yuan = rand(2, 8);
      const jiao = rand(1, 9);
      const ans = `${yuan * 10 + jiao} 角`;
      return {
        q: `${yuan} 元 ${jiao} 角 = ( ? )`,
        ans,
        opts: uniqueStringOpts(ans, [`${yuan + jiao} 角`, `${yuan * 100 + jiao} 角`, `${(yuan + 1) * 10 + jiao} 角`]),
        say: `${yuan}元${jiao}角等于多少角？`,
        tip: `1 元 = 10 角，${yuan} 元是 ${yuan * 10} 角，加 ${jiao} 角等于 ${yuan * 10 + jiao} 角！`,
      };
    },
    () => {
      const cm = rand(3, 9);
      const ans = `${cm * 10} 毫米`;
      return {
        q: `${cm} 厘米 = ( ? )`,
        ans,
        opts: uniqueStringOpts(ans, [`${cm * 100} 毫米`, `${cm + 10} 毫米`, `${cm * 5} 毫米`]),
        say: `${cm}厘米等于多少毫米？`,
        tip: `1 厘米 = 10 毫米，所以 ${cm} 厘米 = ${cm * 10} 毫米！`,
      };
    },
  ];

  const bank2 = [
    () => {
      const m = rand(1, 3);
      const cm = rand(15, 85);
      const ans = `${m * 100 + cm} 厘米`;
      return {
        q: `🚄 模型轨道长 ${m} 米 ${cm} 厘米 = ( ? )`,
        ans,
        opts: uniqueStringOpts(ans, [`${m * 10 + cm} 厘米`, `${m * 100 + cm + 10} 厘米`, `${(m + 1) * 100 + cm} 厘米`]),
        say: `模型轨道长${m}米${cm}厘米，等于多少厘米？`,
        tip: `${m} 米 = ${m * 100} 厘米，加上 ${cm} 厘米等于 ${m * 100 + cm} 厘米！`,
      };
    },
    () => {
      const min = rand(10, 45);
      const ans = `${60 + min} 分钟`;
      return {
        q: `🚅 新干线开了 1 时 ${min} 分 = ( ? )`,
        ans,
        opts: uniqueStringOpts(ans, [`${100 + min} 分钟`, `${60 + min + 10} 分钟`, `${50 + min} 分钟`]),
        say: `新干线开了1小时${min}分，一共是多少分钟？`,
        tip: `1 小时 = 60 分钟（注意不是 100 分哦！），60 + ${min} = ${60 + min} 分钟！`,
      };
    },
    () => {
      const kg = rand(2, 6);
      const ans = `${kg * 1000} 克`;
      return {
        q: `${kg} 千克 = ( ? )`,
        ans,
        opts: uniqueStringOpts(ans, [`${kg * 100} 克`, `${kg * 10} 克`, `${(kg + 1) * 1000} 克`]),
        say: `${kg}千克等于多少克？`,
        tip: `1 千克 = 1000 克，所以 ${kg} 千克 = ${kg * 1000} 克！`,
      };
    },
  ];

  const bank3 = [
    () => {
      const m = 15;
      const ans = '1500 厘米';
      return {
        q: `🚅 E5 隼号车头长 ${m} 米 = ( ? )`,
        ans,
        opts: uniqueStringOpts(ans, ['150 厘米', '15000 厘米', '1050 厘米']),
        say: 'E5隼号新干线车头长15米，等于多少厘米？',
        tip: `1 米 = 100 厘米，15 米就是 15 个 100 厘米 = 1500 厘米！`,
      };
    },
    () => {
      const totalFen = rand(75, 110);
      const min = Math.floor(totalFen / 60);
      const sec = totalFen % 60;
      const ans = `${min} 分 ${sec} 秒`;
      return {
        q: `⏱️ 电车停站 ${totalFen} 秒 = ( ? )`,
        ans,
        opts: uniqueStringOpts(ans, [
          `${min} 分 ${Math.max(5, sec - 10)} 秒`,
          `2 分 ${sec} 秒`,
          `${min} 分 ${Math.min(59, sec + 10)} 秒`,
        ]),
        say: `电车停站${totalFen}秒，等于几分几秒？`,
        tip: `60 秒 = 1 分，${totalFen} - 60 = ${sec} 秒，所以是 ${ans}！`,
      };
    },
    () => {
      const y1 = rand(2, 5);
      const j1 = rand(4, 8);
      const j2 = rand(3, 7);
      const totalJ = y1 * 10 + j1 + j2;
      const ry = Math.floor(totalJ / 10);
      const rj = totalJ % 10;
      const ans = rj === 0 ? `${ry} 元` : `${ry} 元 ${rj} 角`;
      return {
        q: `🎫 买车票 ${y1}元${j1}角 ＋ 贴纸 ${j2}角 = ( ? )`,
        ans,
        opts: uniqueStringOpts(ans, [
          `${ry + 1} 元 ${rj} 角`,
          `${Math.max(1, ry - 1)} 元 ${rj} 角`,
          `${ry} 元 ${(rj + 2) % 10} 角`,
        ]),
        say: `买车票${y1}元${j1}角，加上贴纸${j2}角，一共多少钱？`,
        tip: `先算角：${j1} 角 + ${j2} 角 = ${j1 + j2} 角（满 10 角进 1 元），一共 ${ans}！`,
      };
    },
  ];

  const pool = lv === 1 ? bank1 : lv === 2 ? [...bank1, ...bank2] : [...bank2, ...bank3];
  const item = pool[rand(0, pool.length - 1)]();
  return {
    type: 'unitrem',
    missing: true,
    ...item,
  };
}

export function genUnitRemQ(sub: string, lv: number) {
  const mode = sub === 'mix' ? (Math.random() < 0.5 ? 'rem' : 'unit') : sub;
  return mode === 'rem' ? genRemainderQ(lv) : genUnitQ(lv);
}

/** 日本电车趣味应用题（无缝融入数学乐园「应用题」闯关） */
export function genTrainStoryQ(lv: number, mkOptions: (ans: number, lo: number, hi: number) => number[], rhymeOf: (a: number, b: number) => string) {
  if (lv === 1) {
    if (Math.random() < 0.5) {
      const a = rand(6, 15);
      const b = rand(4, 12);
      const ans = a + b;
      const text = `🚃 山手线车厢里原来有 ${a} 位乘客，到新宿站又上来 ${b} 位，现在车厢里一共有多少位乘客？`;
      return {
        type: 'story',
        scene: `🚃 ${a}人 ➕ ${b}人`,
        text,
        eq: `${a} + ${b} = ${ans}（位）`,
        q: `${a} + ${b}`,
        ans,
        opts: mkOptions(ans, 8, 35),
        say: `山手线车厢里原来有${a}位乘客，到新宿站又上来${b}位，现在车厢里一共有多少位乘客？`,
        tip: `算式：${a} + ${b} = ${ans}（位）`,
      };
    }
    const a = rand(14, 26);
    const b = rand(5, a - 4);
    const ans = a - b;
    const text = `🚅 等等收集了 ${a} 张日本电车贴纸，送给好朋友 ${b} 张后，自己还剩多少张？`;
    return {
      type: 'story',
      scene: `🚅 ${a}张 ➖ ${b}张`,
      text,
      eq: `${a} - ${b} = ${ans}（张）`,
      q: `${a} - ${b}`,
      ans,
      opts: mkOptions(ans, 2, 25),
      say: `等等收集了${a}张日本电车贴纸，送给好朋友${b}张后，自己还剩多少张？`,
      tip: `算式：${a} - ${b} = ${ans}（张）`,
    };
  }

  if (lv === 2) {
    if (Math.random() < 0.55) {
      const a = rand(4, 8);
      const b = rand(3, 8);
      const ans = a * b;
      const text = `🚅 一列新干线有 ${b} 节车厢，每节车厢有 ${a} 扇大玻璃窗，这列新干线一共有多少扇大玻璃窗？`;
      return {
        type: 'story',
        scene: `🚅 每节 ${a} 扇 × ${b} 节`,
        text,
        eq: `${a} × ${b} = ${ans}（扇）`,
        q: `${a} × ${b}`,
        ans,
        opts: mkOptions(ans, 8, 70),
        say: `一列新干线有${b}节车厢，每节车厢有${a}扇大玻璃窗，这列新干线一共有多少扇大玻璃窗？`,
        tip: `算式：${a} × ${b} = ${ans}，口诀：${rhymeOf(a, b)}`,
      };
    }
    const cars = rand(3, 7);
    const each = rand(3, 8);
    const total = cars * each;
    const text = `🚃 车站要把 ${total} 位小游客平均分到 ${cars} 节江之电车厢里，每节车厢坐几位小朋友？`;
    return {
      type: 'story',
      scene: `🧒×${total} ➗ 🚃×${cars}`,
      text,
      eq: `${total} ÷ ${cars} = ${each}（位）`,
      q: `${total} ÷ ${cars}`,
      ans: each,
      opts: mkOptions(each, 2, 12),
      say: `车站要把${total}位小游客平均分到${cars}节江之电车厢里，每节车厢坐几位小朋友？`,
      tip: `算式：${total} ÷ ${cars} = ${each}，口诀：${rhymeOf(cars, each)}`,
    };
  }

  // lv === 3 两步综合电车应用题
  if (Math.random() < 0.5) {
    const e5 = rand(4, 7);
    const each = rand(4, 6);
    const e6 = rand(5, 10);
    const ans = e5 * each + e6;
    const text = `🚅 隼号和小町号合体出发啦！隼号有 ${e5} 节车厢，每节坐 ${each} 位小朋友，后面连着的小町号又坐了 ${e6} 位，一共坐了多少位小朋友？`;
    return {
      type: 'story',
      scene: `💚 ${e5}×${each} 🔗 ❤️ +${e6}`,
      text,
      eq: `${e5} × ${each} + ${e6} = ${ans}（位）`,
      q: `${e5} × ${each} + ${e6}`,
      ans,
      opts: mkOptions(ans, 15, 65),
      say: `隼号和小町号合体出发啦！隼号有${e5}节车厢，每节坐${each}位小朋友，后面连着的小町号又坐了${e6}位，一共坐了多少位小朋友？`,
      tip: `先乘后加：隼号 ${e5} × ${each} = ${e5 * each} 位，再加小町号 ${e6} 位 = ${ans} 位！`,
    };
  }

  const price = rand(5, 9);
  const cnt = rand(3, 6);
  const cost = price * cnt;
  const pay = Math.ceil((cost + 5) / 10) * 10;
  const ans = pay - cost;
  const text = `🚄 小田急浪漫特快儿童票每张 ${price} 元，爸爸买了 ${cnt} 张，付了 ${pay} 元，应找回多少元？`;
  return {
    type: 'story',
    scene: `🎫 ${price}元 × ${cnt}　💵 ${pay}元`,
    text,
    eq: `${pay} - ${price} × ${cnt} = ${ans}（元）`,
    q: `${pay} - ${price} × ${cnt}`,
    ans,
    opts: mkOptions(ans, 1, 50),
    say: `小田急浪漫特快儿童票每张${price}元，爸爸买了${cnt}张，付了${pay}元，应找回多少元？`,
    tip: `先算花掉 ${price} × ${cnt} = ${cost} 元，找回 ${pay} - ${cost} = ${ans} 元！`,
  };
}
