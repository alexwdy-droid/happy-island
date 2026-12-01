#!/usr/bin/env python3
"""将 26个字母练习v3.0.html 的样式、模板与 8 个模块无损拆分为独立懒加载 React/Vite 模块。"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE_HTML = ROOT.parent / "26个字母练习v3.0.html"
SRC = ROOT / "src"


def slice_lines(lines: list[str], start: int, end: int) -> str:
    """1-based inclusive line slice."""
    return "".join(lines[start - 1 : end])


def extract_section_inner(html: str, screen_id: str) -> str:
    start_m = re.search(
        rf'<section\s+class="screen[^"]*"\s+id="screen-{re.escape(screen_id)}"[^>]*>',
        html,
    )
    if not start_m:
        raise RuntimeError(f"Missing section screen-{screen_id}")
    pos = start_m.end()
    depth = 1
    for m in re.finditer(r"<section\b|</section>", html[pos:]):
        if m.group(0).startswith("<section"):
            depth += 1
        else:
            depth -= 1
            if depth == 0:
                return html[pos : pos + m.start()].strip()
    raise RuntimeError(f"Unclosed section screen-{screen_id}")


def extract_css_blocks(lines: list[str]) -> None:
    styles_dir = SRC / "styles"
    styles_dir.mkdir(parents=True, exist_ok=True)

    # 基础公共样式 + 跨模块共享的通用组件样式（.seg/.panel-card/.mod-head/.rule-*/.chips/.btn/.round/.quiz-*/.reward-mask）
    base_parts = [
        slice_lines(lines, 17, 98),    # vars, body, app, hero, tabs, buttons
        slice_lines(lines, 139, 171),  # trace-bar, round, reward-mask, trace-tag, seg
        slice_lines(lines, 279, 318),  # home menu, panel-card, mod-head
        slice_lines(lines, 469, 492),  # py-tabs, rule-list, rule-card, chips, rule-foot (shared by pinyin & phonics)
        slice_lines(lines, 718, 750),  # confetti, voice-tip, touch & reduced-motion
    ]
    loading_css = """
 /* ===== 懒加载登岛过渡 ===== */
 .island-loading{
  display:flex;flex-direction:column;align-items:center;justify-content:center;
  min-height:280px;gap:12px;color:var(--muted);font-weight:700;font-size:15px;
 }
 .island-loading-spinner{font-size:44px;animation:breathe 1.4s ease-in-out infinite}
 @keyframes breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
 @keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
