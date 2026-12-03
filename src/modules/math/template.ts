export const templateHtml = `<div class="panel-card">
      <div class="mod-head">
        <h2>🔢 数学乐园</h2>
        <p>同步小学人教版 1～4 年级（二年级推荐主攻 ★★ 进阶档）：口诀表、加减乘除、电车时刻表、单位余数与 60 秒极速</p>
      </div>

      <div class="seg" id="mathModes" role="tablist">
        <button data-act="math-mode" data-mode="table" class="on" role="tab" aria-selected="true">📋 口诀表</button>
        <button data-act="math-mode" data-mode="addsub" role="tab" aria-selected="false">➕➖ 加减</button>
        <button data-act="math-mode" data-mode="muldiv" role="tab" aria-selected="false">✖️➗ 乘除</button>
        <button data-act="math-mode" data-mode="compare" role="tab" aria-selected="false">⚖️ 比大小</button>
        <button data-act="math-mode" data-mode="clock" role="tab" aria-selected="false">🕒 钟表时刻</button>
        <button data-act="math-mode" data-mode="unitrem" role="tab" aria-selected="false">📏 单位余数</button>
        <button data-act="math-mode" data-mode="story" role="tab" aria-selected="false">📖 应用题</button>
        <button data-act="math-mode" data-mode="speed" role="tab" aria-selected="false">⚡ 60秒</button>
      </div>

      <!-- 九九口诀表（升级版：点阵图 + 四式家族 + 顺背一行 + 遮挡自测） -->
      <div id="mathTable">
        <div class="kt-now">
          <div class="kt-top">
            <button class="speaker kt-speaker" data-act="math-kt-play" aria-label="听当前口诀">🔊</button>
            <div class="kt-side">
              <div class="kt-rhyme" id="ktRhyme">三四十二</div>
              <div class="kt-zh" id="ktZh">4 × 3 = 12</div>
            </div>
          </div>
          <div class="kt-visual">
            <div class="kt-dots" id="ktDots" aria-label="乘法点阵图"></div>
            <div class="kt-family" id="ktFamily"></div>
          </div>
          <div class="kt-tools">
            <button class="kt-tool" id="ktRowBtn" data-act="math-kt-row">🎵 顺背第 4 行</button>
            <button class="kt-tool" id="ktMaskBtn" data-act="math-kt-mask">🙈 隐藏答案自测</button>
          </div>
        </div>
        <div class="kt-grid" id="ktGrid"></div>
        <p class="rule-foot">点格子听口诀并看点阵图；打开「隐藏答案自测」可以考考自己背熟了没有</p>
      </div>

      <!-- 闯关 / 应用题 / 极速区 -->
      <div id="mathQuiz" hidden>
        <div class="math-subbar" id="mathSubSeg" hidden></div>
        <div class="seg math-levels" id="mathLevels">
          <button data-act="math-level" data-lv="1" class="on">★ 基础 · 一~二上</button>
          <button data-act="math-level" data-lv="2">★★ 进阶 · 二年级</button>
          <button data-act="math-level" data-lv="3">★★★ 挑战 · 三~四</button>
        </div>
        <div class="math-stage" id="mathStage"></div>
      </div>
    </div>`;
