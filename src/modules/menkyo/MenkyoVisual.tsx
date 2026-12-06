import type { ReactNode } from 'react';
import type { MenkyoQuestion } from './menkyoTypes';

export interface MenkyoVisualDef {
  id: string;
  tag: string;
  title: string;
  caption: string;
  render: () => ReactNode;
}

const C = {
  red: '#d92d20',
  blue: '#1570ef',
  yellow: '#f5b700',
  green: '#12b76a',
  road: '#475467',
  roadLight: '#667085',
  ink: '#1d2939',
  bg: '#f8fafc',
};

/* ==================== 1. 道路标志 SVG ==================== */

function SignClosed() {
  return (
    <svg viewBox="0 0 260 110" className="mk-vis-svg" role="img" aria-label="通行止め标志">
      <g transform="translate(80,55)">
        <circle r="40" fill="#fff" stroke={C.red} strokeWidth="9" />
        <line x1="-24" y1="-24" x2="24" y2="24" stroke={C.red} strokeWidth="8" />
        <line x1="24" y1="-24" x2="-24" y2="24" stroke={C.red} strokeWidth="8" />
      </g>
      <text x="140" y="48" fontSize="13" fontWeight="700" fill={C.ink}>通行止め</text>
      <text x="140" y="68" fontSize="11" fill="#475467">白底红框红叉（×）</text>
    </svg>
  );
}

function SignNoVehicles() {
  return (
    <svg viewBox="0 0 260 110" className="mk-vis-svg" role="img" aria-label="車両通行止め标志">
      <g transform="translate(80,55)">
        <circle r="40" fill="#fff" stroke={C.red} strokeWidth="9" />
        <line x1="-26" y1="26" x2="26" y2="-26" stroke={C.red} strokeWidth="8" />
      </g>
      <text x="140" y="48" fontSize="13" fontWeight="700" fill={C.ink}>車両通行止め</text>
      <text x="140" y="68" fontSize="11" fill="#475467">白底红框单斜杠（／）</text>
    </svg>
  );
}

function SignNoEntry() {
  return (
    <svg viewBox="0 0 260 110" className="mk-vis-svg" role="img" aria-label="車両進入禁止标志">
      <g transform="translate(80,55)">
        <circle r="40" fill={C.red} />
        <rect x="-26" y="-8" width="52" height="16" rx="2" fill="#fff" />
      </g>
      <text x="140" y="48" fontSize="13" fontWeight="700" fill={C.ink}>車両進入禁止</text>
      <text x="140" y="68" fontSize="11" fill="#475467">红底白色横杠（常见于单行道出口）</text>
    </svg>
  );
}

function SignOneWay() {
  return (
    <svg viewBox="0 0 260 110" className="mk-vis-svg" role="img" aria-label="一方通行标志">
      <rect x="28" y="30" width="96" height="50" rx="6" fill={C.blue} stroke="#fff" strokeWidth="2" />
      <polygon points="44,48 86,48 86,38 110,55 86,72 86,62 44,62" fill="#fff" />
      <text x="140" y="48" fontSize="13" fontWeight="700" fill={C.ink}>一方通行</text>
      <text x="140" y="68" fontSize="11" fill="#475467">蓝底白色单向长箭头</text>
    </svg>
  );
}

function SignDirOnly() {
  return (
    <svg viewBox="0 0 260 110" className="mk-vis-svg" role="img" aria-label="指定方向外進行禁止标志">
      <g transform="translate(80,55)">
        <circle r="40" fill={C.blue} />
        <polygon points="0,-28 14,-8 5,-8 5,26 -5,26 -5,-8 -14,-8" fill="#fff" />
      </g>
      <text x="140" y="46" fontSize="13" fontWeight="700" fill={C.ink}>指定方向外進行禁止</text>
      <text x="140" y="66" fontSize="11" fill="#475467">蓝底白箭头：仅允许沿箭头方向</text>
    </svg>
  );
}

function SignNoCross() {
  return (
    <svg viewBox="0 0 260 110" className="mk-vis-svg" role="img" aria-label="車両横断禁止标志">
      <g transform="translate(80,55)">
        <circle r="40" fill="#fff" stroke={C.red} strokeWidth="8" />
        <polygon points="-24,-6 6,-6 6,-15 24,0 6,15 6,6 -24,6" fill={C.blue} />
        <line x1="-25" y1="-25" x2="25" y2="25" stroke={C.red} strokeWidth="7" />
      </g>
      <text x="140" y="48" fontSize="13" fontWeight="700" fill={C.ink}>車両横断禁止</text>
      <text x="140" y="68" fontSize="11" fill="#475467">红圈斜杠 + 蓝色横向箭头</text>
    </svg>
  );
}

function SignNoUturn() {
  return (
    <svg viewBox="0 0 260 110" className="mk-vis-svg" role="img" aria-label="転回禁止标志">
      <g transform="translate(80,55)">
        <circle r="40" fill="#fff" stroke={C.red} strokeWidth="8" />
        <path d="M-12,20 L-12,-4 A12,12 0 0,1 12,-4 L12,14" fill="none" stroke={C.blue} strokeWidth="7" />
        <polygon points="12,24 4,10 20,10" fill={C.blue} />
        <line x1="-25" y1="-25" x2="25" y2="25" stroke={C.red} strokeWidth="7" />
      </g>
      <text x="140" y="48" fontSize="13" fontWeight="700" fill={C.ink}>転回禁止</text>
      <text x="140" y="68" fontSize="11" fill="#475467">红圈斜杠 + 蓝色 U 形掉头箭头</text>
    </svg>
  );
}