"""
    base_css = "@layer base, modules, responsive;\n\n@layer base {\n" + "\n".join(base_parts) + loading_css + "\n}\n"
    (styles_dir / "base.css").write_text(base_css, encoding="utf-8")

    responsive_css = "@layer responsive {\n" + slice_lines(lines, 902, 1000) + "\n}\n"
    (styles_dir / "responsive.css").write_text(responsive_css, encoding="utf-8")

    # 8 个模块的专属样式（全部放在 @layer modules 中，按需随模块 JS 一同加载，且永远不会覆盖 @layer responsive）
    module_css_ranges: dict[str, list[tuple[int, int]]] = {
        "letters": [(99, 138), (172, 278)],
        "word": [(319, 383)],
        "hanzi": [(384, 447), (792, 830)],
        "pinyin": [(448, 538)],
        "math": [(539, 624)],
        "kata": [(625, 717)],
        "phonics": [(751, 791)],
        "essay": [(831, 901)],
    }
    for mod, ranges in module_css_ranges.items():
        mod_dir = SRC / "modules" / mod
        mod_dir.mkdir(parents=True, exist_ok=True)
        content = "\n".join(slice_lines(lines, s, e) for s, e in ranges)
        (mod_dir / f"{mod}.css").write_text(
            f"@layer modules {{\n{content}\n}}\n", encoding="utf-8"
        )
    print("[OK] 已拆分 base.css, responsive.css 以及 8 个模块独立 CSS")


def extract_switch_cases(lines: list[str], cases: list[str]) -> str:
    """从原事件总入口 switch (act) 提取指定 case 块。"""
    switch_text = slice_lines(lines, 6072, 6800)
    # 按 case 'xxx': 切分
    pattern = re.compile(r"(?=^    case '([^']+)':)", re.M)
    positions = [(m.start(), m.group(1)) for m in pattern.finditer(switch_text)]
    blocks: dict[str, str] = {}
    for idx, (pos, name) in enumerate(positions):
        end = positions[idx + 1][0] if idx + 1 < len(positions) else switch_text.rfind("  }")
        blocks[name] = switch_text[pos:end]

    out: list[str] = []
    # 合并穿透 case（例如 trace-prev / trace-next, ka-prev / ka-next）
    for c in cases:
        if c not in blocks:
            raise RuntimeError(f"Case '{c}' not found in switch")
        out.append(blocks[c])
    return "".join(out)


def write_module_files(mod_id: str, html: str, controller_js: str) -> None:
    mod_dir = SRC / "modules" / mod_id
    mod_dir.mkdir(parents=True, exist_ok=True)

    (mod_dir / "template.ts").write_text(
        f"export const templateHtml = {json.dumps(html, ensure_ascii=False)};\n",
        encoding="utf-8",
    )
    (mod_dir / "controller.js").write_text(controller_js, encoding="utf-8")
    (mod_dir / "controller.d.ts").write_text(
        "export declare function mount(root: HTMLElement): () => void;\n",
        encoding="utf-8",
    )
    (mod_dir / "index.tsx").write_text(
        f"""import {{ LegacyIslandHost }} from '../../core/LegacyIslandHost';
import './{mod_id}.css';
import {{ templateHtml }} from './template';
import {{ mount }} from './controller';

export default function {mod_id.capitalize()}Island() {{
  return <LegacyIslandHost id="{mod_id}" html={{templateHtml}} mount={{mount}} />;
}}
""",
        encoding="utf-8",
    )


def build_letters(lines: list[str], full_html: str) -> None:
    html = extract_section_inner(full_html, "letters")
    data_part = slice_lines(lines, 1529, 1560)
    say_part = slice_lines(lines, 1594, 1599)
    say_fns = slice_lines(lines, 1746, 1756)
    body_part = slice_lines(lines, 1805, 2491)
    cases = extract_switch_cases(
        lines,
        [
            "letter", "speak-letter", "go-trace", "sing",
            "trace-prev", "trace-next", "trace-guide", "trace-clear", "trace-done",
            "listen-play", "listen-choose", "match-tile", "match-new",
            "quiz-start", "quiz-play", "quiz-choose",
            "write-clear", "write-check", "write-yes", "write-no", "review",
        ],
    )

    js = f"""import {{ addStars }} from '../../core/stars';
import {{ beep, confetti }} from '../../core/sfx';
import {{ speakSeq, stopAllSpeech }} from '../../core/speech';
import {{ clearAppTimers, onClearTimers, scheduleTask }} from '../../core/timers';
import {{ resizeCanvasPair, shuffle }} from '../../core/dom';

{data_part}
{say_part}
{say_fns}

