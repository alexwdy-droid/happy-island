export const templateHtml = `<div class="panel-card">
      <div class="mod-head">
        <h2>✍️ 小学作文工坊</h2>
        <p>严格按统编版 2～6 年级课标分层 · 扩句 · 好词 · 搭积木 · 同步闯关</p>
      </div>

      <div class="es-grade-bar" id="esGrades" role="tablist" aria-label="选择年级"></div>
      <div class="es-grade-meta" id="esGradeMeta"></div>

      <div class="seg" id="esModes" role="tablist">
        <button data-act="es-mode" data-mode="expand" class="on" role="tab" aria-selected="true">🌟 扩句魔法</button>
        <button data-act="es-mode" data-mode="bank" role="tab" aria-selected="false">🎨 好词百宝箱</button>
        <button data-act="es-mode" data-mode="build" role="tab" aria-selected="false">🧩 作文搭积木</button>
        <button data-act="es-mode" data-mode="quiz" role="tab" aria-selected="false">🔧 同步小医生</button>
      </div>

      <div id="esExpand"></div>
      <div id="esBank" hidden></div>
      <div id="esBuild" hidden></div>
      <div id="esQuiz" hidden></div>
    </div>`;