function SignNoOvertake() {
  return (
    <svg viewBox="0 0 280 120" className="mk-vis-svg" role="img" aria-label="追越し禁止标志">
      <g transform="translate(76,46)">
        <circle r="34" fill="#fff" stroke={C.red} strokeWidth="7" />
        <path d="M-8,20 L-8,-14" stroke={C.blue} strokeWidth="5" />
        <path d="M8,20 C8,2 18,2 18,-10 L18,-16" fill="none" stroke={C.blue} strokeWidth="5" />
        <polygon points="18,-22 12,-12 24,-12" fill={C.blue} />
        <line x1="-22" y1="-22" x2="22" y2="22" stroke={C.red} strokeWidth="6" />
      </g>
      <rect x="38" y="88" width="76" height="22" rx="3" fill="#fff" stroke={C.ink} strokeWidth="1.5" />
      <text x="76" y="103" textAnchor="middle" fontSize="10" fontWeight="700" fill={C.ink}>追越し禁止</text>
      <text x="128" y="42" fontSize="12" fontWeight="700" fill={C.ink}>右側はみ出し通行禁止</text>
      <text x="128" y="60" fontSize="11" fill="#475467">上方主标志：禁越中心线超车</text>
      <text x="128" y="78" fontSize="11" fill="#475467">下方辅助标志：全面禁止超车</text>
    </svg>
  );
}

function SignStop() {
  return (
    <svg viewBox="0 0 260 110" className="mk-vis-svg" role="img" aria-label="一時停止标志">
      <polygon points="36,20 124,20 80,96" fill={C.red} stroke="#fff" strokeWidth="3" />
      <text x="80" y="47" textAnchor="middle" fontSize="13" fontWeight="900" fill="#fff">止まれ</text>
      <text x="80" y="63" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">STOP</text>
      <text x="140" y="48" fontSize="13" fontWeight="700" fill={C.ink}>一時停止（止まれ）</text>
      <text x="140" y="68" fontSize="11" fill="#475467">红色倒三角形，停止线前完全停稳</text>
    </svg>
  );
}

function SignSlow() {
  return (
    <svg viewBox="0 0 260 110" className="mk-vis-svg" role="img" aria-label="徐行标志">
      <polygon points="36,20 124,20 80,96" fill="#fff" stroke={C.red} strokeWidth="7" />
      <text x="80" y="48" textAnchor="middle" fontSize="14" fontWeight="900" fill={C.blue}>徐行</text>
      <text x="80" y="64" textAnchor="middle" fontSize="9" fontWeight="700" fill={C.blue}>SLOW</text>
      <text x="140" y="48" fontSize="13" fontWeight="700" fill={C.ink}>徐行</text>
      <text x="140" y="68" fontSize="11" fill="#475467">白底红边倒三角：可立即停下的速度</text>
    </svg>
  );
}

function SignParkingCompare() {
  return (
    <svg viewBox="0 0 300 110" className="mk-vis-svg" role="img" aria-label="駐車禁止与駐停車禁止对比">
      <g transform="translate(65,48)">
        <circle r="32" fill={C.blue} stroke={C.red} strokeWidth="7" />
        <line x1="-20" y1="-20" x2="20" y2="20" stroke={C.red} strokeWidth="7" />
      </g>
      <text x="65" y="98" textAnchor="middle" fontSize="11" fontWeight="700" fill={C.ink}>駐車禁止（单斜杠）</text>
      <g transform="translate(215,48)">
        <circle r="32" fill={C.blue} stroke={C.red} strokeWidth="7" />
        <line x1="-20" y1="-20" x2="20" y2="20" stroke={C.red} strokeWidth="7" />
        <line x1="20" y1="-20" x2="-20" y2="20" stroke={C.red} strokeWidth="7" />
      </g>
      <text x="215" y="98" textAnchor="middle" fontSize="11" fontWeight="700" fill={C.ink}>駐停車禁止（红叉×）</text>
    </svg>
  );
}

function SignPriority() {
  return (
    <svg viewBox="0 0 260 110" className="mk-vis-svg" role="img" aria-label="優先道路与横断歩道">
      <rect x="44" y="20" width="68" height="68" rx="4" fill={C.blue} />
      <polygon points="78,28 92,48 84,48 84,80 72,80 72,48 64,48" fill="#fff" />
      <line x1="52" y1="60" x2="104" y2="60" stroke="#fff" strokeWidth="4" />
      <text x="132" y="48" fontSize="13" fontWeight="700" fill={C.ink}>優先道路（指示标志）</text>
      <text x="132" y="68" fontSize="11" fill="#475467">蓝底白粗箭头贯穿细横线</text>
    </svg>
  );
}