export function mount(root) {{
  const state = {{
    letter: 0,
    traceIdx: 0,
    showGuide: true,
    view: 'learn',
  }};

{body_part}

  const offTimers = onClearTimers(() => {{
    if (M.locked && M.selected.length) {{
      M.selected.forEach((el) => el.classList.remove('pending', 'bad'));
      M.selected = [];
      M.locked = false;
    }}
    traceLocked = false;
  }});

  const onClick = (e) => {{
    const tab = e.target.closest('.tab');
    if (tab && root.contains(tab)) {{
      setView(tab.dataset.view);
      return;
    }}
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {{
{cases}
    }}
  }};
  root.addEventListener('click', onClick);

  let rzTimer = null;
  const relayout = () => {{
    if (views.trace.classList.contains('active')) fitCanvases(false);
    if (
      views.quiz.classList.contains('active') &&
      T.started &&
      !T.done &&
      T.list[T.idx] &&
      T.list[T.idx].type === 'write'
    ) {{
      setupWriteCanvas(W.revealed, true);
    }}
  }};
  const onResize = () => {{
    clearTimeout(rzTimer);
    rzTimer = setTimeout(relayout, 180);
  }};
  const onOrient = () => {{
    setTimeout(relayout, 320);
    setTimeout(relayout, 680);
  }};
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onOrient);
  if (window.visualViewport) {{
    window.visualViewport.addEventListener('resize', onResize);
  }}

  renderLearn();
  renderTrace();
  if (document.fonts && document.fonts.ready) {{
    document.fonts.ready.then(() => {{
      if (root.isConnected && views.trace.classList.contains('active')) fitCanvases(false);
    }});
  }}

  return () => {{
    clearTimeout(rzTimer);
    offTimers();
    root.removeEventListener('click', onClick);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onOrient);
    if (window.visualViewport) {{
      window.visualViewport.removeEventListener('resize', onResize);
    }}
  }};
}}
"""
    write_module_files("letters", html, js)


def build_math(lines: list[str], full_html: str) -> None:
    html = extract_section_inner(full_html, "math")
    # 数学模块不需要内部再定义 speakZhSeq（已在 core/speech.ts 统一提供）
    part1 = slice_lines(lines, 2546, 2583)
    part2 = slice_lines(lines, 2620, 3289)
    body = part1 + "\n" + part2
    # 将 setInterval / clearInterval 接入托管定时器
    body = body.replace("mathSpeedIv = setInterval(", "mathSpeedIv = trackInterval(")
    body = body.replace("clearInterval(mathSpeedIv);", "clearTrackedInterval(mathSpeedIv);")

    cases = extract_switch_cases(
        lines,
        [
            "math-mode", "math-sub", "math-level", "math-start", "math-retry-wrong",
            "math-play", "math-choose", "math-kt", "math-kt-play", "math-kt-row",
            "math-kt-mask", "math-speed-start", "math-sp-key", "math-sp-skip",
        ],
    )

    js = f"""import {{ addStars }} from '../../core/stars';
import {{ beep, confetti }} from '../../core/sfx';
import {{ speakZh, speakZhSeq, stopAllSpeech }} from '../../core/speech';
import {{ clearAppTimers, clearTrackedInterval, onClearTimers, scheduleTask, trackInterval }} from '../../core/timers';
import {{ shuffle }} from '../../core/dom';

export function mount(root) {{
{body}

  const offTimers = onClearTimers(() => {{
    if (mathSpeedIv) {{
      clearTrackedInterval(mathSpeedIv);
      mathSpeedIv = null;
    }}
  }});

  const onClick = (e) => {{
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {{
{cases}
    }}
  }};
  const onKeyDown = (e) => {{
    if (mathMode === 'speed' && SP.running) {{
      if (e.key >= '0' && e.key <= '9') {{ e.preventDefault(); onSpeedKey(e.key); }}
      else if (e.key === 'Backspace') {{ e.preventDefault(); onSpeedKey('del'); }}
      else if (e.key === 'Enter') {{ e.preventDefault(); onSpeedKey('ok'); }}
    }}
  }};

  root.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeyDown);

  setMathMode(mathMode);

  return () => {{
    SP.running = false;
    offTimers();
    root.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKeyDown);
  }};
}}
"""
    write_module_files("math", html, js)


def build_phonics(lines: list[str], full_html: str) -> None:
    html = extract_section_inner(full_html, "phonics")
    # 跳过 L3416-L3494（PH_AUDIO 内联 Base64 与旧播放函数已剥离至 public/audio/phonics/*.m4a + core/phonicsAudio.ts）
    part1 = slice_lines(lines, 3290, 3415)
    part2 = slice_lines(lines, 3495, 3603)
    cases = extract_switch_cases(
        lines,
        [
            "ph-mode", "ph-sym", "ph-sym-say", "ph-word", "ph-cvc",
            "ph-lt-say", "ph-cvc-play", "ph-combo-open", "ph-combo-say",
        ],
    )
    cases = cases.replace("gen === speechGen", "gen === getSpeechGen()")

    js = f"""import {{ getSpeechGen, speakSeq, stopAllSpeech }} from '../../core/speech';
