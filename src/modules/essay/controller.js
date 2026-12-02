import { addStars } from '../../core/stars';
import { beep, confetti } from '../../core/sfx';
import { showVoiceTip, stopAllSpeech } from '../../core/speech';
import { speakRichZh as speakZh } from '../../core/aiTts';
import { clearAppTimers, scheduleTask } from '../../core/timers';
import { escAttr, scrollCardIntoView, shuffle } from '../../core/dom';
import { getCachedGradeHanzi, loadGradeHanzi } from '../../core/hanziData';
import { recordEvent, recordWrong, syncSnapshot } from '../../core/telemetry';
import { ESSAY_GRADE_DATA, ESSAY_GRADES } from './essayGradeData';

export function mount(root) {
  /* ===================== 小学作文工坊（2～6 年级统编版严格分层） ===================== */
  const esGradesEl = document.getElementById('esGrades');
  const esGradeMetaEl = document.getElementById('esGradeMeta');
  const esModesEl = document.getElementById('esModes');
  const esExpandEl = document.getElementById('esExpand');
  const esBankEl = document.getElementById('esBank');
  const esBuildEl = document.getElementById('esBuild');
  const esQuizEl = document.getElementById('esQuiz');

  function loadSavedGrade() {
    try {
      const n = parseInt(localStorage.getItem('es-grade') || '2', 10);
      if (ESSAY_GRADES.includes(n)) return n;
    } catch {
      // ignore
    }
    return 2;
  }

  function saveGrade(g) {
    try {
      localStorage.setItem('es-grade', String(g));
    } catch {
      // ignore
    }
  }

  let esGrade = loadSavedGrade();
  let esMode = 'expand';
  let esExpIdx = 0;
  let esExpSteps = [true, true, true, true];
  let esBankCat = 'upgrade';
  let esGenre = Object.keys(ESSAY_GRADE_DATA[esGrade].genres)[0];

  /* 课本词库状态（按年级按需加载人教版 hanzi-g2..g6.json） */
  let esTbTerm = '上';
  let esTbT1Only = true;
  let esTbQuery = '';
  let esTbLimit = 36;
  let esTbLoading = false;
  let esTbBatchSeed = 0;
  let esActivePart = 0;
  let alive = true;

  function extractTextbookWords(grade, term, t1Only) {
    const raw = getCachedGradeHanzi(grade);
    if (!raw || !raw.length) return null;
    const seen = new Set();
    const out = [];
    for (const h of raw) {
      if (h.term !== term) continue;
      if (t1Only && h.t !== '1') continue;
      const words = Array.isArray(h.words) ? h.words : [];
      for (const w of words) {
        const clean = String(w || '').trim();
        if (clean.length < 2 || clean.length > 4 || seen.has(clean)) continue;
        seen.add(clean);
        out.push({ w: clean, c: h.c, py: h.py, term: h.term, t: h.t });
      }
    }
    return out;
  }

  function ensureGradeHanziLoaded(grade) {
    if (getCachedGradeHanzi(grade)) return;
    esTbLoading = true;
    loadGradeHanzi(grade)
      .then(() => {
        esTbLoading = false;
        if (!alive || grade !== esGrade) return;
        if (esMode === 'bank' && esBankCat === 'textbook') renderEsBank();
        else if (esMode === 'build') renderBuildHelperDom();
      })
      .catch(() => {
        esTbLoading = false;
        if (!alive) return;
        if (esMode === 'bank' && esBankCat === 'textbook') renderEsBank();
        else if (esMode === 'build') renderBuildHelperDom();
      });
  }

  function getPack() {
    return ESSAY_GRADE_DATA[esGrade] || ESSAY_GRADE_DATA[2];
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderGradeHeader() {
    const pack = getPack();
    if (esGradesEl) {
      esGradesEl.innerHTML = ESSAY_GRADES.map((g) => {
        const p = ESSAY_GRADE_DATA[g];
        const on = g === esGrade;
        return (
          '<button type="button" class="es-grade-btn' +
          (on ? ' on' : '') +
          '" data-act="es-grade" data-g="' +
          g +
          '" role="tab" aria-selected="' +
          (on ? 'true' : 'false') +
          '">' +
          p.shortLabel +
          '</button>'
        );
      }).join('');
    }
    if (esGradeMetaEl) {
      esGradeMetaEl.innerHTML =
        '<div class="es-gm-top">' +
        '<span class="es-gm-tag">🎯 ' +
        escHtml(pack.stageTag) +
        '</span>' +
        '<span class="es-gm-words">参考字数：' +
        escHtml(pack.targetWords) +
        '</span>' +
        '</div>' +
        '<div class="es-gm-tip">' +
        escHtml(pack.focusTip) +
        '</div>';
    }
  }

  /* ---------- 1. 扩句魔法 ---------- */
  function buildExpandedText(item, steps) {
    let plain = '';
    let html = '';
    if (!steps[0] && !steps[1] && !steps[2] && !steps[3]) {
      return { plain: item.seed, html: escHtml(item.seed) };
    }
    if (steps[0]) {
      plain += item.s1;
      html += '<span class="es-c1">' + escHtml(item.s1) + '</span>';
    }
    if (steps[1]) {
      plain += item.s2;
      html += '<span class="es-c2">' + escHtml(item.s2) + '</span>';
    }
    plain += item.subj;
    html += '<b>' + escHtml(item.subj) + '</b>';
    if (steps[2]) {
      plain += item.s3;
      html += '<span class="es-c3">' + escHtml(item.s3) + '</span>';
    } else {
      const rest = item.seed.replace(item.subj, '').replace(/。$/, '');
      plain += rest + (steps[3] ? '，' : '。');
      html += escHtml(rest + (steps[3] ? '，' : '。'));
    }
    if (steps[3]) {
      plain += item.s4;
      html += '<span class="es-c4">' + escHtml(item.s4) + '</span>';
    } else if (steps[2]) {
      plain = plain.replace(/，$/, '。');
      html = html.replace(/，<\/span>$/, '。</span>');
    }
    return { plain, html };
  }

  function renderEsExpand() {
    const pack = getPack();
    const list = pack.expands;
    if (esExpIdx >= list.length) esExpIdx = 0;
    const item = list[esExpIdx] || list[0];
    const built = buildExpandedText(item, esExpSteps);
    const stepMeta = pack.stepLabels.map((m, k) => ({
      k,
      cls: 's' + (k + 1),
      title: m.title,
      sub: m.sub,
    }));

    esExpandEl.innerHTML =
      '<div class="es-chips-row">' +
      list
        .map(
          (x, i) =>
            '<button class="es-chip' +
            (i === esExpIdx ? ' on' : '') +
            '" data-act="es-exp-pick" data-i="' +
            i +
            '">' +
            escHtml(x.seed.replace(/。$/, '')) +
            '</button>',
        )
        .join('') +
      '</div>' +
      '<div class="es-stage">' +
      '<div class="es-seed-tag">' +
      escHtml(pack.label + ' · ' + item.tag) +
      ' · 原句：「' +
      escHtml(item.seed) +
      '」</div>' +
      '<div class="es-live" id="esLive">' +
      built.html +
      '</div>' +
      '<div class="es-step-grid">' +
      stepMeta
        .map(
          (m) =>
            '<button class="es-step-btn ' +
            m.cls +
            (esExpSteps[m.k] ? ' on' : '') +
            '" data-act="es-exp-step" data-k="' +
            m.k +
            '">' +
            '<b>' +
            (esExpSteps[m.k] ? '✅ ' : '➕ ') +
            escHtml(m.title) +
            '</b>' +
            '<small>' +
            escHtml(m.sub) +
            '</small>' +
            '</button>',
        )
        .join('') +
      '</div>' +
      '<div class="es-actions">' +
      '<button class="btn primary" data-act="es-exp-say">🔊 听读扩写句</button>' +
      '<button class="btn mint" data-act="es-exp-all">✨ 一键全开</button>' +
      '<button class="btn ghost" data-act="es-exp-reset">🔄 还原原句</button>' +
      '</div>' +
      '</div>' +
      '<div class="es-try">' +
      '<div class="es-try-h">✏️ 小试牛刀：' +
      escHtml(item.tryTip) +
      '</div>' +
      '<textarea class="es-ta" id="esTryInput" placeholder="在这里写一句你扩写的好句子吧…"></textarea>' +
      '<div class="es-actions">' +
      '<button class="btn ghost" data-act="es-try-say">🔊 读读我写的</button>' +
      '</div>' +
      '</div>';
  }

  /* ---------- 2. 好词好句百宝箱 ---------- */
  function esGetFavs() {
    try {
      return JSON.parse(localStorage.getItem('es-favs') || '[]') || [];
    } catch {
      return [];
    }
  }
  function esSaveFavs(arr) {
    try {
      localStorage.setItem('es-favs', JSON.stringify(arr));
    } catch {
      // ignore
    }
  }
  function esToggleFav(w, d, ex) {
    const list = esGetFavs();
    const idx = list.findIndex((x) => x.w === w);
    if (idx >= 0) list.splice(idx, 1);
    else list.unshift({ w, d, ex });
    esSaveFavs(list);
    syncSnapshot();
    renderEsBank();
  }

  function buildTextbookListHtml() {
    const pack = getPack();
    const favSet = new Set(esGetFavs().map((x) => x.w));
    const all = extractTextbookWords(esGrade, esTbTerm, esTbT1Only);
    if (all === null) {
      return (
        '<div class="es-stage" style="text-align:center"><div style="font-size:28px">📚</div><div class="es-wdesc" style="margin-top:6px">' +
        (esTbLoading
          ? '正在加载' + escHtml(pack.label) + '人教版课本词库…'
          : '课本词库加载中，请稍候…') +
        '</div></div>'
      );
    }
    const q = esTbQuery.trim();
    const matched = q ? all.filter((it) => it.w.includes(q) || it.c.includes(q)) : all;
    const slice = matched.slice(0, esTbLimit);
    const kindLabel = esTbT1Only ? '一类会写词' : '全部课本词';

    if (!slice.length) {
      return (
        '<div class="es-stage" style="text-align:center"><div class="es-wdesc">没有找到包含「' +
        escHtml(q) +
        '」的' +
        escHtml(pack.label + esTbTerm + '册' + kindLabel) +
        '，可以切换上下册或关闭“仅一类词”再找找哦！</div></div>'
      );
    }

    return (
      '<div class="es-tb-summary">' +
      escHtml(pack.label + esTbTerm + '册 · ' + kindLabel) +
      '：' +
      (q ? '找到 <b>' + matched.length + '</b> 个相关词' : '共 <b>' + matched.length + '</b> 个词') +
      '（显示前 ' +
      slice.length +
      ' 个）</div>' +
      '<div class="es-tb-grid">' +
      slice
        .map((it) => {
          const isFav = favSet.has(it.w);
          const desc =
            pack.label +
            it.term +
            '册课本词（' +
            (it.t === '1' ? '一类字' : '二类字') +
            '「' +
            it.c +
            '」' +
            it.py +
            '）';
          const ex = '试着在「作文搭积木」里用上「' + it.w + '」造一句生动的话吧！';
          return (
            '<div class="es-tb-card">' +
            '<div class="es-tb-main">' +
            '<span class="es-tb-word">' +
            escHtml(it.w) +
            '</span>' +
            '<span class="es-tb-py">' +
            escHtml(it.c + ' ' + it.py) +
            '</span>' +
            '</div>' +
            '<div class="es-wbtns">' +
            '<button class="es-mini" data-act="es-say-text" data-txt="' +
            escAttr(it.w) +
            '" title="朗读">🔊</button>' +
            '<button class="es-mini' +
            (isFav ? ' fav' : '') +
            '" data-act="es-fav" data-w="' +
            escAttr(it.w) +
            '" data-d="' +
            escAttr(desc) +
            '" data-ex="' +
            escAttr(ex) +
            '" title="收藏到灵感本">' +
            (isFav ? '★' : '☆') +
            '</button>' +
            '</div>' +
            '</div>'
          );
        })
        .join('') +
      '</div>' +
      (matched.length > slice.length
        ? '<div class="es-actions" style="justify-content:center"><button class="btn ghost" data-act="es-tb-more">👇 再多看 36 个课本词（剩余 ' +
          (matched.length - slice.length) +
          ' 个）</button></div>'
        : '')
    );
  }

  function renderEsBank() {
    const pack = getPack();
    const favs = esGetFavs();
    const favSet = new Set(favs.map((x) => x.w));
    const cats = [
      { id: 'upgrade', label: esGrade === 2 ? '🔄 叠词与生动词' : '🔄 普通词升级' },
      { id: 'textbook', label: '📚 课本词库' },
      { id: 'nature', label: esGrade >= 6 ? '🌿 环境烘托' : '🌿 写景四季' },
      { id: 'person', label: esGrade === 5 ? '🔎 说明与表达' : esGrade === 6 ? '🧭 写作技法' : '😊 写人写物' },
      { id: 'openclose', label: '✨ 开头与结尾' },
      { id: 'fav', label: '⭐ 灵感本(' + favs.length + ')' },
    ];
    let content = '';
    if (esBankCat === 'textbook') {
      ensureGradeHanziLoaded(esGrade);
      content =
        '<div class="es-tb-toolbar">' +
        '<div class="es-tb-pills">' +
        '<button type="button" class="es-tb-pill' +
        (esTbTerm === '上' ? ' on' : '') +
        '" data-act="es-tb-term" data-term="上">' +
        escHtml(pack.label) +
        '上册</button>' +
        '<button type="button" class="es-tb-pill' +
        (esTbTerm === '下' ? ' on' : '') +
        '" data-act="es-tb-term" data-term="下">' +
        escHtml(pack.label) +
        '下册</button>' +
        '<button type="button" class="es-tb-pill' +
        (esTbT1Only ? ' on' : '') +
        '" data-act="es-tb-t1" data-t1="1">一类会写词</button>' +
        '<button type="button" class="es-tb-pill' +
        (!esTbT1Only ? ' on' : '') +
        '" data-act="es-tb-t1" data-t1="0">全部课本词</button>' +
        '</div>' +
        '<input type="search" class="es-input es-tb-search" id="esTbSearch" placeholder="🔍 搜索' +
        escAttr(pack.label) +
        '课本词语（如：花、雨、春、电）" value="' +
        escAttr(esTbQuery) +
        '">' +
        '</div>' +
        '<div id="esTbList">' +
        buildTextbookListHtml() +
        '</div>';
    } else if (esBankCat === 'fav') {
      if (!favs.length) {
        content =
          '<div class="es-stage" style="text-align:center"><div style="font-size:36px">📓</div><div style="font-weight:800;margin-top:6px;color:#522FA8">灵感本还是空的</div><div class="es-wdesc" style="margin-top:4px">在前面几个分类里，看到喜欢的词语点「☆ 收藏」，写作文时就能随时翻看啦！</div></div>';
      } else {
        content =
          '<div class="es-up-grid">' +
          favs
            .map(
              (it) =>
                '<div class="es-wcard">' +
                '<div class="es-wcard-top"><span class="es-word">' +
                escHtml(it.w) +
                '</span>' +
                '<div class="es-wbtns">' +
                '<button class="es-mini" data-act="es-say-text" data-txt="' +
                escAttr(it.w + '，' + it.ex) +
                '">🔊</button>' +
                '<button class="es-mini fav" data-act="es-fav" data-w="' +
                escAttr(it.w) +
                '" data-d="' +
                escAttr(it.d) +
                '" data-ex="' +
                escAttr(it.ex) +
                '">★</button>' +
                '</div>' +
                '</div>' +
                '<div class="es-wdesc">' +
                escHtml(it.d) +
                '</div>' +
                '<div class="es-wex">' +
                escHtml(it.ex) +
                '</div>' +
                '</div>',
            )
            .join('') +
          '</div>';
      }
    } else {
      const groups = pack.bank[esBankCat] || [];
      content =
        '<div class="es-bank-list">' +
        groups
          .map(
            (g) =>
              '<div class="es-upgrade-card">' +
              '<div class="es-up-head">' +
              (esBankCat === 'upgrade'
                ? '<span class="es-plain">普通词：' +
                  escHtml(g.plain) +
                  '</span><span class="es-up-arrow">➜ ' +
                  escHtml(pack.label) +
                  '升级好词：</span>'
                : '<span class="es-seed-tag" style="margin:0">' + escHtml(g.plain) + '</span>') +
              '</div>' +
              '<div class="es-up-grid">' +
              g.items
                .map((it) => {
                  const isFav = favSet.has(it.w);
                  return (
                    '<div class="es-wcard">' +
                    '<div class="es-wcard-top"><span class="es-word">' +
                    escHtml(it.w) +
                    '</span>' +
                    '<div class="es-wbtns">' +
                    '<button class="es-mini" data-act="es-say-text" data-txt="' +
                    escAttr(it.w + '。' + it.ex) +
                    '">🔊</button>' +
                    '<button class="es-mini' +
                    (isFav ? ' fav' : '') +
                    '" data-act="es-fav" data-w="' +
                    escAttr(it.w) +
                    '" data-d="' +
                    escAttr(it.d) +
                    '" data-ex="' +
                    escAttr(it.ex) +
                    '">' +
                    (isFav ? '★' : '☆') +
                    '</button>' +
                    '</div>' +
                    '</div>' +
                    '<div class="es-wdesc">' +
                    escHtml(it.d) +
                    '</div>' +
                    '<div class="es-wex">' +
                    escHtml(it.ex) +
                    '</div>' +
                    '</div>'
                  );
                })
                .join('') +
              '</div>' +
              '</div>',
          )
          .join('') +
        '</div>';
    }
    esBankEl.innerHTML =
      '<div class="es-chips-row">' +
      cats
        .map(
          (c) =>
            '<button class="es-chip' +
            (c.id === esBankCat ? ' on' : '') +
            '" data-act="es-bank-cat" data-cat="' +
            c.id +
            '">' +
            c.label +
            '</button>',
        )
        .join('') +
      '</div>' +
      content;
  }

  /* ---------- 3. 作文搭积木（按年级统编版必考题型） ---------- */
  const esDraft = { title: '', parts: ['', '', '', ''], composed: false };

  function esCountChars(str) {
    return String(str || '').replace(/\s+/g, '').length;
  }
  function esGetWorks() {
    try {
      return JSON.parse(localStorage.getItem('es-works') || '[]') || [];
    } catch {
      return [];
    }
  }
  function esSaveWorks(arr) {
    try {
      localStorage.setItem('es-works', JSON.stringify(arr));
    } catch {
      // ignore
    }
  }
  function esSyncDraftFromDom() {
    const t = document.getElementById('esTitle');
    if (t) esDraft.title = t.value;
    for (let i = 0; i < 4; i++) {
      const ta = document.getElementById('esPart' + i);
      if (ta) esDraft.parts[i] = ta.value;
    }
  }

  function getActiveGenre() {
    const genres = getPack().genres;
    if (!genres[esGenre]) {
      esGenre = Object.keys(genres)[0];
    }
    return genres[esGenre];
  }

  function buildTextbookHelperHtml() {
    const pack = getPack();
    const all = extractTextbookWords(esGrade, esTbTerm, true);
    const favs = esGetFavs().slice(0, 6);
    const batchSize = 12;
    let chipsHtml = '';
    if (all === null) {
      chipsHtml = '<span class="es-wdesc">正在加载' + escHtml(pack.label) + '课本会写词语…</span>';
    } else if (!all.length) {
      chipsHtml = '<span class="es-wdesc">当前学期暂无课本词语</span>';
    } else {
      const start = (esTbBatchSeed * batchSize) % all.length;
      const batch = [];
      for (let i = 0; i < Math.min(batchSize, all.length); i++) {
        batch.push(all[(start + i) % all.length]);
      }
      chipsHtml = batch
        .map(
          (it) =>
            '<button type="button" class="es-tb-ins-chip" data-act="es-tb-insert" data-w="' +
            escAttr(it.w) +
            '">➕ ' +
            escHtml(it.w) +
            '</button>',
        )
        .join('');
    }
    const favHtml = favs.length
      ? '<div class="es-tb-fav-row"><span class="es-tb-fav-lab">⭐ 灵感本：</span>' +
        favs
          .map(
            (f) =>
              '<button type="button" class="es-tb-ins-chip fav" data-act="es-tb-insert" data-w="' +
              escAttr(f.w) +
              '">➕ ' +
              escHtml(f.w) +
              '</button>',
          )
          .join('') +
        '</div>'
      : '';

    return (
      '<div class="es-tb-helper-head">' +
      '<b>📚 ' +
      escHtml(pack.label + esTbTerm + '册') +
      '课本词语小助手</b>' +
      '<div class="es-tb-helper-tools">' +
      '<span class="es-tb-target" id="esTbTarget">点词插入第 ' +
      (esActivePart + 1) +
      ' 段</span>' +
      '<button type="button" class="es-mini' +
      (esTbTerm === '上' ? ' fav' : '') +
      '" data-act="es-tb-term-build" data-term="上">上册</button>' +
      '<button type="button" class="es-mini' +
      (esTbTerm === '下' ? ' fav' : '') +
      '" data-act="es-tb-term-build" data-term="下">下册</button>' +
      '<button type="button" class="es-mini" data-act="es-tb-shuffle">🎲 换一批</button>' +
      '</div>' +
      '</div>' +
      '<div class="es-tb-ins-row">' +
      chipsHtml +
      '</div>' +
      favHtml
    );
  }

  function renderBuildHelperDom() {
    const box = document.getElementById('esBuildTbHelper');
    if (box) box.innerHTML = buildTextbookHelperHtml();
  }

  function renderEsBuild() {
    const pack = getPack();
    const g = getActiveGenre();
    ensureGradeHanziLoaded(esGrade);
    const works = esGetWorks();
    const totalChars = esDraft.parts.reduce((acc, s) => acc + esCountChars(s), 0);
    const isNoteOrLetter = g.id === 'note' || g.id === 'letter';

    let previewHtml = '';
    if (esDraft.composed) {
      const title = (esDraft.title || g.defTitle).trim();
      const paras = esDraft.parts
        .map((p, idx) => ({ text: p.trim(), idx }))
        .filter((x) => Boolean(x.text));
      if (paras.length) {
        previewHtml =
          '<div class="es-preview" id="esPreview">' +
          '<div class="es-preview-title">《' +
          escHtml(title) +
          '》</div>' +
          paras
            .map(({ text, idx }) => {
              const noIndent = isNoteOrLetter && (idx === 0 || idx === 3);
              const alignRight = isNoteOrLetter && idx === 3;
              const style = noIndent
                ? ' style="text-indent:0;' + (alignRight ? 'text-align:right;' : '') + '"'
                : '';
              return (
                '<p class="es-preview-p"' +
                style +
                '>' +
                escHtml(text).replace(/\n/g, '<br>') +
                '</p>'
              );
            })
            .join('') +
          '<div class="es-preview-meta">' +
          escHtml(pack.label) +
          ' · 共 ' +
          totalChars +
          ' 字（本年级目标 ' +
          escHtml(pack.targetWords) +
          '）· 小作者：等等</div>' +
          '<div class="es-actions" style="justify-content:center">' +
          '<button class="btn primary" data-act="es-read-mine">🔊 朗读我的作文</button>' +
          '<button class="btn mint" data-act="es-save-work">💾 保存到作品集</button>' +
          '<button class="btn ghost" data-act="es-copy-work">📋 复制全文</button>' +
          '</div>' +
          '</div>';
      }
    }

    const savedHtml = works.length
      ? '<div class="es-saved-wrap"><div class="es-block-h"><b>📚 我的作品集（' +
        works.length +
        ' 篇）</b><span>保存在本设备并同步家长看板</span></div>' +
        works
          .map(
            (w, i) =>
              '<div class="es-saved-item">' +
              '<div class="es-saved-top"><b>《' +
              escHtml(w.title) +
              '》</b><span>' +
              (w.gradeLabel ? escHtml(w.gradeLabel) + ' · ' : '') +
              escHtml(w.date) +
              ' · ' +
              w.chars +
              ' 字</span></div>' +
              '<div class="es-saved-body">' +
              escHtml(w.text) +
              '</div>' +
              '<div class="es-actions" style="margin-top:4px">' +
              '<button class="es-mini" data-act="es-work-say" data-i="' +
              i +
              '">🔊 朗读</button>' +
              '<button class="es-mini" data-act="es-work-load" data-i="' +
              i +
              '">✏️ 继续编辑</button>' +
              '<button class="es-mini" data-act="es-work-del" data-i="' +
              i +
              '">🗑 删除</button>' +
              '</div>' +
              '</div>',
          )
          .join('') +
        '</div>'
      : '';

    esBuildEl.innerHTML =
      '<div class="es-chips-row">' +
      Object.keys(pack.genres)
        .map(
          (k) =>
            '<button class="es-chip' +
            (k === esGenre ? ' on' : '') +
            '" data-act="es-genre" data-g="' +
            k +
            '">' +
            escHtml(pack.genres[k].label) +
            '</button>',
        )
        .join('') +
      '</div>' +
      '<div class="es-block">' +
      '<div class="es-block-h"><b>🏷️ ' +
      (esGrade === 2 ? '写话题目' : '作文题目') +
      '</b><span id="esCharTotal">已写 ' +
      totalChars +
      ' 字 · 目标 ' +
      escHtml(pack.targetWords) +
      '</span></div>' +
      '<input class="es-input" id="esTitle" placeholder="给你的作品起个好听的题目，如：' +
      escAttr(g.defTitle) +
      '" value="' +
      escAttr(esDraft.title) +
      '">' +
      '</div>' +
      '<div class="es-tb-helper" id="esBuildTbHelper">' +
      buildTextbookHelperHtml() +
      '</div>' +
      g.steps
        .map(
          (st, i) =>
            '<div class="es-block">' +
            '<div class="es-block-h"><b>' +
            escHtml(st.name) +
            '</b><span>' +
            escHtml(st.q) +
            '</span></div>' +
            '<div class="es-hints">' +
            st.hints
              .map(
                (h, hi) =>
                  '<button class="es-hint-chip" data-act="es-insert" data-p="' +
                  i +
                  '" data-h="' +
                  hi +
                  '">➕ ' +
                  escHtml(h) +
                  '</button>',
              )
              .join('') +
            '</div>' +
            '<textarea class="es-ta" id="esPart' +
            i +
            '" placeholder="点上面蓝色灵感句可以直接填入，也可以自己发挥哦…">' +
            escHtml(esDraft.parts[i]) +
            '</textarea>' +
            '</div>',
        )
        .join('') +
      '<div class="es-actions">' +
      '<button class="btn primary" data-act="es-compose">✨ 合成我的' +
      (esGrade === 2 ? '写话' : '作文') +
      '</button>' +
      '<button class="btn ghost" data-act="es-clear-draft">🧹 清空重写</button>' +
      '</div>' +
      '<div class="math-fb" id="esBuildFb" style="min-height:24px;padding-top:8px"></div>' +
      previewHtml +
      savedHtml;
  }

  /* ---------- 4. 同步小医生闯关（按年级严格匹配考点） ---------- */
  const EQ = {
    list: [],
    idx: 0,
    score: 0,
    wrong: [],
    started: false,
    done: false,
    locked: false,
    isRetry: false,
  };

  function esQuizBestKey(g) {
    return 'es-quiz-best-g' + g;
  }
  function esQuizBest(g = esGrade) {
    try {
      return parseInt(localStorage.getItem(esQuizBestKey(g)) || '0', 10) || 0;
    } catch {
      return 0;
    }
  }
  function esSetQuizBest(v, g = esGrade) {
    try {
      if (v > esQuizBest(g)) localStorage.setItem(esQuizBestKey(g), String(v));
      const legacy = parseInt(localStorage.getItem('es-quiz-best') || '0', 10) || 0;
      if (v > legacy) localStorage.setItem('es-quiz-best', String(v));
    } catch {
      // ignore
    }
  }

  function renderEsQuizIntro() {
    const pack = getPack();
    EQ.started = false;
    EQ.done = false;
    EQ.locked = false;
    esQuizEl.innerHTML =
      '<div class="math-stage">' +
      '<div class="math-intro-emoji">🔧</div>' +
      '<div class="math-intro-title">' +
      escHtml(pack.quizTitle) +
      '</div>' +
      '<div class="math-intro-desc">一共 ' +
      pack.quiz.length +
      ' 道' +
      escHtml(pack.label) +
      '必考题：<br>' +
      escHtml(pack.quizDesc) +
      '</div>' +
      '<div class="btn-row"><button class="btn primary" data-act="es-quiz-start">开始' +
      escHtml(pack.label) +
      '闯关</button></div>' +
      '<div class="math-best">' +
      escHtml(pack.label) +
      '最好成绩 ' +
      esQuizBest() +
      ' / ' +
      pack.quiz.length +
      '</div>' +
      '</div>';
  }

  function startEsQuiz(retryList) {
    const pack = getPack();
    stopAllSpeech();
    clearAppTimers();
    EQ.isRetry = Array.isArray(retryList) && retryList.length > 0;
    EQ.list = EQ.isRetry ? retryList.slice() : shuffle(pack.quiz).slice(0, 10);
    EQ.idx = 0;
    EQ.score = 0;
    EQ.wrong = [];
    EQ.started = true;
    EQ.done = false;
    EQ.locked = false;
    renderEsQuizQ();
  }

  function renderEsQuizQ() {
    if (!EQ.started || EQ.done) return;
    const pack = getPack();
    const total = EQ.list.length;
    if (EQ.idx >= total) {
      finishEsQuiz();
      return;
    }
    const q = EQ.list[EQ.idx];
    esQuizEl.innerHTML =
      '<div class="math-meta"><span>' +
      escHtml(pack.label) +
      ' · ' +
      (EQ.isRetry ? '错题重练' : '同步小医生闯关') +
      '</span>' +
      '<span>第 ' +
      (EQ.idx + 1) +
      ' / ' +
      total +
      ' 题　得分 <b>' +
      EQ.score +
      '</b></span></div>' +
      '<div class="quiz-bar"><i style="width:' +
      (EQ.idx / total) * 100 +
      '%"></i></div>' +
      '<div class="es-q-box">' +
      '<div class="es-q-tag">' +
      escHtml(q.tag) +
      '</div>' +
      '<div class="es-q-text">' +
      escHtml(q.q) +
      '</div>' +
      '<div class="es-actions" style="margin-top:8px"><button class="es-mini" data-act="es-say-text" data-txt="' +
      escAttr(q.q) +
      '">🔊 听题目</button></div>' +
      '</div>' +
      '<div class="es-q-opts">' +
      q.opts
        .map(
          (opt, i) =>
            '<button class="es-q-opt" data-act="es-quiz-choose" data-i="' +
            i +
            '">' +
            ['A', 'B', 'C', 'D'][i] +
            '. ' +
            escHtml(opt) +
            '</button>',
        )
        .join('') +
      '</div>' +
      '<div class="math-fb" id="esQuizFb"></div>';
  }

  function onEsQuizChoose(btn) {
    if (EQ.locked || EQ.done || !EQ.started) return;
    const pack = getPack();
    const q = EQ.list[EQ.idx];
    const pick = +btn.dataset.i;
    const fb = document.getElementById('esQuizFb');
    const all = esQuizEl.querySelectorAll('.es-q-opt');
    EQ.locked = true;
    all.forEach((b) => {
      b.disabled = true;
    });
    if (pick === q.ans) {
      btn.classList.add('right');
      EQ.score += 1;
      addStars(2);
      beep('ok');
      confetti(14);
      if (fb) fb.textContent = '✅ 答对啦！' + q.exp;
    } else {
      btn.classList.add('wrong');
      EQ.wrong.push(q);
      recordWrong({
        module: 'essay',
        category: pack.label + ' · ' + (q.tag || '写话与作文'),
        question: q.q,
        correctAnswer: (q.opts && q.opts[q.ans]) || String(q.ans),
        userAnswer: (q.opts && q.opts[pick]) || '',
      });
      beep('no');
      if (all[q.ans]) all[q.ans].classList.add('right');
      if (fb) fb.textContent = '💡 解析：' + q.exp;
    }
    scheduleTask(() => {
      EQ.locked = false;
      EQ.idx += 1;
      renderEsQuizQ();
    }, 2300);
  }

  function finishEsQuiz() {
    const pack = getPack();
    EQ.done = true;
    EQ.locked = true;
    const total = EQ.list.length;
    const score = EQ.score;
    const rate = total ? score / total : 0;
    const stars = rate >= 0.9 ? 5 : rate >= 0.7 ? 3 : rate >= 0.5 ? 2 : 1;
    addStars(stars);
    recordEvent({
      module: 'essay',
      action: 'quiz-finish',
      title: '作文工坊 · ' + pack.quizTitle,
      score,
      total,
      stars,
      detail: EQ.wrong.length ? '错题 ' + EQ.wrong.length + ' 道' : '全部答对',
    });
    if (!EQ.isRetry) esSetQuizBest(score);
    const msg =
      score === total
        ? '太厉害了，你就是' + pack.label + '作文小医生冠军！'
        : rate >= 0.7
          ? '很棒！已经掌握了大部分' + pack.label + '写作技巧'
          : '多练一轮，写作文时一定能越写越生动！';
    esQuizEl.innerHTML =
      '<div class="math-stage">' +
      '<div class="math-intro-emoji">' +
      (rate >= 0.9 ? '🏆' : rate >= 0.7 ? '🎉' : '💪') +
      '</div>' +
      '<div class="math-intro-title">答对 ' +
      score +
      ' / ' +
      total +
      ' 题</div>' +
      '<div class="result-stars">' +
      '⭐'.repeat(stars) +
      '</div>' +
      '<div class="result-msg">' +
      escHtml(msg) +
      '</div>' +
      '<div class="btn-row">' +
      '<button class="btn primary" data-act="es-quiz-start">🔁 再测一轮</button>' +
      (EQ.wrong.length
        ? '<button class="btn mint" data-act="es-quiz-retry">🎯 只练错题（' + EQ.wrong.length + '道）</button>'
        : '') +
      '</div>' +
      (!EQ.isRetry
        ? '<div class="math-best">' +
          escHtml(pack.label) +
          '最好成绩 ' +
          esQuizBest() +
          ' / ' +
          total +
          '</div>'
        : '') +
      '</div>';
    if (rate >= 0.7) confetti(40);
  }

  function setEsGrade(g) {
    if (!ESSAY_GRADE_DATA[g] || g === esGrade) return;
    stopAllSpeech();
    clearAppTimers();
    esGrade = g;
    saveGrade(g);
    esExpIdx = 0;
    esExpSteps = [true, true, true, true];
    esGenre = Object.keys(ESSAY_GRADE_DATA[g].genres)[0];
    esDraft.composed = false;
    esTbQuery = '';
    esTbLimit = 36;
    esTbBatchSeed = 0;
    esActivePart = 0;
    ensureGradeHanziLoaded(g);
    renderGradeHeader();
    setEsMode(esMode);
  }

  function setEsMode(m) {
    stopAllSpeech();
    clearAppTimers();
    esMode = m;
    Array.from(esModesEl.children).forEach((b) => {
      const on = b.dataset.mode === m;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    esExpandEl.hidden = m !== 'expand';
    esBankEl.hidden = m !== 'bank';
    esBuildEl.hidden = m !== 'build';
    esQuizEl.hidden = m !== 'quiz';
    if (m === 'expand') renderEsExpand();
    else if (m === 'bank') renderEsBank();
    else if (m === 'build') renderEsBuild();
    else renderEsQuizIntro();
  }

  const onInput = (e) => {
    if (!e.target || !e.target.id) return;
    if (e.target.id === 'esTbSearch') {
      esTbQuery = e.target.value;
      esTbLimit = 60;
      const listEl = document.getElementById('esTbList');
      if (listEl) listEl.innerHTML = buildTextbookListHtml();
      return;
    }
    if (e.target.id === 'esTitle' || /^esPart[0-3]$/.test(e.target.id)) {
      esSyncDraftFromDom();
      const pack = getPack();
      const total = esDraft.parts.reduce((acc, s) => acc + esCountChars(s), 0);
      const el = document.getElementById('esCharTotal');
      if (el) el.textContent = '已写 ' + total + ' 字 · 目标 ' + pack.targetWords;
    }
  };

  const onFocusIn = (e) => {
    if (!e.target || !e.target.id) return;
    const m = /^esPart([0-3])$/.exec(e.target.id);
    if (m) {
      esActivePart = parseInt(m[1], 10) || 0;
      const lbl = document.getElementById('esTbTarget');
      if (lbl) lbl.textContent = '点词插入第 ' + (esActivePart + 1) + ' 段';
    }
  };

  const onClick = (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {
      case 'es-grade': {
        const g = parseInt(t.dataset.g, 10);
        setEsGrade(g);
        break;
      }
      case 'es-mode': {
        setEsMode(t.dataset.mode);
        break;
      }
      case 'es-exp-pick': {
        esExpIdx = parseInt(t.dataset.i, 10) || 0;
        esExpSteps = [true, true, true, true];
        renderEsExpand();
        break;
      }
      case 'es-exp-step': {
        const k = parseInt(t.dataset.k, 10);
        esExpSteps[k] = !esExpSteps[k];
        renderEsExpand();
        break;
      }
      case 'es-exp-all': {
        esExpSteps = [true, true, true, true];
        renderEsExpand();
        const itAll = getPack().expands[esExpIdx];
        if (itAll) speakZh(buildExpandedText(itAll, esExpSteps).plain, 0.9);
        break;
      }
      case 'es-exp-reset': {
        esExpSteps = [false, false, false, false];
        renderEsExpand();
        break;
      }
      case 'es-exp-say': {
        const itSay = getPack().expands[esExpIdx];
        if (itSay) speakZh(buildExpandedText(itSay, esExpSteps).plain, 0.9);
        break;
      }
      case 'es-try-say': {
        const inp = document.getElementById('esTryInput');
        const txt = inp ? inp.value.trim() : '';
        if (txt) speakZh(txt, 0.9);
        else showVoiceTip('先在输入框里写一句你的仿写句子吧 ✏️', 'es-try-empty');
        break;
      }
      case 'es-bank-cat': {
        esBankCat = t.dataset.cat;
        esTbLimit = 36;
        renderEsBank();
        break;
      }
      case 'es-tb-term': {
        esTbTerm = t.dataset.term === '下' ? '下' : '上';
        esTbLimit = 36;
        renderEsBank();
        break;
      }
      case 'es-tb-t1': {
        esTbT1Only = t.dataset.t1 === '1';
        esTbLimit = 36;
        renderEsBank();
        break;
      }
      case 'es-tb-more': {
        esTbLimit += 36;
        const listEl = document.getElementById('esTbList');
        if (listEl) listEl.innerHTML = buildTextbookListHtml();
        break;
      }
      case 'es-tb-term-build': {
        esTbTerm = t.dataset.term === '下' ? '下' : '上';
        esTbBatchSeed = 0;
        renderBuildHelperDom();
        break;
      }
      case 'es-tb-shuffle': {
        esTbBatchSeed += 1;
        renderBuildHelperDom();
        break;
      }
      case 'es-tb-insert': {
        esSyncDraftFromDom();
        const word = t.dataset.w || '';
        if (word) {
          const pIdx = Math.min(3, Math.max(0, esActivePart));
          esDraft.parts[pIdx] = (esDraft.parts[pIdx] ? esDraft.parts[pIdx] : '') + word;
          const ta = document.getElementById('esPart' + pIdx);
          if (ta) {
            ta.value = esDraft.parts[pIdx];
            ta.focus();
          }
          const pack = getPack();
          const total = esDraft.parts.reduce((acc, s) => acc + esCountChars(s), 0);
          const el = document.getElementById('esCharTotal');
          if (el) el.textContent = '已写 ' + total + ' 字 · 目标 ' + pack.targetWords;
        }
        break;
      }
      case 'es-say-text': {
        if (t.dataset.txt) speakZh(t.dataset.txt, 0.9);
        break;
      }
      case 'es-fav': {
        esToggleFav(t.dataset.w, t.dataset.d, t.dataset.ex);
        break;
      }
      case 'es-genre': {
        esSyncDraftFromDom();
        esGenre = t.dataset.g;
        esDraft.composed = false;
        renderEsBuild();
        break;
      }
      case 'es-insert': {
        esSyncDraftFromDom();
        const pIdx = parseInt(t.dataset.p, 10) || 0;
        const hIdx = parseInt(t.dataset.h, 10) || 0;
        const gCur = getActiveGenre();
        const hint = gCur && gCur.steps[pIdx] && gCur.steps[pIdx].hints[hIdx];
        if (hint) {
          esDraft.parts[pIdx] = (esDraft.parts[pIdx] ? esDraft.parts[pIdx] : '') + hint;
          const ta = document.getElementById('esPart' + pIdx);
          if (ta) {
            ta.value = esDraft.parts[pIdx];
            ta.focus();
          }
          const pack = getPack();
          const total = esDraft.parts.reduce((acc, s) => acc + esCountChars(s), 0);
          const el = document.getElementById('esCharTotal');
          if (el) el.textContent = '已写 ' + total + ' 字 · 目标 ' + pack.targetWords;
        }
        break;
      }
      case 'es-compose': {
        esSyncDraftFromDom();
        const pack = getPack();
        const chars = esDraft.parts.reduce((acc, s) => acc + esCountChars(s), 0);
        if (chars < 10) {
          const fb = document.getElementById('esBuildFb');
          if (fb) fb.textContent = '✏️ 至少先写 10 个字（或点蓝色灵感句填入）再合成作品哦！';
          beep('no');
          break;
        }
        esDraft.composed = true;
        renderEsBuild();
        beep('ok');
        if (chars >= pack.starCharThreshold) {
          addStars(3);
          confetti(26);
        }
        const pv = document.getElementById('esPreview');
        if (pv) scrollCardIntoView(pv);
        break;
      }
      case 'es-read-mine': {
        const gR = getActiveGenre();
        const title = (esDraft.title || gR.defTitle).trim();
        const body = esDraft.parts
          .map((p) => p.trim())
          .filter(Boolean)
          .join('。');
        if (body) speakZh(title + '。' + body, 0.9);
        break;
      }
      case 'es-save-work': {
        esSyncDraftFromDom();
        const pack = getPack();
        const gS = getActiveGenre();
        const title = (esDraft.title || gS.defTitle).trim();
        const paras = esDraft.parts.map((p) => p.trim()).filter(Boolean);
        if (!paras.length) break;
        const text = paras.join('\n');
        const chars = esCountChars(text);
        const now = new Date();
        const date = now.getMonth() + 1 + '月' + now.getDate() + '日';
        const works = esGetWorks();
        works.unshift({
          title,
          text,
          parts: esDraft.parts.slice(),
          genre: esGenre,
          grade: esGrade,
          gradeLabel: pack.label,
          chars,
          date,
        });
        esSaveWorks(works.slice(0, 30));
        recordEvent({
          module: 'essay',
          action: 'essay-save',
          title: pack.label + '保存作文《' + title + '》',
          stars: 0,
          detail: '共 ' + chars + ' 字',
        });
        syncSnapshot();
        beep('ok');
        confetti(22);
        renderEsBuild();
        const fb = document.getElementById('esBuildFb');
        if (fb) fb.textContent = '✅ 已保存到「我的作品集」啦！';
        break;
      }
      case 'es-copy-work': {
        const gC = getActiveGenre();
        const title = (esDraft.title || gC.defTitle).trim();
        const text =
          '《' +
          title +
          '》\n' +
          esDraft.parts
            .map((p) => p.trim())
            .filter(Boolean)
            .map((p) => '　　' + p)
            .join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard
            .writeText(text)
            .then(() => {
              const fb = document.getElementById('esBuildFb');
              if (fb) fb.textContent = '📋 已复制全文，可以粘贴发给爸爸妈妈或老师啦！';
            })
            .catch(() => {});
        } else {
          const fb = document.getElementById('esBuildFb');
          if (fb) fb.textContent = '可以长按上方作文卡片选中复制哦';
        }
        break;
      }
      case 'es-clear-draft': {
        esDraft.title = '';
        esDraft.parts = ['', '', '', ''];
        esDraft.composed = false;
        renderEsBuild();
        break;
      }
      case 'es-work-say': {
        const w = esGetWorks()[parseInt(t.dataset.i, 10)];
        if (w) speakZh(w.title + '。' + w.text, 0.9);
        break;
      }
      case 'es-work-load': {
        const w = esGetWorks()[parseInt(t.dataset.i, 10)];
        if (w) {
          if (w.grade && ESSAY_GRADE_DATA[w.grade]) {
            esGrade = w.grade;
            saveGrade(esGrade);
            renderGradeHeader();
          }
          const genres = getPack().genres;
          esGenre = w.genre && genres[w.genre] ? w.genre : Object.keys(genres)[0];
          esDraft.title = w.title || '';
          esDraft.parts =
            Array.isArray(w.parts) && w.parts.length === 4
              ? w.parts.slice()
              : [w.text || '', '', '', ''];
          esDraft.composed = true;
          renderEsBuild();
          scrollCardIntoView(esBuildEl);
        }
        break;
      }
      case 'es-work-del': {
        const works = esGetWorks();
        const idx = parseInt(t.dataset.i, 10);
        if (idx >= 0 && idx < works.length) {
          works.splice(idx, 1);
          esSaveWorks(works);
          renderEsBuild();
        }
        break;
      }
      case 'es-quiz-start': {
        startEsQuiz();
        break;
      }
      case 'es-quiz-retry': {
        if (EQ.wrong.length) startEsQuiz(EQ.wrong);
        break;
      }
      case 'es-quiz-choose': {
        onEsQuizChoose(t);
        break;
      }
    }
  };

  root.addEventListener('input', onInput);
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('click', onClick);

  ensureGradeHanziLoaded(esGrade);
  renderGradeHeader();
  setEsMode(esMode);

  return () => {
    alive = false;
    root.removeEventListener('input', onInput);
    root.removeEventListener('focusin', onFocusIn);
    root.removeEventListener('click', onClick);
  };
}