function SignCrosswalk() {
  return (
    <svg viewBox="0 0 260 110" className="mk-vis-svg" role="img" aria-label="横断歩道标志">
      <polygon points="78,16 114,44 114,94 42,94 42,44" fill={C.blue} stroke="#fff" strokeWidth="2" />
      <circle cx="78" cy="40" r="6" fill="#fff" />
      <path d="M78,48 L78,66 M78,52 L66,60 M78,52 L90,58 M78,66 L68,82 M78,66 L88,82" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <text x="132" y="48" fontSize="13" fontWeight="700" fill={C.ink}>横断歩道（五边形）</text>
      <text x="132" y="68" fontSize="11" fill="#475467">蓝底五边形，路面常有菱形预告◇</text>
    </svg>
  );
}

/* ==================== 2. 标线与车道 SVG ==================== */

function LineYellowWhite() {
  return (
    <svg viewBox="0 0 300 115" className="mk-vis-svg" role="img" aria-label="黄实线与白虚线对比">
      <rect x="14" y="14" width="272" height="86" rx="8" fill={C.road} />
      <line x1="24" y1="42" x2="276" y2="42" stroke="#fff" strokeWidth="3" strokeDasharray="12 8" />
      <line x1="24" y1="74" x2="276" y2="74" stroke={C.yellow} strokeWidth="4" />
      <text x="150" y="34" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">白虚线：确认安全后可变更车道</text>
      <text x="150" y="66" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fde047">黄实线：禁止越线变更车道 / 禁止越线超车</text>
    </svg>
  );
}

function LineRoadside() {
  return (
    <svg viewBox="0 0 310 120" className="mk-vis-svg" role="img" aria-label="三种路侧带标线">
      <rect x="10" y="12" width="90" height="72" rx="6" fill={C.road} />
      <line x1="36" y1="18" x2="36" y2="78" stroke="#fff" strokeWidth="3" />
      <text x="55" y="100" textAnchor="middle" fontSize="10" fontWeight="700" fill={C.ink}>① 路側帯</text>
      <text x="55" y="113" textAnchor="middle" fontSize="9" fill="#475467">单白实线</text>

      <rect x="110" y="12" width="90" height="72" rx="6" fill={C.road} />
      <line x1="132" y1="18" x2="132" y2="78" stroke="#fff" strokeWidth="3" />
      <line x1="142" y1="18" x2="142" y2="78" stroke="#fff" strokeWidth="3" strokeDasharray="7 5" />
      <text x="155" y="100" textAnchor="middle" fontSize="10" fontWeight="700" fill={C.ink}>② 駐停車禁止</text>
      <text x="155" y="113" textAnchor="middle" fontSize="9" fill="#475467">白实线+白虚线</text>

      <rect x="210" y="12" width="90" height="72" rx="6" fill={C.road} />
      <line x1="232" y1="18" x2="232" y2="78" stroke="#fff" strokeWidth="3" />
      <line x1="242" y1="18" x2="242" y2="78" stroke="#fff" strokeWidth="3" />
      <text x="255" y="100" textAnchor="middle" fontSize="10" fontWeight="700" fill={C.ink}>③ 歩行者用</text>
      <text x="255" y="113" textAnchor="middle" fontSize="9" fill="#475467">双白实线</text>
    </svg>
  );
}

function LineSafetyZone() {
  return (
    <svg viewBox="0 0 280 110" className="mk-vis-svg" role="img" aria-label="安全地带示意图">
      <rect x="14" y="14" width="252" height="82" rx="8" fill={C.road} />
      <rect x="76" y="34" width="128" height="42" rx="6" fill="#fef08a" stroke="#fff" strokeWidth="3" />
      <rect x="82" y="40" width="116" height="30" rx="4" fill="#1570ef" opacity="0.2" />
      <text x="140" y="59" textAnchor="middle" fontSize="12" fontWeight="800" fill={C.ink}>安全地帯（电车候车岛）</text>
    </svg>
  );
}

function LineZebra() {
  return (
    <svg viewBox="0 0 280 110" className="mk-vis-svg" role="img" aria-label="导流带示意图">
      <rect x="14" y="14" width="252" height="82" rx="8" fill={C.road} />
      <polygon points="75,86 140,24 205,86" fill="none" stroke="#fff" strokeWidth="2.5" />
      <line x1="95" y1="84" x2="152" y2="36" stroke="#fff" strokeWidth="3" />
      <line x1="115" y1="84" x2="164" y2="48" stroke="#fff" strokeWidth="3" />
      <line x1="135" y1="84" x2="176" y2="60" stroke="#fff" strokeWidth="3" />
      <line x1="155" y1="84" x2="188" y2="72" stroke="#fff" strokeWidth="3" />
      <text x="140" y="106" textAnchor="middle" fontSize="10" fontWeight="700" fill={C.ink}>導流帯（ゼブラゾーン）</text>
    </svg>
  );
}

/* ==================== 3. 信号与手势 SVG ==================== */