import {{ PH_IPA_MAP, playIpa, playPhonemeKeys }} from '../../core/phonicsAudio';
import {{ clearAppTimers, scheduleTask }} from '../../core/timers';
import {{ scrollCardIntoView }} from '../../core/dom';

{part1}

export function mount(root) {{
  let phMode = 'class', phSel = 0, phComboSel = 0, phCvcIdx = 0, phBuilt = false;

{part2}

  const onClick = (e) => {{
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {{
{cases}
    }}
  }};
  root.addEventListener('click', onClick);

  initPhonics();
  setPhMode(phMode);

  return () => {{
    root.removeEventListener('click', onClick);
  }};
}}
"""
    write_module_files("phonics", html, js)


def build_kata(lines: list[str], full_html: str) -> None:
    html = extract_section_inner(full_html, "kata")
    # L3604-L3693 是纯静态数据，L3694-L3704 是 DOM 引用与状态，L3705-L3775 已移入 core/speech.ts，L3776-L4062 是逻辑
    part_data = slice_lines(lines, 3604, 3693)
    part_state_and_logic = slice_lines(lines, 3694, 3704) + "\n" + slice_lines(lines, 3776, 4062)
    cases = extract_switch_cases(
        lines,
        [
            "kata-mode", "ka-script", "ka-flip", "ka-prev", "ka-next",
            "ka-open", "ka-say-kana", "ka-say-all", "ka-say-ex",
            "ka-say-word", "ka-say-sent", "ka-start", "ka-play",
            "ka-choose", "ka-review", "wa-say",
        ],
    )

    js = f"""import {{ addStars }} from '../../core/stars';
import {{ beep, confetti }} from '../../core/sfx';
import {{ speakJa, speakJaParts, stopAllSpeech }} from '../../core/speech';
import {{ clearAppTimers, scheduleTask }} from '../../core/timers';
import {{ scrollCardIntoView, shuffle }} from '../../core/dom';

{part_data}

export function mount(root) {{
{part_state_and_logic}

  const onClick = (e) => {{
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {{
{cases}
    }}
  }};
  root.addEventListener('click', onClick);

  setKaMode(kaMode);

  return () => {{
    root.removeEventListener('click', onClick);
  }};
}}
"""
    write_module_files("kata", html, js)


def build_essay(lines: list[str], full_html: str) -> None:
    html = extract_section_inner(full_html, "essay")
    # L4102-L4634（去掉末尾全局 document.addEventListener('input', ...) 改绑到 root）
    body = slice_lines(lines, 4102, 4634)
    cases = extract_switch_cases(
        lines,
        [
            "es-mode", "es-exp-pick", "es-exp-step", "es-exp-all", "es-exp-reset",
            "es-exp-say", "es-try-say", "es-bank-cat", "es-say-text", "es-fav",
            "es-genre", "es-insert", "es-compose", "es-read-mine", "es-save-work",
            "es-copy-work", "es-clear-draft", "es-work-say", "es-work-load",
            "es-work-del", "es-quiz-start", "es-quiz-retry", "es-quiz-choose",
        ],
    )

    js = f"""import {{ addStars }} from '../../core/stars';
import {{ beep, confetti }} from '../../core/sfx';
import {{ showVoiceTip, speakZh, stopAllSpeech }} from '../../core/speech';
import {{ clearAppTimers, scheduleTask }} from '../../core/timers';
import {{ scrollCardIntoView, shuffle }} from '../../core/dom';

