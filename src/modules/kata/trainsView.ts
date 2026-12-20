import { speakRichJaParts, speakRichZh } from '../../core/aiTts';
import { escAttr, escHtml, scrollCardIntoView, shuffle } from '../../core/dom';
import { beep, confetti } from '../../core/sfx';
import { stopAllSpeech } from '../../core/speech';
import { addStars } from '../../core/stars';
import { recordEvent, recordWrong } from '../../core/telemetry';
import { clearAppTimers, scheduleTask } from '../../core/timers';
import {
  TRAIN_ANNOUNCEMENTS,
  TRAIN_MODELS,
  TRAIN_QUIZ_BANK,
  TRAIN_VOCAB_GROUPS,
  type TrainQuizItem,
} from './trainsData';

type TrainSubTab = 'gallery' | 'vocab' | 'quiz';
type TrainFilter = 'all' | 'tokyo' | 'shinkansen';

interface ShuffledTrainQuestion {
  item: TrainQuizItem;
  options: Array<{ label: string; sub?: string; isCorrect: boolean }>;
}

const QUIZ_LEN = 5;

function toTrainThumbUrl(img: string): string {
  const prefix = '/images/trains/';
  if (img.startsWith(prefix) && !img.startsWith(`${prefix}thumbs/`)) {
    return `${prefix}thumbs/${img.slice(prefix.length)}`;
  }
  return img;
}

const preloadedImages = new Set<string>();

function preloadTrainImage(url: string): void {
  if (!url || preloadedImages.has(url)) return;
  preloadedImages.add(url);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
}