function SigPoliceSide() {
  return (
    <svg viewBox="0 0 300 120" className="mk-vis-svg" role="img" aria-label="警察手臂水平伸展手势">
      {/* 正面视角 */}
      <g transform="translate(75,52)">
        <circle cx="0" cy="-22" r="10" fill="#1d4ed8" />
        <rect x="-10" y="-10" width="20" height="28" rx="4" fill="#1d4ed8" />
        <line x1="-38" y1="-4" x2="38" y2="-4" stroke="#1d4ed8" strokeWidth="7" strokeLinecap="round" />
        <text x="0" y="34" textAnchor="middle" fontSize="11" fontWeight="800" fill={C.red}>面对警察正/背面 = 红灯</text>
      </g>
      <line x1="150" y1="16" x2="150" y2="104" stroke="#cbd5e1" strokeDasharray="4 4" />
      {/* 侧面视角 */}
      <g transform="translate(225,52)">
        <circle cx="0" cy="-22" r="10" fill="#1d4ed8" />
        <rect x="-7" y="-10" width="14" height="28" rx="4" fill="#1d4ed8" />
        <circle cx="0" cy="-4" r="6" fill="#60a5fa" />
        <text x="0" y="34" textAnchor="middle" fontSize="11" fontWeight="800" fill={C.green}>平行于手臂方向 = 绿灯</text>
      </g>
    </svg>
  );
}

function SigPoliceUp() {
  return (
    <svg viewBox="0 0 300 120" className="mk-vis-svg" role="img" aria-label="警察手臂垂直上举手势">
      <g transform="translate(75,56)">
        <circle cx="0" cy="-16" r="10" fill="#1d4ed8" />
        <rect x="-10" y="-4" width="20" height="26" rx="4" fill="#1d4ed8" />
        <line x1="12" y1="-4" x2="12" y2="-38" stroke="#1d4ed8" strokeWidth="7" strokeLinecap="round" />
        <text x="0" y="38" textAnchor="middle" fontSize="11" fontWeight="800" fill={C.red}>面对正/背面 = 红灯</text>
      </g>
      <line x1="150" y1="16" x2="150" y2="104" stroke="#cbd5e1" strokeDasharray="4 4" />
      <g transform="translate(225,56)">
        <circle cx="0" cy="-16" r="10" fill="#1d4ed8" />
        <rect x="-7" y="-4" width="14" height="26" rx="4" fill="#1d4ed8" />
        <line x1="0" y1="-4" x2="0" y2="-38" stroke="#1d4ed8" strokeWidth="7" strokeLinecap="round" />
        <text x="0" y="38" textAnchor="middle" fontSize="11" fontWeight="800" fill="#b45309">侧面方向 = 黄灯</text>
      </g>
    </svg>
  );
}

function SigArrow() {
  return (
    <svg viewBox="0 0 280 110" className="mk-vis-svg" role="img" aria-label="箭头信号灯">
      <rect x="26" y="18" width="114" height="36" rx="18" fill="#1f2937" />
      <circle cx="48" cy="36" r="11" fill="#374151" />
      <circle cx="83" cy="36" r="11" fill="#374151" />
      <circle cx="118" cy="36" r="11" fill={C.red} />
      <rect x="96" y="60" width="44" height="32" rx="8" fill="#1f2937" />
      <polygon points="106,72 120,72 120,66 132,76 120,86 120,80 106,80" fill={C.green} />
      <text x="156" y="44" fontSize="12" fontWeight="700" fill={C.ink}>红灯 + 绿色箭头</text>
      <text x="156" y="64" fontSize="11" fill="#475467">仅箭头指示方向可通行</text>
      <text x="156" y="82" fontSize="11" fill="#475467">（含右转箭头可掉头）</text>
    </svg>
  );
}

function SigFlash() {
  return (
    <svg viewBox="0 0 300 105" className="mk-vis-svg" role="img" aria-label="黄灯闪烁与红灯闪烁">
      <g transform="translate(75,40)">
        <circle r="24" fill="#fef3c7" />
        <circle r="16" fill={C.yellow} />
        <text x="0" y="42" textAnchor="middle" fontSize="11" fontWeight="700" fill={C.ink}>黄灯闪烁（注意通行）</text>
      </g>
      <g transform="translate(225,40)">
        <circle r="24" fill="#fee2e2" />
        <circle r="16" fill={C.red} />
        <text x="0" y="42" textAnchor="middle" fontSize="11" fontWeight="700" fill={C.ink}>红灯闪烁（必须一时停止）</text>
      </g>
    </svg>
  );
}

/* ==================== 4. 高频场景俯视图 SVG ==================== */

function SceneRightTurn() {
  return (
    <svg viewBox="0 0 300 130" className="mk-vis-svg" role="img" aria-label="日本靠左通行右转轨迹">
      <rect x="20" y="10" width="260" height="110" rx="8" fill="#e2e8f0" />
      <rect x="115" y="10" width="70" height="110" fill={C.road} />
      <rect x="20" y="40" width="260" height="50" fill={C.road} />
      <line x1="150" y1="10" x2="150" y2="40" stroke="#fff" strokeDasharray="5 4" />
      <line x1="150" y1="90" x2="150" y2="120" stroke="#fff" strokeDasharray="5 4" />
      <circle cx="150" cy="65" r="5" fill={C.yellow} />
      {/* 靠左行驶，右转经中心点内侧 */}
      <path d="M134,114 L134,76 Q134,54 162,54 L235,54" fill="none" stroke="#38bdf8" strokeWidth="4" />
      <polygon points="242,54 230,48 230,60" fill="#38bdf8" />
      <rect x="126" y="96" width="16" height="20" rx="3" fill="#fff" />
      <text x="26" y="28" fontSize="10" fontWeight="700" fill={C.ink}>靠左通行 · 右转绕中心点内侧</text>
    </svg>
  );
}