export function mount(root) {{
{body}

  const onInput = (e) => {{
    if (!e.target || !e.target.id) return;
    if (e.target.id === 'esTitle' || /^esPart[0-3]$/.test(e.target.id)) {{
      esSyncDraftFromDom();
      const total = esDraft.parts.reduce((acc, s) => acc + esCountChars(s), 0);
      const el = document.getElementById('esCharTotal');
      if (el) el.textContent = '已写 ' + total + ' 字';
    }}
  }};
  const onClick = (e) => {{
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {{
{cases}
    }}
  }};

  root.addEventListener('input', onInput);
  root.addEventListener('click', onClick);

  setEsMode(esMode);

  return () => {{
    root.removeEventListener('input', onInput);
    root.removeEventListener('click', onClick);
  }};
}}
"""
    write_module_files("essay", html, js)


def build_word(lines: list[str], full_html: str) -> None:
    html = extract_section_inner(full_html, "word")
    body = slice_lines(lines, 4646, 5050)
    cases = extract_switch_cases(
        lines,
        [
            "w-level", "word-open", "word-say", "word-spell", "word-sent",
            "w-say", "w-ltr", "w-slot", "w-del", "w-shuffle", "w-check",
            "w-say-sent", "w-say-zh",
        ],
    )

    js = f"""import {{ addStars }} from '../../core/stars';
import {{ beep, confetti }} from '../../core/sfx';
import {{ speakSeq, speakZh }} from '../../core/speech';
import {{ scheduleTask }} from '../../core/timers';
import {{ scrollCardIntoView, shuffle }} from '../../core/dom';

export function mount(root) {{
{body}

  const onClick = (e) => {{
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {{
{cases}
    }}
  }};
  root.addEventListener('click', onClick);

  renderWords();

  return () => {{
    root.removeEventListener('click', onClick);
  }};
}}
"""
    write_module_files("word", html, js)


def build_hanzi(lines: list[str], full_html: str) -> None:
    html = extract_section_inner(full_html, "hanzi")
    # L5052 是 384 KB 的 const HZ_STROKE = {...}，跳过它，改用 loadStrokeData() 按需加载！
    data_part = slice_lines(lines, 5054, 5247)
    logic_part = slice_lines(lines, 5248, 5473)

    # 将 renderStroke 中的 HZ_STROKE 替换为按需加载的 hzStrokeMap
    old_stroke_head = """function renderStroke(h){
  const strip = document.getElementById('hzSteps');
  if (!strip) return;
  hzStrokeList = HZ_STROKE[h.c] || [];"""
    new_stroke_head = """function renderStroke(h){
  const strip = document.getElementById('hzSteps');
  if (!strip) return;
  if (!hzStrokeMap){
    const infoEl = document.getElementById('hzStrokeInfo');
    if (infoEl) infoEl.textContent = '笔顺数据按需加载中...';
    strip.innerHTML = '<div class="hz-stroke-loading">正在加载标准笔顺数据...</div>';
    return;
  }
  hzStrokeList = hzStrokeMap[h.c] || [];"""
    if old_stroke_head not in logic_part:
        raise RuntimeError("Could not patch renderStroke in hanzi module")
    logic_part = logic_part.replace(old_stroke_head, new_stroke_head, 1)

    cases = extract_switch_cases(
        lines,
        [
            "hz-grade", "hz-type", "hz-open", "hz-say",
            "hz-prev", "hz-next", "hz-word", "hz-clear",
        ],
    )

    js = f"""import {{ speakZh }} from '../../core/speech';
import {{ resizeCanvasPair, scrollCardIntoView }} from '../../core/dom';
import {{ getCachedStrokes, loadStrokeData }} from '../../core/strokeData';

{data_part}

export function mount(root) {{
  let mounted = true;
  let hzStrokeMap = getCachedStrokes();

{logic_part}

  const onClick = (e) => {{
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {{
{cases}
    }}
  }};
  root.addEventListener('click', onClick);

  let rzTimer = null;
  const relayout = () => {{
    const cur = hzList()[hzIdx];
    if (cur) renderStroke(cur);
    fitHz(false);
  }};
  const onResize = () => {{
    clearTimeout(rzTimer);
    rzTimer = setTimeout(relayout, 180);
  }};
  const onOrient = () => {{
    setTimeout(relayout, 320);
    setTimeout(relayout, 680);
  }};
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onOrient);
  if (window.visualViewport) {{
    window.visualViewport.addEventListener('resize', onResize);
  }}

  renderHanzi();

  if (!hzStrokeMap) {{
    loadStrokeData()
      .then((data) => {{
        hzStrokeMap = data;
        if (!mounted) return;
        const cur = hzList()[hzIdx];
        if (cur) renderStroke(cur);
      }})
      .catch(() => {{
        if (!mounted) return;
        const strip = document.getElementById('hzSteps');
        if (strip) strip.innerHTML = '<div class="hz-stroke-loading">笔顺数据加载失败，请刷新重试</div>';
      }});
  }}

  return () => {{
    mounted = false;
    clearTimeout(rzTimer);
    root.removeEventListener('click', onClick);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onOrient);
    if (window.visualViewport) {{
      window.visualViewport.removeEventListener('resize', onResize);
    }}
  }};
}}
"""
    write_module_files("hanzi", html, js)


def build_pinyin(lines: list[str], full_html: str) -> None:
    html = extract_section_inner(full_html, "pinyin")
    body = slice_lines(lines, 5474, 6059)
    cases = extract_switch_cases(
        lines,
        [
            "py-mode", "pt-start", "pt-again", "reward-claim", "reward-close",
            "pt-play", "pt-pick", "pt-next", "pt-check", "pt-write-check",
            "say-rule", "say-rhyme", "say-zh", "tone-choose", "tone-restart",
            "py-cat", "py-open", "py-say",
        ],
    )

    js = f"""import {{ addStars }} from '../../core/stars';
