export const templateHtml = `<div class="panel-card">
  <div class="mod-head">
    <h2>🈶 汉字字词练习 · 人教版全套</h2>
    <p>完整收录 1～6 年级 12 册一类字（写字表）与二类字（识字表），全带标准笔顺与田字格描红</p>
  </div>
  <div class="hz-filter">
    <div class="hz-filter-row" id="hzGrades">
      <button class="hz-chip" data-act="hz-grade" data-g="1">一年级</button>
      <button class="hz-chip on" data-act="hz-grade" data-g="2">二年级</button>
      <button class="hz-chip" data-act="hz-grade" data-g="3">三年级</button>
      <button class="hz-chip" data-act="hz-grade" data-g="4">四年级</button>
      <button class="hz-chip" data-act="hz-grade" data-g="5">五年级</button>
      <button class="hz-chip" data-act="hz-grade" data-g="6">六年级</button>
      <button class="hz-chip custom-chip" data-act="hz-grade" data-g="custom">✍️ 自定义</button>
    </div>
    <div class="hz-filter-row" id="hzSubRow">
      <div class="hz-seg-group" id="hzTerms">
        <button class="hz-chip term on" data-act="hz-term" data-term="上">上册</button>
        <button class="hz-chip term" data-act="hz-term" data-term="下">下册</button>
        <button class="hz-chip term" data-act="hz-term" data-term="all">全学年</button>
      </div>
      <div class="hz-seg-group" id="hzTypes">
        <button class="hz-chip type on" data-act="hz-type" data-t="0">全部</button>
        <button class="hz-chip type" data-act="hz-type" data-t="1">一类 · 会写</button>
        <button class="hz-chip type" data-act="hz-type" data-t="2">二类 · 会认</button>
      </div>
    </div>
    <div class="hz-search-row" id="hzSearchRow">
      <input
        id="hzSearch"
        class="hz-search-input"
        type="search"
        placeholder="🔍 查汉字或拼音（如：睛 / jing，全小学 2997 字）"
        autocomplete="off"
        spellcheck="false"
      />
      <button type="button" class="hz-search-clear" id="hzSearchClear" data-act="hz-search-clear" hidden>清空</button>
      <span class="hz-count" id="hzCount"></span>
    </div>
    <div class="hz-custom-panel" id="hzCustomPanel" hidden>
      <div class="hz-custom-tip">📋 粘贴老师今天布置的生字或词语（自动配拼音、组词与笔顺，并同步到「自动报听写」）：</div>
      <textarea
        id="hzCustomInput"
        class="hz-custom-input"
        rows="2"
        placeholder="例：找哪宽眼睛肚皮孩跳  或  寻找 眼睛 肚皮 孩子 跳舞"
      ></textarea>
      <div class="hz-custom-actions">
        <button type="button" class="btn primary sm" data-act="hz-custom-apply">✅ 应用字单</button>
        <button type="button" class="btn ghost sm" data-act="hz-custom-demo">✨ 填入示例</button>
        <button type="button" class="btn ghost sm" data-act="hz-custom-clear">清空</button>
      </div>
    </div>
  </div>

  <div class="hz-detail" id="hzDetail"></div>

  <div class="hz-stroke-card">
    <div class="hz-stroke-head">
      <span>✍️ 笔顺 · 数字是顺序</span>
      <span class="hz-stroke-info" id="hzStrokeInfo"></span>
    </div>
    <div class="hz-steps" id="hzSteps"></div>
  </div>

  <div class="hz-wrap" id="hzWrap">
    <canvas id="hzBase"></canvas>
    <canvas id="hzInk"></canvas>
  </div>
  <div class="btn-row">
    <button class="btn ghost" data-act="hz-clear">🧽 清空</button>
    <button class="btn ghost" data-act="hz-prev">◀ 上一个</button>
    <button class="btn primary" data-act="hz-next">下一个 ▶</button>
  </div>
  <div class="hz-pages" id="hzPages" hidden></div>
  <div class="hz-grid" id="hzGrid"></div>
</div>`;