function SceneTwoStage() {
  return (
    <svg viewBox="0 0 300 130" className="mk-vis-svg" role="img" aria-label="原付二段右折示意图">
      <rect x="20" y="10" width="260" height="110" rx="8" fill="#e2e8f0" />
      <rect x="110" y="10" width="80" height="110" fill={C.road} />
      <rect x="20" y="38" width="260" height="54" fill={C.road} />
      {/* 第一段直行到对面左角，转向，再直行 */}
      <path d="M122,114 L122,48" fill="none" stroke="#38bdf8" strokeWidth="3.5" strokeDasharray="6 3" />
      <circle cx="122" cy="48" r="6" fill={C.yellow} />
      <path d="M128,48 L244,48" fill="none" stroke="#34d399" strokeWidth="3.5" />
      <polygon points="250,48 238,42 238,54" fill="#34d399" />
      <text x="26" y="26" fontSize="10" fontWeight="700" fill={C.ink}>①直行至对面左角停等 → ②变绿后再直行</text>
    </svg>
  );
}

function SceneLeftPriority() {
  return (
    <svg viewBox="0 0 300 130" className="mk-vis-svg" role="img" aria-label="无信号路口左方优先">
      <rect x="20" y="10" width="260" height="110" rx="8" fill="#e2e8f0" />
      <rect x="120" y="10" width="60" height="110" fill={C.road} />
      <rect x="20" y="42" width="260" height="46" fill={C.road} />
      {/* 本车从下往上 */}
      <rect x="128" y="92" width="16" height="22" rx="3" fill="#fff" />
      <text x="136" y="107" textAnchor="middle" fontSize="9" fontWeight="800" fill={C.ink}>自</text>
      {/* 左方来车 */}
      <rect x="70" y="68" width="24" height="14" rx="3" fill={C.yellow} />
      <path d="M96,75 L126,75" stroke={C.yellow} strokeWidth="3" />
      <polygon points="130,75 120,70 120,80" fill={C.yellow} />
      <text x="26" y="28" fontSize="10" fontWeight="700" fill={C.ink}>同等宽度无信号路口：左方来车优先</text>
    </svg>
  );
}

function SceneRoundabout() {
  return (
    <svg viewBox="0 0 280 125" className="mk-vis-svg" role="img" aria-label="环岛顺时针通行">
      <rect x="14" y="10" width="252" height="105" rx="8" fill={C.road} />
      <circle cx="140" cy="62" r="22" fill="#86efac" stroke="#fff" strokeWidth="2" />
      <path d="M140,26 A36,36 0 0,1 176,62" fill="none" stroke="#38bdf8" strokeWidth="4" />
      <polygon points="176,68 170,56 182,56" fill="#38bdf8" />
      <path d="M140,98 A36,36 0 0,1 104,62" fill="none" stroke="#38bdf8" strokeWidth="4" />
      <polygon points="104,56 98,68 110,68" fill="#38bdf8" />
      <text x="140" y="66" textAnchor="middle" fontSize="10" fontWeight="800" fill={C.ink}>顺时针</text>
    </svg>
  );
}

function SceneParkDist() {
  return (
    <svg viewBox="0 0 310 120" className="mk-vis-svg" role="img" aria-label="禁停距离示意图">
      <rect x="10" y="14" width="290" height="92" rx="8" fill="#f1f5f9" stroke="#cbd5e1" />
      <g fontSize="11" fill={C.ink}>
        <rect x="22" y="24" width="128" height="32" rx="6" fill="#fee2e2" />
        <text x="86" y="44" textAnchor="middle" fontWeight="700" fill="#b91c1c">路口 / 弯道 / 横断步道：5m</text>
        <rect x="160" y="24" width="128" height="32" rx="6" fill="#fee2e2" />
        <text x="224" y="44" textAnchor="middle" fontWeight="700" fill="#b91c1c">铁道口 / 公交站牌：10m</text>
        <rect x="22" y="64" width="128" height="32" rx="6" fill="#fef3c7" />
        <text x="86" y="84" textAnchor="middle" fontWeight="700" fill="#92400e">消防栓 / 防火水槽：5m</text>
        <rect x="160" y="64" width="128" height="32" rx="6" fill="#fef3c7" />
        <text x="224" y="84" textAnchor="middle" fontWeight="700" fill="#92400e">车库出入口：3m · 余地3.5m</text>
      </g>
    </svg>
  );
}