import {{ beep, confetti }} from '../../core/sfx';
import {{ speakZh, stopAllSpeech }} from '../../core/speech';
import {{ clearAppTimers, scheduleTask }} from '../../core/timers';
import {{ scrollCardIntoView, shuffle }} from '../../core/dom';

export function mount(root) {{
{body}

  const onClick = (e) => {{
    if (e.target.classList && e.target.classList.contains('reward-mask')) {{
      closePyReward();
      return;
    }}
    const t = e.target.closest('[data-act]');
    if (!t) return;
    // 允许处理弹窗 reward-mask 内的按钮（弹窗挂载于 document.body）
    const inReward = Boolean(t.closest('.reward-mask'));
    if (!inReward && !root.contains(t)) return;
    const act = t.dataset.act;
    switch (act) {{
{cases}
    }}
  }};
  const onKeyDown = (e) => {{
    if (e.key === 'Escape' && document.querySelector('.reward-mask')) {{
      closePyReward();
      return;
    }}
    if (e.key === 'Enter' && e.target && e.target.id === 'ptInput') {{
      e.preventDefault();
      const btn =
        document.querySelector('#pyTest [data-act="pt-write-check"]') ||
        document.querySelector('#pyTest [data-act="pt-next"]');
      if (btn) btn.click();
    }}
  }};

  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKeyDown);

  setPyMode(pyMode);

  return () => {{
    closePyReward();
    document.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKeyDown);
  }};
}}
"""
    write_module_files("pinyin", html, js)


def main() -> None:
    full_html = SOURCE_HTML.read_text(encoding="utf-8")
    lines = full_html.splitlines(keepends=True)

    extract_css_blocks(lines)
    build_letters(lines, full_html)
    build_math(lines, full_html)
    build_phonics(lines, full_html)
    build_kata(lines, full_html)
    build_essay(lines, full_html)
    build_word(lines, full_html)
    build_hanzi(lines, full_html)
    build_pinyin(lines, full_html)
    print("[OK] 全部 8 个学习岛模块拆分完成！")


if __name__ == "__main__":
    main()
