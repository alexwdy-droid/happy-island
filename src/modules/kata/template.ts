export const templateHtml = `<div class="panel-card">
      <div class="mod-head">
        <h2>🗾 日语入门：五十音 · 笔顺描红 · 日本电车馆</h2>
        <p>按「发音 → 笔顺描红 → 例子 → 词语 → 句子」学完 46 个平/片假名，还能逛日本电车图鉴、听车站广播学日语</p>
      </div>

      <div class="kata-tabs" id="kataModes" role="tablist" hidden>
        <button data-act="kata-mode" data-mode="learn" class="ktab active" role="tab" aria-selected="true">📖 认一认</button>
        <button data-act="kata-mode" data-mode="listen" class="ktab" role="tab" aria-selected="false">👂 听一听</button>
        <button data-act="kata-mode" data-mode="words" class="ktab" role="tab" aria-selected="false">💬 词语短句</button>
        <button data-act="kata-mode" data-mode="trains" class="ktab" role="tab" aria-selected="false">🚄 电车馆</button>
      </div>

      <div id="kataLearn">
        <div class="kata-tabs sub" id="kataScripts" role="tablist">
          <button data-act="ka-script" data-script="hira" class="ktab active" role="tab" aria-selected="true">あ 平假名</button>
          <button data-act="ka-script" data-script="kata" class="ktab" role="tab" aria-selected="false">ア 片假名</button>
        </div>
        <div class="ka-detail" id="kaDetail"></div>
        <div class="kata-rowlabel">五十音图 · 点任意假名切换四步学习卡</div>
        <div class="ka-grid" id="kaGrid"></div>
        <p class="rule-foot">平假名多用于日语原生词和语法；片假名多用于外来语（如 アイス、カメラ）。先听发音，再认例子、读词语、跟读句子</p>
      </div>

      <div id="kataListen" hidden>
        <div class="ka-stage" id="kaStage"></div>
      </div>

      <div id="kataWords" hidden>
        <div class="wa-section-title">🗣️ 常用词语 · 点卡片听发音（读两遍）</div>
        <div class="wa-grid" id="waGrid"></div>
        <div class="wa-section-title">✏️ 短句跟读 · 点卡片听整句</div>
        <div class="wa-grid sentences" id="sentGrid"></div>
      </div>

      <div id="kataTrains" hidden></div>
    </div>`;