function SceneRailroad() {
  return (
    <svg viewBox="0 0 300 120" className="mk-vis-svg" role="img" aria-label="铁道口踏切示意图">
      <rect x="14" y="14" width="272" height="92" rx="8" fill={C.road} />
      {/* 铁轨 */}
      <line x1="168" y1="14" x2="168" y2="106" stroke="#cbd5e1" strokeWidth="4" />
      <line x1="196" y1="14" x2="196" y2="106" stroke="#cbd5e1" strokeWidth="4" />
      {[24, 42, 60, 78, 96].map((y) => (
        <line key={y} x1="162" y1={y} x2="202" y2={y} stroke="#94a3b8" strokeWidth="3" />
      ))}
      {/* 停止线与车辆 */}
      <line x1="138" y1="54" x2="138" y2="100" stroke="#fff" strokeWidth="4" />
      <rect x="86" y="68" width="40" height="22" rx="4" fill="#38bdf8" />
      <text x="106" y="83" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">停</text>
      {/* 警报器 */}
      <circle cx="152" cy="34" r="7" fill={C.red} />
      <text x="26" y="38" fontSize="11" fontWeight="700" fill="#fff">踏切直前：一時停止</text>
      <text x="26" y="54" fontSize="10" fill="#e2e8f0">开窗用眼看、用耳听</text>
    </svg>
  );
}

function SceneSlope() {
  return (
    <svg viewBox="0 0 300 115" className="mk-vis-svg" role="img" aria-label="陡坡会车示意图">
      <polygon points="20,96 280,26 280,96" fill="#cbd5e1" />
      <line x1="20" y1="96" x2="280" y2="26" stroke={C.road} strokeWidth="6" />
      {/* 上坡车 */}
      <g transform="translate(105,66) rotate(-15)">
        <rect x="-18" y="-12" width="36" height="14" rx="3" fill={C.green} />
      </g>
      {/* 下坡车 */}
      <g transform="translate(205,39) rotate(-15)">
        <rect x="-18" y="-12" width="36" height="14" rx="3" fill={C.blue} />
      </g>
      <text x="30" y="34" fontSize="11" fontWeight="700" fill={C.ink}>陡坡会车：上坡优先，下坡让行</text>
      <text x="30" y="50" fontSize="10" fill="#475467">（若一侧是悬崖，靠悬崖侧先停让）</text>
    </svg>
  );
}

function SceneHighwayMerge() {
  return (
    <svg viewBox="0 0 300 115" className="mk-vis-svg" role="img" aria-label="高速公路合流与路肩">
      <rect x="14" y="14" width="272" height="86" rx="8" fill={C.road} />
      <line x1="14" y1="36" x2="286" y2="36" stroke="#fff" strokeWidth="2" strokeDasharray="10 6" />
      <line x1="14" y1="68" x2="286" y2="68" stroke="#fff" strokeWidth="3" />
      <text x="150" y="29" textAnchor="middle" fontSize="10" fill="#e2e8f0">追越し車線（右侧超车道）</text>
      <text x="150" y="56" textAnchor="middle" fontSize="10" fill="#fff">走行車線（左侧主行车道）</text>
      <text x="150" y="88" textAnchor="middle" fontSize="10" fill="#fde047">路肩 / 加速车道（合流先充分加速）</text>
    </svg>
  );
}

function SceneKeepLeft() {
  return (
    <svg viewBox="0 0 300 115" className="mk-vis-svg" role="img" aria-label="靠左通行与右侧超车">
      <rect x="14" y="14" width="272" height="86" rx="8" fill={C.road} />
      <line x1="150" y1="14" x2="150" y2="100" stroke={C.yellow} strokeWidth="3" />
      {/* 左侧车道（向上） */}
      <rect x="88" y="64" width="18" height="26" rx="3" fill="#fff" />
      <path d="M97,60 L97,26" stroke="#34d399" strokeWidth="3" />
      <polygon points="97,20 91,30 103,30" fill="#34d399" />
      {/* 右侧对向车道（向下） */}
      <rect x="194" y="24" width="18" height="26" rx="3" fill="#94a3b8" />
      <path d="M203,54 L203,86" stroke="#cbd5e1" strokeWidth="3" />
      <polygon points="203,92 197,82 209,82" fill="#cbd5e1" />
      <text x="52" y="52" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">靠左</text>
      <text x="52" y="66" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">通行</text>
    </svg>
  );
}

/* ==================== 图示注册表 ==================== */

