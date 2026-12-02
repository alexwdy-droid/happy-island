import { useMemo, useState } from 'react';

export interface DailyCalendarItem {
  day: string; // YYYY-MM-DD (Asia/Shanghai)
  loginCount: number;
  studyCount: number;
  stars: number;
  modules: string[];
}

export interface CalendarEventLite {
  id: number;
  created_at: string;
  module: string;
  action: string;
  title: string;
  score: number | null;
  total: number | null;
  stars: number;
  detail: string;
}

interface StudyCalendarProps {
  todayKey: string;
  dailyCalendar: DailyCalendarItem[];
  recentEvents: CalendarEventLite[];
  moduleLabels: Record<string, string>;
}

const WEEKDAY_NAMES = ['一', '二', '三', '四', '五', '六', '日'] as const;

function parseKey(key: string): { y: number; m: number; d: number } {
  const [y, m, d] = key.split('-').map((n) => Number(n));
  return {
    y: Number.isFinite(y) ? y : 2026,
    m: Number.isFinite(m) ? m : 1,
    d: Number.isFinite(d) ? d : 1,
  };
}

function makeKey(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function addDays(key: string, delta: number): string {
  const { y, m, d } = parseKey(key);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return makeKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** 周一=0 .. 周日=6 */
function getMon0Weekday(key: string): number {
  const { y, m, d } = parseKey(key);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return (dow + 6) % 7;
}

function getMondayOfWeek(key: string): string {
  return addDays(key, -getMon0Weekday(key));
}

function getDaysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function toBeijingDayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return y && m && day ? `${y}-${m}-${day}` : '';
}

function formatBeijingTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

type DayStatus = 'none' | 'login' | 'study' | 'study-hi';

function getDayStatus(item?: DailyCalendarItem): DayStatus {
  if (!item) return 'none';
  if (item.studyCount >= 3) return 'study-hi';
  if (item.studyCount >= 1) return 'study';
  if (item.loginCount > 0) return 'login';
  return 'none';
}

export function StudyCalendar({
  todayKey,
  dailyCalendar,
  recentEvents,
  moduleLabels,
}: StudyCalendarProps) {
  const todayParts = useMemo(() => parseKey(todayKey), [todayKey]);
  const [viewYear, setViewYear] = useState(todayParts.y);
  const [viewMonth, setViewMonth] = useState(todayParts.m);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState(todayKey);

  const dayMap = useMemo(() => {
    const map = new Map<string, DailyCalendarItem>();
    for (const item of dailyCalendar) {
      if (item.day) map.set(item.day, item);
    }
    return map;
  }, [dailyCalendar]);

  // 累计总计 & 连续学习天数（以完成练习 studyCount > 0 为准）
  const overallStats = useMemo(() => {
    let totalLoginDays = 0;
    let totalStudyDays = 0;
    for (const item of dailyCalendar) {
      if (item.loginCount > 0 || item.studyCount > 0) totalLoginDays += 1;
      if (item.studyCount > 0) totalStudyDays += 1;
    }

    // 当前连学天数（从今天或昨天开始往前连续有 studyCount > 0）
    let currentStreak = 0;
    let cursor = (dayMap.get(todayKey)?.studyCount || 0) > 0 ? todayKey : addDays(todayKey, -1);
    while ((dayMap.get(cursor)?.studyCount || 0) > 0) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    }

    // 历史最长连学天数
    const studyDaysAsc = dailyCalendar
      .filter((d) => d.studyCount > 0)
      .map((d) => d.day)
      .sort();
    let bestStreak = 0;
    let run = 0;
    let prev = '';
    for (const d of studyDaysAsc) {
      if (prev && addDays(prev, 1) === d) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prev = d;
    }

    return { totalLoginDays, totalStudyDays, currentStreak, bestStreak };
  }, [dailyCalendar, dayMap, todayKey]);

  // 当前所查看自然周（周一～周日）
  const weekDays = useMemo(() => {
    const thisMon = getMondayOfWeek(todayKey);
    const baseMon = addDays(thisMon, weekOffset * 7);
    return Array.from({ length: 7 }, (_, i) => {
      const key = addDays(baseMon, i);
      const item = dayMap.get(key);
      return {
        key,
        weekday: WEEKDAY_NAMES[i],
        shortDate: key.slice(5).replace('-', '/'),
        isToday: key === todayKey,
        isFuture: key > todayKey,
        item,
        status: getDayStatus(item),
      };
    });
  }, [todayKey, weekOffset, dayMap]);

  const weekSummary = useMemo(() => {
    let loginDays = 0;
    let studyDays = 0;
    let stars = 0;
    for (const d of weekDays) {
      if (d.status !== 'none') loginDays += 1;
      if (d.status === 'study' || d.status === 'study-hi') studyDays += 1;
      stars += d.item?.stars || 0;
    }
    return { loginDays, studyDays, stars };
  }, [weekDays]);

  // 当前所查看月份网格
  const monthCells = useMemo(() => {
    const totalDays = getDaysInMonth(viewYear, viewMonth);
    const firstKey = makeKey(viewYear, viewMonth, 1);
    const leadingBlanks = getMon0Weekday(firstKey);
    const cells: Array<
      | { blank: true; key: string }
      | {
          blank: false;
          key: string;
          dayNum: number;
          isToday: boolean;
          isFuture: boolean;
          item?: DailyCalendarItem;
          status: DayStatus;
        }
    > = [];

    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ blank: true, key: `blank-${i}` });
    }
    for (let d = 1; d <= totalDays; d++) {
      const key = makeKey(viewYear, viewMonth, d);
      const item = dayMap.get(key);
      cells.push({
        blank: false,
        key,
        dayNum: d,
        isToday: key === todayKey,
        isFuture: key > todayKey,
        item,
        status: getDayStatus(item),
      });
    }
    return cells;
  }, [viewYear, viewMonth, dayMap, todayKey]);

  const monthSummary = useMemo(() => {
    let loginDays = 0;
    let studyDays = 0;
    let stars = 0;
    for (const c of monthCells) {
      if (c.blank) continue;
      if (c.status !== 'none') loginDays += 1;
      if (c.status === 'study' || c.status === 'study-hi') studyDays += 1;
      stars += c.item?.stars || 0;
    }
    return { loginDays, studyDays, stars };
  }, [monthCells]);

  const isCurrentMonth = viewYear === todayParts.y && viewMonth === todayParts.m;

  const shiftMonth = (delta: number) => {
    const dt = new Date(Date.UTC(viewYear, viewMonth - 1 + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth() + 1);
  };

  const handleSelectDay = (key: string) => {
    setSelectedDay(key);
    const p = parseKey(key);
    if (p.y !== viewYear || p.m !== viewMonth) {
      setViewYear(p.y);
      setViewMonth(p.m);
    }
  };

  const selectedItem = dayMap.get(selectedDay);
  const selectedStatus = getDayStatus(selectedItem);
  const selectedParts = parseKey(selectedDay);
  const selectedWeekday = WEEKDAY_NAMES[getMon0Weekday(selectedDay)];

  const selectedEvents = useMemo(() => {
    return recentEvents.filter((ev) => toBeijingDayKey(ev.created_at) === selectedDay);
  }, [recentEvents, selectedDay]);

  return (
    <div className="pd-cal-wrap">
      {/* 4 个天数核心指标卡片 */}
      <div className="pd-cal-stats">
        <div className="pd-cal-stat">
          <div className="pd-cal-stat-lab">{weekOffset === 0 ? '本周' : '所选周'}天数</div>
          <div className="pd-cal-stat-val">
            <span className="ok">学 {weekSummary.studyDays} 天</span>
            <span className="sep">·</span>
            <span className="blue">登 {weekSummary.loginDays}/7 天</span>
          </div>
        </div>
        <div className="pd-cal-stat">
          <div className="pd-cal-stat-lab">{viewMonth} 月天数</div>
          <div className="pd-cal-stat-val">
            <span className="ok">学 {monthSummary.studyDays} 天</span>
            <span className="sep">·</span>
            <span className="blue">登 {monthSummary.loginDays} 天</span>
          </div>
        </div>
        <div className="pd-cal-stat">
          <div className="pd-cal-stat-lab">累计总天数</div>
          <div className="pd-cal-stat-val">
            <span className="ok">学 {overallStats.totalStudyDays} 天</span>
            <span className="sep">·</span>
            <span className="blue">登 {overallStats.totalLoginDays} 天</span>
          </div>
        </div>
        <div className="pd-cal-stat">
          <div className="pd-cal-stat-lab">连续学习</div>
          <div className="pd-cal-stat-val">
            <span className="gold">🔥 {overallStats.currentStreak} 天</span>
            <span className="sub">最长 {overallStats.bestStreak} 天</span>
          </div>
        </div>
      </div>

      {/* 每周打卡条（周一～周日） */}
      <div className="pd-cal-card">
        <div className="pd-cal-bar">
          <div className="pd-cal-title">
            🗓️ 每周学习打卡
            <span className="pd-cal-range">
              {weekDays[0].shortDate} – {weekDays[6].shortDate}
            </span>
          </div>
          <div className="pd-cal-nav">
            <button
              type="button"
              className="pd-cal-nav-btn"
              onClick={() => setWeekOffset((w) => w - 1)}
            >
              ← 上周
            </button>
            {weekOffset !== 0 && (
              <button
                type="button"
                className="pd-cal-nav-btn today"
                onClick={() => {
                  setWeekOffset(0);
                  handleSelectDay(todayKey);
                }}
              >
                本周
              </button>
            )}
            <button
              type="button"
              className="pd-cal-nav-btn"
              disabled={weekOffset >= 0}
              onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
            >
              下周 →
            </button>
          </div>
        </div>

        <div className="pd-week-grid">
          {weekDays.map((d) => {
            const selected = d.key === selectedDay;
            return (
              <button
                key={d.key}
                type="button"
                className={`pd-week-cell st-${d.status}${d.isToday ? ' is-today' : ''}${selected ? ' is-sel' : ''}${d.isFuture ? ' is-future' : ''}`}
                onClick={() => handleSelectDay(d.key)}
              >
                <span className="pd-wk-dow">周{d.weekday}</span>
                <span className="pd-wk-date">{d.shortDate}</span>
                <span className="pd-wk-badge">
                  {d.status === 'study-hi' || d.status === 'study'
                    ? `✅ 学${d.item?.studyCount}次`
                    : d.status === 'login'
                      ? '🔵 登录'
                      : d.isFuture
                        ? '·'
                        : '未登'}
                </span>
                {d.item && d.item.stars > 0 && <span className="pd-wk-star">+{d.item.stars}⭐</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* 完整月历视图 */}
      <div className="pd-cal-card">
        <div className="pd-cal-bar">
          <div className="pd-cal-title">
            📅 {viewYear} 年 {viewMonth} 月学习日历
            <span className="pd-cal-range">
              登录 {monthSummary.loginDays} 天 · 学习 {monthSummary.studyDays} 天
            </span>
          </div>
          <div className="pd-cal-nav">
            <button type="button" className="pd-cal-nav-btn" onClick={() => shiftMonth(-1)}>
              ← 上月
            </button>
            {!isCurrentMonth && (
              <button
                type="button"
                className="pd-cal-nav-btn today"
                onClick={() => {
                  setViewYear(todayParts.y);
                  setViewMonth(todayParts.m);
                  setSelectedDay(todayKey);
                }}
              >
                本月
              </button>
            )}
            <button
              type="button"
              className="pd-cal-nav-btn"
              disabled={isCurrentMonth}
              onClick={() => shiftMonth(1)}
            >
              下月 →
            </button>
          </div>
        </div>

        <div className="pd-cal-legend">
          <span>
            <i className="pd-leg-dot st-study-hi" /> 深度学习 (≥3次)
          </span>
          <span>
            <i className="pd-leg-dot st-study" /> 已学习 (1-2次)
          </span>
          <span>
            <i className="pd-leg-dot st-login" /> 仅登录浏览
          </span>
          <span>
            <i className="pd-leg-dot st-none" /> 未登录
          </span>
        </div>

        <div className="pd-month-head">
          {WEEKDAY_NAMES.map((w) => (
            <div key={w} className="pd-mh-cell">
              周{w}
            </div>
          ))}
        </div>

        <div className="pd-month-grid">
          {monthCells.map((cell) => {
            if (cell.blank) {
              return <div key={cell.key} className="pd-m-blank" />;
            }
            const selected = cell.key === selectedDay;
            return (
              <button
                key={cell.key}
                type="button"
                className={`pd-m-cell st-${cell.status}${cell.isToday ? ' is-today' : ''}${selected ? ' is-sel' : ''}${cell.isFuture ? ' is-future' : ''}`}
                onClick={() => setSelectedDay(cell.key)}
              >
                <span className="pd-m-num">
                  {cell.dayNum}
                  {cell.isToday && <em className="pd-m-today-tag">今</em>}
                </span>
                <span className="pd-m-mark">
                  {cell.status === 'study-hi' || cell.status === 'study'
                    ? `学${cell.item?.studyCount}`
                    : cell.status === 'login'
                      ? '登'
                      : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 选中日期详情卡 */}
      <div className="pd-cal-detail">
        <div className="pd-item-top">
          <div className="pd-q">
            📌 {selectedParts.y} 年 {selectedParts.m} 月 {selectedParts.d} 日（周{selectedWeekday}）
          </div>
          <span className={`pd-day-pill st-${selectedStatus}`}>
            {selectedStatus === 'study-hi' || selectedStatus === 'study'
              ? `✅ 已学习 ${selectedItem?.studyCount || 0} 次`
              : selectedStatus === 'login'
                ? '🔵 仅登录浏览'
                : '⚪ 未登录'}
          </span>
        </div>

        {!selectedItem ? (
          <div className="pd-cal-detail-empty">
            这一天没有进入儿子的小学学习模块记录（按北京时间统计）。
          </div>
        ) : (
          <>
            <div className="pd-cal-detail-meta">
              <span>🚪 进入模块 {selectedItem.loginCount} 次</span>
              <span>✏️ 完成练习 {selectedItem.studyCount} 次</span>
              <span>⭐ 获得 {selectedItem.stars} 颗星</span>
            </div>

            {selectedItem.modules.length > 0 && (
              <div className="pd-badges">
                {selectedItem.modules.map((m) => (
                  <span key={m} className="pd-badge">
                    {moduleLabels[m] || m}
                  </span>
                ))}
              </div>
            )}

            {selectedEvents.length > 0 ? (
              <div className="pd-cal-ev-list">
                {selectedEvents.map((ev) => (
                  <div key={ev.id} className="pd-cal-ev-row">
                    <span className="pd-cal-ev-time">{formatBeijingTime(ev.created_at)}</span>
                    <span className="pd-badge">{moduleLabels[ev.module] || ev.module}</span>
                    <span className="pd-cal-ev-title">{ev.title}</span>
                    {ev.score !== null && ev.total !== null && (
                      <span className="pd-badge done">
                        {ev.score}/{ev.total}
                      </span>
                    )}
                    {ev.stars > 0 && <span className="pd-cal-ev-star">+{ev.stars}⭐</span>}
                  </div>
                ))}
              </div>
            ) : (
              <div className="pd-cal-detail-hint">
                💡 如需查看这一天的逐条明细，可在顶部将统计周期切换为「近 90 天」或「全部历史」。
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