export function createTrainsController(container: HTMLElement) {
  let subTab: TrainSubTab = 'gallery';
  let filter: TrainFilter = 'all';
  let activeIdx = 0;

  function visibleModels() {
    return TRAIN_MODELS.map((m, idx) => ({ m, idx })).filter(
      ({ m }) => filter === 'all' || m.category === filter,
    );
  }

  let quizList: ShuffledTrainQuestion[] = [];
  let quizIdx = 0;
  let quizScore = 0;
  let quizLocked = false;
  let quizActive = false;

  function renderSubTabs(): string {
    return (
      '<div class="kata-tabs sub tr-subtabs" role="tablist">' +
      `<button data-act="tr-sub" data-sub="gallery" class="ktab${subTab === 'gallery' ? ' active' : ''}" role="tab" aria-selected="${subTab === 'gallery'}">🖼️ 名车图鉴</button>` +
      `<button data-act="tr-sub" data-sub="vocab" class="ktab${subTab === 'vocab' ? ' active' : ''}" role="tab" aria-selected="${subTab === 'vocab'}">📖 电车词语</button>` +
      `<button data-act="tr-sub" data-sub="quiz" class="ktab${subTab === 'quiz' ? ' active' : ''}" role="tab" aria-selected="${subTab === 'quiz'}">🎯 电车问答</button>` +
      '</div>'
    );
  }

  function renderGallery(): string {
    const t = TRAIN_MODELS[activeIdx] || TRAIN_MODELS[0];
    const heroHtml =
      '<div class="tr-hero" id="trHero">' +
      '<div class="tr-nav">' +
      '<button class="ka-nav-btn" data-act="tr-prev" aria-label="上一辆电车">◀</button>' +
      `<div class="tr-nav-mid"><span class="ka-nav-info">第 ${activeIdx + 1} / ${TRAIN_MODELS.length} 辆</span>` +
      `<span class="tr-badge" style="background:${escAttr(t.accent)}">${escHtml(t.badge)}</span></div>` +
      '<button class="ka-nav-btn" data-act="tr-next" aria-label="下一辆电车">▶</button>' +
      '</div>' +
      '<div class="tr-photo-wrap">' +
      `<img class="tr-photo" src="${escAttr(t.img)}" alt="${escAttr(t.zhName)}" loading="eager" fetchpriority="high" decoding="async" />` +
      `<div class="tr-route-chip">🛤️ ${escHtml(t.route)}</div>` +
      '</div>' +
      '<div class="tr-title-row">' +
      '<div class="tr-title-main">' +
      `<div class="tr-jp">${escHtml(t.jpName)}</div>` +
      `<div class="tr-ro">${escHtml(t.ro)} · <span>${escHtml(t.kanji)}</span></div>` +
      `<div class="tr-zh">${escHtml(t.zhName)}</div>` +
      '</div>' +
      `<button class="btn primary tr-say-name" data-act="tr-say-name" data-i="${activeIdx}">🔊 听日语车名</button>` +
      '</div>' +
      '<div class="tr-fact-box">' +
      '<div class="tr-fact-head">' +
      '<span>💡 电车小知识</span>' +
      `<button class="tr-mini-btn" data-act="tr-say-fact" data-i="${activeIdx}">🔊 听老师讲</button>` +
      '</div>' +
      `<p class="tr-fact-text">${escHtml(t.fact)}</p>` +
      '</div>' +
      `<button class="ka-sent-card tr-sent-card" data-act="tr-say-sent" data-i="${activeIdx}">` +
      '<div class="ka-sent-main">' +
      `<div class="ka-sent-j">${escHtml(t.sent.j)}</div>` +
      `<div class="ka-sent-r">${escHtml(t.sent.r)}</div>` +
      `<div class="ka-sent-z">${escHtml(t.sent.z)}</div>` +
      '</div>' +
      '<span class="ka-pill-say">🔊 跟读例句</span>' +
      '</button>' +
      '</div>';

    const tokyoCount = TRAIN_MODELS.filter((m) => m.category === 'tokyo').length;
    const shinkansenCount = TRAIN_MODELS.filter((m) => m.category === 'shinkansen').length;
    const filtered = visibleModels();

    const filterHtml =
      '<div class="tr-filter-row" role="tablist" aria-label="按类别筛选名车">' +
      `<button class="tr-fpill${filter === 'all' ? ' active' : ''}" data-act="tr-filter" data-f="all">✨ 全部 (${TRAIN_MODELS.length})</button>` +
      `<button class="tr-fpill${filter === 'tokyo' ? ' active' : ''}" data-act="tr-filter" data-f="tokyo">🚃 东京城铁 (${tokyoCount})</button>` +
      `<button class="tr-fpill${filter === 'shinkansen' ? ' active' : ''}" data-act="tr-filter" data-f="shinkansen">🚄 新干线 (${shinkansenCount})</button>` +
      '</div>';

    const garageHtml =
      '<div class="kata-rowlabel">🚄 日本名车车库 · 点任意电车切换图鉴并听日语名字</div>' +
      filterHtml +
      '<div class="tr-garage">' +
      filtered
        .map(
          ({ m, idx }) =>
            `<button class="tr-thumb${idx === activeIdx ? ' active' : ''}" data-act="tr-pick" data-i="${idx}" style="--tr-accent:${escAttr(m.accent)}">` +
            `<div class="tr-thumb-img"><img src="${escAttr(toTrainThumbUrl(m.img))}" alt="${escAttr(m.zhName)}" loading="lazy" decoding="async" /></div>` +
            '<div class="tr-thumb-body">' +
            `<div class="tr-thumb-jp">${escHtml(m.jpName)}</div>` +
            `<div class="tr-thumb-zh">${escHtml(m.zhName.split('·')[0].trim())}</div>` +
            '</div>' +
            '</button>',
        )
        .join('') +
      '</div>';

    return heroHtml + garageHtml;
  }

  function renderVocab(): string {
    const groupsHtml = TRAIN_VOCAB_GROUPS.map(
      (grp, gi) =>
        `<div class="wa-section-title">${escHtml(grp.title)}</div>` +
        '<div class="wa-grid tr-vocab-grid">' +
        grp.items
          .map(
            (v, vi) =>
              `<button class="wa-card tr-v-card" data-act="tr-say-vocab" data-g="${gi}" data-i="${vi}">` +
              `<div class="tr-v-top"><span class="tr-v-emoji">${escHtml(v.e)}</span>` +
              (v.note ? `<span class="tr-v-note">${escHtml(v.note)}</span>` : '') +
              '</div>' +
              `<div class="wa-jp">${escHtml(v.j)}</div>` +
              `<div class="wa-ro">${escHtml(v.r)}</div>` +
              `<div class="wa-zh">${escHtml(v.z)}</div>` +
              '<span class="wa-say">🔊 听发音</span>' +
              '</button>',
          )
          .join('') +
        '</div>',
    ).join('');

    const annHtml =
      '<div class="wa-section-title">📢 日本车站真实广播 & 小司机口号 · 点卡片听整句</div>' +
      '<div class="wa-grid sentences tr-ann-grid">' +
      TRAIN_ANNOUNCEMENTS.map(
        (a, idx) =>
          `<button class="wa-card tr-ann-card" data-act="tr-say-ann" data-i="${idx}">` +
          `<div class="tr-ann-scene">${escHtml(a.e)} ${escHtml(a.scene)}</div>` +
          `<div class="wa-jp">${escHtml(a.j)}</div>` +
          `<div class="wa-ro">${escHtml(a.r)}</div>` +
          `<div class="wa-zh">${escHtml(a.z)}</div>` +
          '<span class="wa-say">🔊 听广播</span>' +
          '</button>',
      ).join('') +
      '</div>';

    return groupsHtml + annHtml;
  }

  function renderQuizIntro(): string {
    return (
      '<div class="ka-stage tr-quiz-stage">' +
      '<div class="math-intro-emoji">🚄🏆</div>' +
      '<div class="math-intro-title">小小电车博士 · 趣味闯关</div>' +
      `<div class="math-intro-sub">每次随机出 ${QUIZ_LEN} 道日本电车知识和日语听音题，答对赢星星放礼花！</div>` +
      '<button class="btn primary" data-act="tr-quiz-start">🚀 发车出发！</button>' +
      '</div>'
    );
  }

  function renderQuizQuestion(): string {
    const q = quizList[quizIdx];
    const item = q.item;
    const isListen = item.kind === 'listen';
    return (
      '<div class="ka-stage tr-quiz-stage">' +
      `<div class="dt-meta-bar"><span class="q-badge">第 ${quizIdx + 1} / ${QUIZ_LEN} 题</span><span class="q-score">答对 ${quizScore} 题</span></div>` +
      `<div class="quiz-bar"><i style="width:${(quizIdx / QUIZ_LEN) * 100}%"></i></div>` +
      (item.img
        ? `<div class="tr-quiz-img"><img src="${escAttr(item.img)}" alt="电车配图" /></div>`
        : '') +
      `<button class="speaker quiz-speaker" data-act="tr-quiz-play" aria-label="再听一遍">🔊</button>` +
      `<div class="ka-qtitle">${escHtml(item.prompt)}</div>` +
      (isListen ? '<div class="tr-quiz-hint">点上面的喇叭可以重复听日语读音哦</div>' : '') +
      '<div class="ka-opts tr-quiz-opts">' +
      q.options
        .map(
          (opt, oi) =>
            `<button class="ka-opt tr-quiz-opt" data-act="tr-quiz-choose" data-oi="${oi}">` +
            `<span class="tr-qo-main">${escHtml(opt.label)}</span>` +
            (opt.sub ? `<span class="tr-qo-sub">${escHtml(opt.sub)}</span>` : '') +
            '</button>',
        )
        .join('') +
      '</div>' +
      '<div class="k-msg tr-quiz-msg" id="trQuizMsg"></div>' +
      '</div>'
    );
  }

  function renderQuizFinish(): string {
    const stars = quizScore === QUIZ_LEN ? 5 : quizScore >= 4 ? 3 : quizScore >= 2 ? 2 : 1;
    const emoji = quizScore === QUIZ_LEN ? '🏆' : quizScore >= 4 ? '🎉' : '🚄';
    const msg =
      quizScore === QUIZ_LEN
        ? '全对！你是超级厉害的日本电车小博士！'
        : quizScore >= 4
          ? '太棒啦！再逛逛名车图鉴就能满分咯！'
          : '加油！先去名车图鉴和电车词语里多听几遍吧！';
    return (
      '<div class="ka-stage tr-quiz-stage">' +
      `<div class="math-intro-emoji">${emoji}</div>` +
      `<div class="math-intro-title">答对 ${quizScore} / ${QUIZ_LEN} 题</div>` +
      `<div class="result-stars">${'⭐'.repeat(stars)}</div>` +
      `<div class="result-msg">${escHtml(msg)}</div>` +
      '<div class="btn-row">' +
      '<button class="btn primary" data-act="tr-quiz-start">🔁 再闯一次关</button>' +
      '<button class="btn ghost" data-act="tr-sub" data-sub="gallery">🖼️ 回名车图鉴</button>' +
      '</div>' +
      '</div>'
    );
  }

  function playCurrentQuestion(): void {
    const q = quizList[quizIdx];
    if (!q) return;
    if (q.item.sayJa) {
      speakRichJaParts([q.item.sayJa, q.item.sayJa], 0.85);
    } else if (q.item.sayZh) {
      speakRichZh(q.item.sayZh, 0.94);
    }
  }

  function startQuiz(): void {
    stopAllSpeech();
    clearAppTimers();
    const picked = shuffle(TRAIN_QUIZ_BANK).slice(0, QUIZ_LEN);
    quizList = picked.map((item) => {
      const tagged = item.options.map((opt, idx) => ({ ...opt, isCorrect: idx === item.ans }));
      return { item, options: shuffle(tagged) };
    });
    quizIdx = 0;
    quizScore = 0;
    quizLocked = false;
    quizActive = true;
    render();
    scheduleTask(playCurrentQuestion, 300);
  }

  function handleChoose(btn: HTMLElement): void {
    if (quizLocked) return;
    quizLocked = true;
    const oi = parseInt(btn.dataset.oi || '0', 10);
    const q = quizList[quizIdx];
    if (!q) return;
    const chosen = q.options[oi];
    const msgEl = container.querySelector('#trQuizMsg');
    const allBtns = Array.from(container.querySelectorAll<HTMLElement>('.tr-quiz-opt'));
    const rightIdx = q.options.findIndex((o) => o.isCorrect);

    if (chosen?.isCorrect) {
      quizScore += 1;
      btn.classList.add('right');
      beep('ok');
      if (msgEl) msgEl.textContent = `🎉 答对啦！${q.item.explain}`;
    } else {
      btn.classList.add('wrong');
      if (allBtns[rightIdx]) allBtns[rightIdx].classList.add('right');
      beep('no');
      if (msgEl) msgEl.textContent = `💡 正确答案是「${q.options[rightIdx]?.label || ''}」。${q.item.explain}`;
      recordWrong({
        module: 'kata',
        category: '日本电车',
        question: q.item.sayJa ? `电车日语听音「${q.item.sayJa}」` : q.item.prompt,
        correctAnswer: q.options[rightIdx]?.label || '',
        userAnswer: chosen?.label || '',
      });
    }

    scheduleTask(() => {
      quizIdx += 1;
      quizLocked = false;
      if (quizIdx >= QUIZ_LEN) {
        const stars = quizScore === QUIZ_LEN ? 5 : quizScore >= 4 ? 3 : quizScore >= 2 ? 2 : 1;
        addStars(stars);
        recordEvent({
          module: 'kata',
          action: 'train-quiz-finish',
          title: '日语 · 日本电车小博士问答',
          score: quizScore,
          total: QUIZ_LEN,
          stars,
          detail: `答对 ${quizScore} / ${QUIZ_LEN} 题`,
        });
        render();
        if (quizScore >= 4) confetti(40);
      } else {
        render();
        scheduleTask(playCurrentQuestion, 300);
      }
    }, 1850);
  }

  function preloadAdjacent(): void {
    const list = visibleModels();
    if (list.length <= 1) return;
    const pos = Math.max(0, list.findIndex((x) => x.idx === activeIdx));
    const prev = list[(pos - 1 + list.length) % list.length]?.m;
    const next = list[(pos + 1) % list.length]?.m;
    if (next) preloadTrainImage(next.img);
    if (prev) preloadTrainImage(prev.img);
  }

  function render(): void {
    let bodyHtml = '';
    if (subTab === 'gallery') {
      bodyHtml = renderGallery();
    } else if (subTab === 'vocab') {
      bodyHtml = renderVocab();
    } else if (!quizActive) {
      bodyHtml = renderQuizIntro();
    } else if (quizIdx >= QUIZ_LEN) {
      bodyHtml = renderQuizFinish();
    } else {
      bodyHtml = renderQuizQuestion();
    }
    container.innerHTML = renderSubTabs() + bodyHtml;
    if (subTab === 'gallery') {
      preloadAdjacent();
    }
  }

  function handleAction(act: string, t: HTMLElement): boolean {
    if (!act.startsWith('tr-')) return false;
    switch (act) {
      case 'tr-sub': {
        stopAllSpeech();
        clearAppTimers();
        subTab = (t.dataset.sub as TrainSubTab) || 'gallery';
        if (subTab !== 'quiz') quizActive = false;
        render();
        return true;
      }
      case 'tr-filter': {
        stopAllSpeech();
        filter = (t.dataset.f as TrainFilter) || 'all';
        const list = visibleModels();
        if (list.length && !list.some((x) => x.idx === activeIdx)) {
          activeIdx = list[0].idx;
        }
        render();
        return true;
      }
      case 'tr-prev':
      case 'tr-next': {
        stopAllSpeech();
        const list = visibleModels();
        const pos = Math.max(0, list.findIndex((x) => x.idx === activeIdx));
        const nextPos = (pos + (act === 'tr-next' ? 1 : -1) + list.length) % list.length;
        activeIdx = list[nextPos]?.idx ?? 0;
        render();
        const m = TRAIN_MODELS[activeIdx];
        if (m) speakRichJaParts([m.jpName], 0.85);
        return true;
      }
      case 'tr-pick': {
        stopAllSpeech();
        activeIdx = parseInt(t.dataset.i || '0', 10) || 0;
        render();
        const hero = container.querySelector('#trHero');
        scrollCardIntoView(hero);
        const m = TRAIN_MODELS[activeIdx];
        if (m) speakRichJaParts([m.jpName], 0.85);
        return true;
      }
      case 'tr-say-name': {
        const m = TRAIN_MODELS[parseInt(t.dataset.i || '0', 10) || activeIdx];
        if (m) speakRichJaParts([m.jpName, m.jpName], 0.84);
        return true;
      }
      case 'tr-say-fact': {
        const m = TRAIN_MODELS[parseInt(t.dataset.i || '0', 10) || activeIdx];
        if (m) speakRichZh(`${m.zhName}。${m.fact}`, 0.94);
        return true;
      }
      case 'tr-say-sent': {
        const m = TRAIN_MODELS[parseInt(t.dataset.i || '0', 10) || activeIdx];
        if (m) speakRichJaParts([m.sent.j], 0.85);
        return true;
      }
      case 'tr-say-vocab': {
        const g = parseInt(t.dataset.g || '0', 10);
        const i = parseInt(t.dataset.i || '0', 10);
        const v = TRAIN_VOCAB_GROUPS[g]?.items[i];
        if (v) speakRichJaParts([v.j, v.j], 0.84);
        return true;
      }
      case 'tr-say-ann': {
        const a = TRAIN_ANNOUNCEMENTS[parseInt(t.dataset.i || '0', 10)];
        if (a) speakRichJaParts([a.j], 0.86);
        return true;
      }
      case 'tr-quiz-start': {
        startQuiz();
        return true;
      }
      case 'tr-quiz-play': {
        playCurrentQuestion();
        return true;
      }
      case 'tr-quiz-choose': {
        handleChoose(t);
        return true;
      }
      default:
        return false;
    }
  }

  return { render, handleAction };
}