export const MENKYO_VISUALS: Record<string, MenkyoVisualDef> = {
  'sign-closed': {
    id: 'sign-closed',
    tag: '标志图解',
    title: '通行止め（全交通禁止）',
    caption: '注意区分：红叉（×）= 通行止め，单斜杠（／）= 車両通行止め',
    render: SignClosed,
  },
  'sign-no-vehicles': {
    id: 'sign-no-vehicles',
    tag: '标志图解',
    title: '車両通行止め',
    caption: '白底红框单斜杠，针对所有车辆（下车推自行车视为行人）',
    render: SignNoVehicles,
  },
  'sign-no-entry': {
    id: 'sign-no-entry',
    tag: '标志图解',
    title: '車両進入禁止',
    caption: '红底白横杠，常见于单行道反方向入口',
    render: SignNoEntry,
  },
  'sign-one-way': {
    id: 'sign-one-way',
    tag: '标志图解',
    title: '一方通行（单行道）',
    caption: '蓝底白箭头，指示唯一允许前进的方向',
    render: SignOneWay,
  },
  'sign-dir-only': {
    id: 'sign-dir-only',
    tag: '标志图解',
    title: '指定方向外進行禁止',
    caption: '蓝底圆牌白箭头，仅允许沿箭头所指方向行驶',
    render: SignDirOnly,
  },
  'sign-no-cross': {
    id: 'sign-no-cross',
    tag: '标志图解',
    title: '車両横断禁止',
    caption: '禁止横穿对向车道进入右侧路外设施',
    render: SignNoCross,
  },
  'sign-no-uturn': {
    id: 'sign-no-uturn',
    tag: '标志图解',
    title: '転回禁止（禁止掉头）',
    caption: '仅禁止 U 形掉头，注意与「車両横断禁止」区分',
    render: SignNoUturn,
  },
  'sign-no-overtake': {
    id: 'sign-no-overtake',
    tag: '标志图解',
    title: '右側部分はみ出し禁止 / 追越し禁止',
    caption: '有无下方「追越し禁止」辅助标志，含义不同',
    render: SignNoOvertake,
  },
  'sign-stop': {
    id: 'sign-stop',
    tag: '标志图解',
    title: '一時停止（止まれ）',
    caption: '日本特有红色倒三角形，必须在停止线前完全停稳',
    render: SignStop,
  },
  'sign-slow': {
    id: 'sign-slow',
    tag: '标志图解',
    title: '徐行（SLOW）',
    caption: '白底红框倒三角，须降至可随时立即停车的速度',
    render: SignSlow,
  },
  'sign-parking': {
    id: 'sign-parking',
    tag: '标志对比',
    title: '駐車禁止 vs 駐停車禁止',
    caption: '单斜杠 = 禁长停（可短停）；红叉（×）= 停车与临时停车均禁止',
    render: SignParkingCompare,
  },
  'sign-priority': {
    id: 'sign-priority',
    tag: '标志图解',
    title: '優先道路',
    caption: '蓝底白粗箭头贯穿横线，指示本道路为优先道路',
    render: SignPriority,
  },
  'sign-crosswalk': {
    id: 'sign-crosswalk',
    tag: '标志图解',
    title: '横断歩道',
    caption: '蓝底五边形标志，配合路面白色菱形预告标示',
    render: SignCrosswalk,
  },
  'line-yellow-white': {
    id: 'line-yellow-white',
    tag: '标线图解',
    title: '黄实线 vs 白虚线',
    caption: '黄色实线禁止越线变道或超车，白色虚线确认安全后可越线',
    render: LineYellowWhite,
  },
  'line-roadside': {
    id: 'line-roadside',
    tag: '标线图解',
    title: '三种路側帯（路侧带）',
    caption: '无步道的道路左侧，按白线数量与虚实区分能否进入停车',
    render: LineRoadside,
  },
  'line-safety-zone': {
    id: 'line-safety-zone',
    tag: '标线图解',
    title: '安全地帯',
    caption: '路面电车上下客区域，严禁驶入安全地带内部',
    render: LineSafetyZone,
  },
  'line-zebra': {
    id: 'line-zebra',
    tag: '标线图解',
    title: '導流帯（ゼブラゾーン）',
    caption: '白色斜线引导区域，用于诱导车流安全分合',
    render: LineZebra,
  },
  'sig-police-side': {
    id: 'sig-police-side',
    tag: '手势图解',
    title: '警察手臂水平伸展',
    caption: '面对警察正面/背面相当于红灯；与手臂平行方向相当于绿灯',
    render: SigPoliceSide,
  },
  'sig-police-up': {
    id: 'sig-police-up',
    tag: '手势图解',
    title: '警察手臂垂直上举',
    caption: '面对正面/背面相当于红灯；与身体平行方向相当于黄灯',
    render: SigPoliceUp,
  },
  'sig-arrow': {
    id: 'sig-arrow',
    tag: '信号图解',
    title: '箭头信号灯',
    caption: '即使主灯为红灯，绿色箭头所指方向也可按规则通行',
    render: SigArrow,
  },
  'sig-flash': {
    id: 'sig-flash',
    tag: '信号图解',
    title: '黄灯闪烁 vs 红灯闪烁',
    caption: '黄闪 = 注意安全通行；红闪 = 必须在停止线前一時停止',
    render: SigFlash,
  },
  'scene-right-turn': {
    id: 'scene-right-turn',
    tag: '场景俯视',
    title: '靠左通行 · 右转轨迹',
    caption: '提前靠右靠近中心线，沿路口中心点内侧缓慢右转',
    render: SceneRightTurn,
  },
  'scene-two-stage': {
    id: 'scene-two-stage',
    tag: '场景俯视',
    title: '原付二段右折',
    caption: '多车道或有标志路口，原付须先直行至对面左角转向再直行',
    render: SceneTwoStage,
  },
  'scene-left-priority': {
    id: 'scene-left-priority',
    tag: '场景俯视',
    title: '无信号路口 · 左方优先',
    caption: '同等宽度无优先标志路口，不得妨碍从左方驶来的车辆',
    render: SceneLeftPriority,
  },
  'scene-roundabout': {
    id: 'scene-roundabout',
    tag: '场景俯视',
    title: '環状交差点（环岛）',
    caption: '日本环岛为顺时针通行，环岛内车辆优先',
    render: SceneRoundabout,
  },
  'scene-park-dist': {
    id: 'scene-park-dist',
    tag: '距离速查',
    title: '日本禁停距离一览',
    caption: '常考数字：5m / 10m / 3m / 右侧余地 3.5m',
    render: SceneParkDist,
  },
  'scene-railroad': {
    id: 'scene-railroad',
    tag: '场景俯视',
    title: '踏切（铁道口）通行',
    caption: '原则上必须在铁道口直前一時停止，用眼耳确认左右安全',
    render: SceneRailroad,
  },
  'scene-slope': {
    id: 'scene-slope',
    tag: '场景示意',
    title: '陡坡 / 窄路会车',
    caption: '一般上坡优先、下坡让行；悬崖窄路靠悬崖侧先停让',
    render: SceneSlope,
  },
  'scene-highway-merge': {
    id: 'scene-highway-merge',
    tag: '场景俯视',
    title: '高速公路车道与合流',
    caption: '平时走左侧走行车道，右侧为超车道，路肩禁止行驶',
    render: SceneHighwayMerge,
  },
  'scene-keep-left': {
    id: 'scene-keep-left',
    tag: '场景俯视',
    title: '左侧通行原则',
    caption: '日本与中国相反，车辆一律靠道路左侧行驶',
    render: SceneKeepLeft,
  },
};

/* ==================== 题目自动匹配逻辑 ==================== */

const KEYWORD_RULES: Array<{ test: RegExp; visualId: string }> = [
  // 具体标志优先
  { test: /車両進入禁止/, visualId: 'sign-no-entry' },
  { test: /車両通行止め/, visualId: 'sign-no-vehicles' },
  { test: /通行止め/, visualId: 'sign-closed' },
  { test: /一方通行/, visualId: 'sign-one-way' },
  { test: /指定方向外進行禁止/, visualId: 'sign-dir-only' },
  { test: /車両横断禁止/, visualId: 'sign-no-cross' },
  { test: /転回禁止/, visualId: 'sign-no-uturn' },
  { test: /右側部分はみ出し|追越し禁止/, visualId: 'sign-no-overtake' },
  { test: /一時停止.*標識|止まれ/, visualId: 'sign-stop' },
  { test: /「徐行」の標識|徐行標識/, visualId: 'sign-slow' },
  { test: /駐停車禁止|駐車禁止/, visualId: 'sign-parking' },
  { test: /優先道路/, visualId: 'sign-priority' },
  { test: /横断歩道.*標識|ひし形|ダイヤマーク/, visualId: 'sign-crosswalk' },

  // 警察手势与信号
  { test: /手信号.*上げ|腕を垂直|灯火を頭上/, visualId: 'sig-police-up' },
  { test: /手信号|警察官.*腕|交通巡視員/, visualId: 'sig-police-side' },
  { test: /矢印信号|青色の灯火の矢印|右折の矢印/, visualId: 'sig-arrow' },
  { test: /点滅/, visualId: 'sig-flash' },

  // 标线
  { test: /路側帯/, visualId: 'line-roadside' },
  { test: /安全地帯/, visualId: 'line-safety-zone' },
  { test: /導流帯|ゼブラゾーン/, visualId: 'line-zebra' },
  { test: /黄色の実線|黄色の線|白色の破線|進路変更禁止/, visualId: 'line-yellow-white' },

  // 高频场景
  { test: /二段階右折/, visualId: 'scene-two-stage' },
  { test: /環状交差点|ラウンドアバウト/, visualId: 'scene-roundabout' },
  { test: /踏切/, visualId: 'scene-railroad' },
  { test: /坂道|崖|山道/, visualId: 'scene-slope' },
  { test: /左方.*優先|左から来る車|道幅が明らかに広い/, visualId: 'scene-left-priority' },
  { test: /交差点.*中心.*内側|右折するとき/, visualId: 'scene-right-turn' },
  { test: /5メートル|10メートル|3メートル|3\.5メートル|消火栓|車庫/, visualId: 'scene-park-dist' },
  { test: /高速道路|加速車線|追越し車線|路肩|本線車道/, visualId: 'scene-highway-merge' },
  { test: /左側通行|左側部分/, visualId: 'scene-keep-left' },
];

export function resolveMenkyoVisual(q: MenkyoQuestion): MenkyoVisualDef | null {
  if (q.visual && MENKYO_VISUALS[q.visual]) {
    return MENKYO_VISUALS[q.visual];
  }
  const text = `${q.ja} ${q.zh}`;
  for (const rule of KEYWORD_RULES) {
    if (rule.test.test(text)) {
      return MENKYO_VISUALS[rule.visualId] ?? null;
    }
  }
  return null;
}

export function MenkyoVisualCard({ question }: { question: MenkyoQuestion }) {
  const vis = resolveMenkyoVisual(question);
  if (!vis) return null;
  return (
    <div className="mk-vis-card">
      <div className="mk-vis-head">
        <span className="mk-vis-tag">{vis.tag}</span>
        <span className="mk-vis-title">{vis.title}</span>
      </div>
      <div className="mk-vis-body">{vis.render()}</div>
      <div className="mk-vis-cap">{vis.caption}</div>
    </div>
  );
}
