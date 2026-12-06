import { useCallback, useEffect, useMemo, useState } from 'react';
import { StarRulesModal } from '../../components/StarRulesModal';
import { speakRichZh } from '../../core/aiTts';
import { speakJa, speakSeq, speakZh } from '../../core/speech';
import { setStars } from '../../core/stars';
import { refreshDadMission, type DadMission } from '../../core/telemetry';
import { StarRedeemModal, type StarRedemptionItem } from './StarRedeemModal';
import { StudyCalendar, type DailyCalendarItem } from './StudyCalendar';
import './parent.css';

type RangeKey = '7' | '30' | '90' | 'all';

interface LearningEvent {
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

interface WrongItem {
  id: number;
  module: string;
  category: string;
  question: string;
  correct_answer: string;
  last_user_answer: string;
  wrong_count: number;
  mastered: boolean;
  last_wrong_at: string;
}

interface EssayWork {
  title?: string;
  text?: string;
  chars?: number;
  date?: string;
  genre?: string;
}

interface EssayFav {
  w?: string;
  d?: string;
  ex?: string;
}

interface ModuleStat {
  module: string;
  count: number;
  stars: number;
}

interface FamilyActivityRecent {
  createdAt: string;
  module: string;
  action: string;
  title: string;
}

interface FamilyRoleCard {
  totalEvents: number;
  activeDays: number;
  lastActiveAt: string | null;
  topModules: Array<{ module: string; count: number }>;
  recent: FamilyActivityRecent[];
}

interface DadFamilyCard extends FamilyRoleCard {
  jp: {
    courseDone: number;
    vocabTotal: number;
    vocabMastered: number;
    streakDays: number;
    srsCount: number;
    updatedAt: string | null;
  };
  menkyo: {
    totalAnswered: number;
    accuracy: number;
    examCount: number;
    examPassed: number;
    updatedAt: string | null;
  };
}

interface ParentData {
  configured: boolean;
  requiresPin?: boolean;
  range?: RangeKey;
  serverToday?: string;
  summary?: {
    stars: number;
    starsEpoch?: number;
    todayCount: number;
    todayStudyCount?: number;
    todayStars: number;
    rangeActiveDays: number;
    rangeEvents: number;
    totalActiveDays: number;
    totalEventsAll: number;
    unmasteredWrong: number;
    masteredWrong: number;
    updatedAt: string | null;
    bestScores: Record<string, number>;
    moduleStats: ModuleStat[];
  };
  starRedemptions?: StarRedemptionItem[];
  dadMission?: DadMission | null;
  dailyCalendar?: DailyCalendarItem[];
  recentEvents?: LearningEvent[];
  wrongItems?: WrongItem[];
  essayWorks?: EssayWork[];
  essayFavs?: EssayFav[];
  familyCards?: {
    dad: DadFamilyCard;
    mom: FamilyRoleCard;
  };
}

const MISSION_PRESETS = [
  {
    label: '📝 每日一练 1 套',
    title: '完成 1 套「考试天地」每日一练',
    note: '认真审题不粗心，做完晚上和爸爸分享分数！',
    targetModule: 'exam',
    rewardStars: 10,
  },
  {
    label: '🈶 听写 5 个生字',
    title: '用「汉字王国」自动听写 5 个二年级生字',
    note: '写完对照田字格检查一下笔画顺序哦！',
    targetModule: 'hanzi',
    rewardStars: 8,
  },
  {
    label: '🔢 数学口算闯关',
    title: '在「数学乐园」进阶档完成 1 轮口算闯关',
    note: '爸爸在东京给你加油，冲一轮全对！',
    targetModule: 'math',
    rewardStars: 8,
  },
  {
    label: '🗾 描红 3 个假名',
    title: '在「日语入门」按笔顺描红 3 个假名并跟读',
    note: '学会了教爸爸怎么读，爸爸很期待！',
    targetModule: 'kata',
    rewardStars: 10,
  },
];

const MISSION_TARGET_OPTIONS = [
  { id: '', label: '不指定（仅展示任务）' },
  { id: 'exam', label: '📝 考试天地' },
  { id: 'hanzi', label: '🈶 汉字王国' },
  { id: 'math', label: '🔢 数学乐园' },
  { id: 'essay', label: '✍️ 小学作文工坊' },
  { id: 'poetry', label: '📜 古诗词乐园' },
  { id: 'word', label: '📚 英文单词学习' },
  { id: 'pinyin', label: '📣 拼音乐园' },
  { id: 'kata', label: '🗾 日语入门练习' },
];

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: '7', label: '近 7 天' },
  { key: '30', label: '近 30 天' },
  { key: '90', label: '近 90 天' },
  { key: 'all', label: '全部历史' },
];

const MODULE_LABELS: Record<string, string> = {
  hanzi: '🈶 汉字',
  pinyin: '📣 拼音',
  essay: '✍️ 作文',
  poetry: '📜 古诗词',
  word: '📚 英文单词',
  letters: '🔠 26字母',
  phonics: '🔤 音标',
  math: '🔢 数学',
  exam: '📝 考试天地',
  kata: '🗾 日语入门',
  jp: '🗼 日语馆',
  menkyo: '🚗 外免切替',
  baby: '🧸 启蒙屋',
  shimajiro: '🐯 巧虎影院',
  parent: '📊 家长看板',
};

const SON_WRONG_FILTERS = ['all', 'exam', 'math', 'hanzi', 'pinyin', 'poetry', 'word', 'letters', 'essay', 'kata'] as const;
const SON_TIMELINE_FILTERS = ['all', 'exam', 'hanzi', 'pinyin', 'poetry', 'essay', 'word', 'letters', 'phonics', 'math', 'kata'] as const;

function getClientBeijingToday(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

const BEST_LABELS: Record<string, string> = {
  'abc-best': '🔠 英文字母测验（满分10）',
  'py-best': '📣 拼音小测试（满分10）',
  'kata-best': '🗾 日语听音选假名（满分10）',
  'es-quiz-best': '✍️ 作文修辞病句（满分10）',
};

function fmtTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const m = parts.find((p) => p.type === 'month')?.value || '';
  const day = parts.find((p) => p.type === 'day')?.value || '';
  const h = parts.find((p) => p.type === 'hour')?.value || '';
  const min = parts.find((p) => p.type === 'minute')?.value || '';
  return `${m}-${day} ${h}:${min}`;
}

function formatDualTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const fmt = (tz: string) =>
    new Intl.DateTimeFormat('zh-CN', {
      timeZone: tz,
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  return `${fmt('Asia/Tokyo')} 日本 · ${fmt('Asia/Shanghai')} 北京`;
}

function formatBestKey(key: string): string {
  if (BEST_LABELS[key]) return BEST_LABELS[key];
  if (key.startsWith('math-best-')) {
    return `🔢 数学纪录（${key.replace('math-best-', '')}）`;
  }
  return key;
}

function speakWrongItem(item: WrongItem): void {
  if (item.module === 'word' || item.module === 'letters' || item.module === 'phonics') {
    speakSeq([{ text: item.correct_answer, rate: 0.88 }]);
  } else if (item.module === 'kata') {
    speakJa(item.correct_answer.split(' ')[0], 0.8);
  } else {
    speakZh(`${item.question}，正确答案是 ${item.correct_answer}`, 0.9);
  }
}

type TabKey = 'calendar' | 'wrong' | 'timeline' | 'essays' | 'scores';

const PIN_SESSION_KEY = 'hi-parent-pin';

export default function ParentDashboard() {
  const [pin, setPin] = useState<string>(() => sessionStorage.getItem(PIN_SESSION_KEY) || '');
  const [pinInput, setPinInput] = useState('');
  const [needPin, setNeedPin] = useState(false);
  const [pinError, setPinError] = useState('');

  const [range, setRange] = useState<RangeKey>('30');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<ParentData | null>(null);

  const [tab, setTab] = useState<TabKey>('calendar');
  const [modFilter, setModFilter] = useState<string>('all');
  const [timelineMod, setTimelineMod] = useState<string>('all');
  const [onlyUnmastered, setOnlyUnmastered] = useState(true);
  const [showStarRules, setShowStarRules] = useState(false);
  const [showStarRedeem, setShowStarRedeem] = useState(false);

  const [missionOpen, setMissionOpen] = useState(false);
  const [missionTitle, setMissionTitle] = useState('');
  const [missionNote, setMissionNote] = useState('');
  const [missionModule, setMissionModule] = useState('exam');
  const [missionReward, setMissionReward] = useState(10);
  const [missionSaving, setMissionSaving] = useState(false);
  const [missionFeedback, setMissionFeedback] = useState('');

  const fetchData = useCallback(
    async (overridePin?: string, overrideRange?: RangeKey) => {
      setLoading(true);
      setError('');
      setPinError('');
      const activePin = overridePin !== undefined ? overridePin : pin;
      const activeRange = overrideRange !== undefined ? overrideRange : range;
      try {
        const headers: Record<string, string> = {};
        if (activePin) headers['x-parent-pin'] = activePin;
        const res = await fetch(`/api/parent?range=${activeRange}`, {
          cache: 'no-store',
          credentials: 'same-origin',
          headers,
        });
        if (res.status === 401) {
          const body = (await res.json().catch(() => ({}))) as { requiresPin?: boolean };
          if (body.requiresPin) {
            setNeedPin(true);
            if (activePin) setPinError('家长密码不对，请重试');
            setLoading(false);
            return;
          }
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as ParentData;
        setNeedPin(false);
        if (activePin) sessionStorage.setItem(PIN_SESSION_KEY, activePin);
        setData(json);
        if (json.dadMission) {
          setMissionTitle((prev) => prev || json.dadMission?.title || '');
          setMissionNote((prev) => prev || json.dadMission?.note || '');
          setMissionModule((prev) => prev || json.dadMission?.targetModule || 'exam');
          setMissionReward(json.dadMission.rewardStars || 10);
        }
      } catch {
        setError('暂时无法连接云端学习记录，请确认已部署到 Vercel 且网络连接正常。');
      } finally {
        setLoading(false);
      }
    },
    [pin, range],
  );

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleRangeChange = (nextRange: RangeKey) => {
    setRange(nextRange);
    void fetchData(undefined, nextRange);
  };

  const handleToggleMastered = async (item: WrongItem) => {
    const nextVal = !item.mastered;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (pin) headers['x-parent-pin'] = pin;
    const res = await fetch('/api/parent', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers,
      body: JSON.stringify({ id: item.id, mastered: nextVal }),
    });
    if (res.ok) {
      setData((prev) => {
        if (!prev?.wrongItems || !prev.summary) return prev;
        const updated = prev.wrongItems.map((w) => (w.id === item.id ? { ...w, mastered: nextVal } : w));
        return {
          ...prev,
          wrongItems: updated,
          summary: {
            ...prev.summary,
            unmasteredWrong: updated.filter((w) => !w.mastered).length,
            masteredWrong: updated.filter((w) => w.mastered).length,
          },
        };
      });
    }
  };

  const handleDeleteWrong = async (id: number) => {
    const headers: Record<string, string> = {};
    if (pin) headers['x-parent-pin'] = pin;
    const res = await fetch(`/api/parent?id=${id}`, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers,
    });
    if (res.ok) {
      setData((prev) => {
        if (!prev?.wrongItems || !prev.summary) return prev;
        const updated = prev.wrongItems.filter((w) => w.id !== id);
        return {
          ...prev,
          wrongItems: updated,
          summary: {
            ...prev.summary,
            unmasteredWrong: updated.filter((w) => !w.mastered).length,
            masteredWrong: updated.filter((w) => w.mastered).length,
          },
        };
      });
    }
  };

  const handleClearMastered = async () => {
    if (!window.confirm('确定清空所有已掌握的错题记录吗？')) return;
    const headers: Record<string, string> = {};
    if (pin) headers['x-parent-pin'] = pin;
    const res = await fetch('/api/parent?clearMastered=1', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers,
    });
    if (res.ok) void fetchData();
  };

  const handleDeleteEvent = async (eventId: number) => {
    if (!window.confirm('确定删除这条学习记录吗？（不会影响已得星星，如需扣减星星请用顶部“兑换/清零”）')) {
      return;
    }
    const headers: Record<string, string> = {};
    if (pin) headers['x-parent-pin'] = pin;
    const res = await fetch(`/api/parent?eventId=${eventId}`, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers,
    });
    if (res.ok) {
      setData((prev) => {
        if (!prev?.recentEvents) return prev;
        return {
          ...prev,
          recentEvents: prev.recentEvents.filter((ev) => ev.id !== eventId),
        };
      });
    }
  };

  const handleRedeemStars = async (payload: {
    action: 'deduct' | 'reset';
    amount?: number;
    note: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (pin) headers['x-parent-pin'] = pin;
      const res = await fetch('/api/parent', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        stars?: number;
        starsEpoch?: number;
        starRedemptions?: StarRedemptionItem[];
        error?: string;
      };
      if (!res.ok || !json.ok || typeof json.stars !== 'number') {
        return { ok: false, error: json.error || '更新失败，请检查网络连接' };
      }
      // 同步更新当前设备顶部星星数与看板缓存
      setStars(json.stars);
      setData((prev) => {
        if (!prev?.summary) return prev;
        return {
          ...prev,
          summary: {
            ...prev.summary,
            stars: json.stars as number,
            starsEpoch: json.starsEpoch ?? prev.summary.starsEpoch,
          },
          starRedemptions: Array.isArray(json.starRedemptions)
            ? json.starRedemptions
            : prev.starRedemptions,
        };
      });
      return { ok: true };
    } catch {
      return { ok: false, error: '网络异常，请稍后再试' };
    }
  };

  const handleSaveMission = async () => {
    const cleanTitle = missionTitle.trim();
    if (!cleanTitle) {
      setMissionFeedback('请先填写任务内容');
      return;
    }
    setMissionSaving(true);
    setMissionFeedback('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (pin) headers['x-parent-pin'] = pin;
      const res = await fetch('/api/parent', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          action: 'set-mission',
          title: cleanTitle,
          note: missionNote.trim(),
          targetModule: missionModule,
          rewardStars: missionReward,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        dadMission?: DadMission | null;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setMissionFeedback(json.error || '发送失败，请重试');
        return;
      }
      setData((prev) => (prev ? { ...prev, dadMission: json.dadMission ?? null } : prev));
      setMissionFeedback('✅ 已发送到儿子首页！等等打开 App 就能看到');
      setMissionOpen(false);
      void refreshDadMission();
    } catch {
      setMissionFeedback('网络异常，请稍后再试');
    } finally {
      setMissionSaving(false);
    }
  };

  const handleClearMission = async () => {
    setMissionSaving(true);
    setMissionFeedback('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (pin) headers['x-parent-pin'] = pin;
      const res = await fetch('/api/parent', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({ action: 'clear-mission' }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setMissionFeedback(json.error || '清除失败');
        return;
      }
      setData((prev) => (prev ? { ...prev, dadMission: null } : prev));
      setMissionTitle('');
      setMissionNote('');
      setMissionFeedback('已撤下当前任务');
      void refreshDadMission();
    } catch {
      setMissionFeedback('网络异常，请稍后再试');
    } finally {
      setMissionSaving(false);
    }
  };

  const filteredWrongs = useMemo(() => {
    const list = data?.wrongItems || [];
    return list.filter((w) => {
      if (onlyUnmastered && w.mastered) return false;
      if (modFilter !== 'all' && w.module !== modFilter) return false;
      return true;
    });
  }, [data?.wrongItems, modFilter, onlyUnmastered]);

  const filteredEvents = useMemo(() => {
    const list = data?.recentEvents || [];
    if (timelineMod === 'all') return list;
    return list.filter((ev) => ev.module === timelineMod);
  }, [data?.recentEvents, timelineMod]);

  const maxModuleCount = useMemo(() => {
    const stats = data?.summary?.moduleStats || [];
    return Math.max(1, ...stats.map((s) => s.count));
  }, [data?.summary?.moduleStats]);

  const activeRangeLabel = RANGE_OPTIONS.find((r) => r.key === range)?.label || '近 30 天';

  return (
    <section className="screen active" id="screen-parent">
      <div className="panel-card pd-wrap">
        <div className="pd-head">
          <div>
            <h2>📊 家长看板 & 家庭学习记录</h2>
            <p className="pd-sub">顶部并列展示等等、爸爸、妈妈的使用与学习进展，下方为等等的详细学习日历与错题本</p>
          </div>
          {!needPin && (
            <button type="button" className="btn ghost" onClick={() => void fetchData()} disabled={loading}>
              {loading ? '同步中...' : '🔄 刷新最新记录'}
            </button>
          )}
        </div>

        {!needPin && data?.configured && (
          <div className="pd-chips" role="group" aria-label="统计周期">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`pd-chip${range === opt.key ? ' on' : ''}`}
                onClick={() => handleRangeChange(opt.key)}
              >
                📅 {opt.label}
              </button>
            ))}
          </div>
        )}

        {needPin ? (
          <form
            className="pd-pin-box"
            onSubmit={(e) => {
              e.preventDefault();
              setPin(pinInput.trim());
              void fetchData(pinInput.trim());
            }}
          >
            <div style={{ fontSize: 42 }}>👨‍👩‍👧</div>
            <div style={{ fontWeight: 800, fontSize: 17 }}>请输入家长查看密码</div>
            <input
              type="password"
              className="pd-pin-input"
              placeholder="家长密码 (PARENT_PIN)"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              autoFocus
            />
            {pinError && <div style={{ color: '#c92a54', fontSize: 13, fontWeight: 700 }}>{pinError}</div>}
            <button type="submit" className="btn primary">
              解锁家长看板
            </button>
          </form>
        ) : error ? (
          <div className="pd-empty">{error}</div>
        ) : loading && !data ? (
          <div className="pd-empty">正在拉取云端学习记录...</div>
        ) : data && !data.configured ? (
          <div className="pd-setup">
            <b>🛠️ 还差最后一步：给 Vercel 接上免费云数据库（1 分钟）</b>
            <ol>
              <li>
                打开你的 Vercel 项目 → 顶部进入 <b>Storage</b> → 点击 <b>Create Database</b>。
              </li>
              <li>
                选择 <b>Neon</b>（Serverless Postgres，选 <b>Free</b> 免费套餐）并关联到 <b>happy-island</b> 项目。
              </li>
              <li>
                Vercel 会自动注入 <code>DATABASE_URL</code>，去 <b>Deployments</b> 点一次 <b>Redeploy</b>，建表和远程同步就会自动生效！
              </li>
            </ol>
          </div>
        ) : data?.summary ? (
          <>
            {/* 三列并列：等等 / 爸爸 / 妈妈 家庭记录总览卡片 */}
            <div className="pd-family-grid">
              {/* 1. 等等的记录（高亮主看板） */}
              <div className="pd-fam-card is-son is-highlighted">
                <div className="pd-fam-head">
                  <span className="pd-fam-name">
                    👦 等等的记录
                    <span className="pd-fam-active-pill">下方详情 ↓</span>
                  </span>
                  <span className="pd-fam-time">
                    {data.recentEvents?.[0]?.created_at
                      ? `最近 ${fmtTime(data.recentEvents[0].created_at)}`
                      : data.summary.updatedAt
                        ? `更新 ${fmtTime(data.summary.updatedAt)}`
                        : '暂无记录'}
                  </span>
                </div>
                <div className="pd-fam-metrics">
                  <div>
                    <b>⭐ {data.summary.stars}</b>
                    <span>累计星星</span>
                  </div>
                  <div>
                    <b>{data.summary.todayStudyCount ?? data.summary.todayCount}</b>
                    <span>今日学习</span>
                  </div>
                  <div>
                    <b>{data.summary.totalActiveDays} 天</b>
                    <span>累计活跃</span>
                  </div>
                </div>
                <div className="pd-fam-recent">
                  {data.recentEvents?.[0] ? (
                    <div className="pd-fam-row">
                      <span className="pd-fam-mod">
                        {MODULE_LABELS[data.recentEvents[0].module] || data.recentEvents[0].module}
                      </span>
                      <span className="pd-fam-txt">{data.recentEvents[0].title}</span>
                    </div>
                  ) : (
                    <div className="pd-fam-empty">今天还没有新的学习记录</div>
                  )}
                </div>
              </div>

              {/* 2. 爸爸的记录 */}
              <div className="pd-fam-card is-dad">
                <div className="pd-fam-head">
                  <span className="pd-fam-name">👨 爸爸的记录</span>
                  <span className="pd-fam-time">
                    {data.familyCards?.dad.lastActiveAt
                      ? `最近 ${fmtTime(data.familyCards.dad.lastActiveAt)}`
                      : '暂无记录'}
                  </span>
                </div>
                <div className="pd-fam-metrics">
                  <div>
                    <b>{data.familyCards?.dad.jp.courseDone ?? 0} 课</b>
                    <span>日语已学</span>
                  </div>
                  <div>
                    <b>{data.familyCards?.dad.jp.vocabMastered ?? 0}/{data.familyCards?.dad.jp.vocabTotal ?? 0}</b>
                    <span>掌握/背词</span>
                  </div>
                  <div>
                    <b>{data.familyCards?.dad.menkyo.totalAnswered ?? 0} 题</b>
                    <span>
                      外免{data.familyCards?.dad.menkyo.totalAnswered ? ` ${data.familyCards.dad.menkyo.accuracy}%` : ''}
                    </span>
                  </div>
                </div>
                <div className="pd-fam-tags">
                  {(data.familyCards?.dad.jp.streakDays ?? 0) > 0 && (
                    <span className="pd-fam-tag">🔥 日语连学 {data.familyCards?.dad.jp.streakDays} 天</span>
                  )}
                  {(data.familyCards?.dad.menkyo.examCount ?? 0) > 0 && (
                    <span className="pd-fam-tag">
                      🚗 模拟考 {data.familyCards?.dad.menkyo.examPassed}/{data.familyCards?.dad.menkyo.examCount} 通过
                    </span>
                  )}
                  {(data.familyCards?.dad.activeDays ?? 0) > 0 && (
                    <span className="pd-fam-tag">📅 活跃 {data.familyCards?.dad.activeDays} 天</span>
                  )}
                </div>
                <div className="pd-fam-recent">
                  {data.familyCards?.dad.recent?.length ? (
                    data.familyCards.dad.recent.slice(0, 2).map((item, i) => (
                      <div key={`dad-${i}`} className="pd-fam-row">
                        <span className="pd-fam-mod">{MODULE_LABELS[item.module] || item.module}</span>
                        <span className="pd-fam-txt">{item.title}</span>
                        <span className="pd-fam-ts">{fmtTime(item.createdAt)}</span>
                      </div>
                    ))
                  ) : (
                    <div className="pd-fam-empty">使用爸爸口令登录后自动记录动态</div>
                  )}
                </div>
              </div>

              {/* 3. 妈妈的记录 */}
              <div className="pd-fam-card is-mom">
                <div className="pd-fam-head">
                  <span className="pd-fam-name">👩 妈妈的记录</span>
                  <span className="pd-fam-time">
                    {data.familyCards?.mom.lastActiveAt
                      ? `最近 ${fmtTime(data.familyCards.mom.lastActiveAt)}`
                      : '暂无记录'}
                  </span>
                </div>
                <div className="pd-fam-metrics">
                  <div>
                    <b>{data.familyCards?.mom.activeDays ?? 0} 天</b>
                    <span>活跃天数</span>
                  </div>
                  <div>
                    <b>{data.familyCards?.mom.totalEvents ?? 0} 次</b>
                    <span>使用记录</span>
                  </div>
                  <div>
                    <b>{data.familyCards?.mom.topModules?.length ?? 0} 个</b>
                    <span>常逛板块</span>
                  </div>
                </div>
                {data.familyCards?.mom.topModules?.length ? (
                  <div className="pd-fam-tags">
                    {data.familyCards.mom.topModules.slice(0, 3).map((m) => (
                      <span key={m.module} className="pd-fam-tag">
                        {MODULE_LABELS[m.module] || m.module} ×{m.count}
                      </span>
                    ))}
                  </div>
                ) : null}
                <div className="pd-fam-recent">
                  {data.familyCards?.mom.recent?.length ? (
                    data.familyCards.mom.recent.slice(0, 2).map((item, i) => (
                      <div key={`mom-${i}`} className="pd-fam-row">
                        <span className="pd-fam-mod">{MODULE_LABELS[item.module] || item.module}</span>
                        <span className="pd-fam-txt">{item.title}</span>
                        <span className="pd-fam-ts">{fmtTime(item.createdAt)}</span>
                      </div>
                    ))
                  ) : (
                    <div className="pd-fam-empty">使用妈妈口令登录后自动记录使用时间与进展</div>
                  )}
                </div>
              </div>
            </div>

            <div className="pd-kpis">
              <div className="pd-kpi">
                <div className="pd-kpi-val gold">⭐ {data.summary.stars}</div>
                <div className="pd-kpi-lab">累计星星</div>
                <div className="pd-kpi-tools">
                  <button
                    type="button"
                    className="pd-rule-link"
                    onClick={() => setShowStarRules(true)}
                  >
                    规则 ⓘ
                  </button>
                  <button
                    type="button"
                    className="pd-redeem-link"
                    onClick={() => setShowStarRedeem(true)}
                  >
                    🎁 兑换/清零
                  </button>
                </div>
              </div>
              <div className="pd-kpi">
                <div className="pd-kpi-val ok">{data.summary.todayStudyCount ?? data.summary.todayCount}</div>
                <div className="pd-kpi-lab">今日学习（+{data.summary.todayStars}⭐）</div>
              </div>
              <div className="pd-kpi">
                <div className="pd-kpi-val warn">{data.summary.unmasteredWrong}</div>
                <div className="pd-kpi-lab">待巩固错题</div>
              </div>
              <div className="pd-kpi">
                <div className="pd-kpi-val">{data.summary.rangeActiveDays} 天</div>
                <div className="pd-kpi-lab">
                  {activeRangeLabel}活跃（累计 {data.summary.totalActiveDays} 天）
                </div>
              </div>
            </div>

            <div className="pd-mission-card">
              <div className="pd-mission-bar">
                <div className="pd-mission-info">
                  <div className="pd-mission-head">
                    <span>💌 给等等布置今日小任务 / 鼓励留言</span>
                    {data.dadMission ? (
                      <span className={`pd-mission-st${data.dadMission.completedAt ? ' done' : ''}`}>
                        {data.dadMission.completedAt ? '✅ 等等已完成！' : '⏳ 等待等等完成'}
                      </span>
                    ) : (
                      <span className="pd-mission-st empty">暂未布置</span>
                    )}
                  </div>
                  {data.dadMission ? (
                    <div className="pd-mission-cur">
                      <b>{data.dadMission.title}</b>
                      <span>（+{data.dadMission.rewardStars}⭐）</span>
                      {data.dadMission.note && <div className="pd-mission-cur-note">“{data.dadMission.note}”</div>}
                      {data.dadMission.completedAt && (
                        <div className="pd-mission-cur-time">
                          完成时间：{formatDualTime(data.dadMission.completedAt)}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="pd-mission-cur-note">
                      爸爸在东京布置一个小目标和一句话，等等打开首页立刻就能看到并领星星 ✨
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="pd-mission-toggle"
                  onClick={() => {
                    setMissionOpen((v) => !v);
                    setMissionFeedback('');
                  }}
                >
                  {missionOpen ? '收起 ▲' : data.dadMission ? '✏️ 修改 / 换新任务' : '➕ 布置今日任务'}
                </button>
              </div>

              {missionFeedback && !missionOpen && <div className="pd-mission-fb">{missionFeedback}</div>}

              {missionOpen && (
                <div className="pd-mission-form">
                  <div className="pd-mission-presets">
                    {MISSION_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        className="pd-chip"
                        onClick={() => {
                          setMissionTitle(p.title);
                          setMissionNote(p.note);
                          setMissionModule(p.targetModule);
                          setMissionReward(p.rewardStars);
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <label className="pd-mission-field">
                    <span>今日小任务</span>
                    <input
                      type="text"
                      className="pd-mission-input"
                      placeholder="例如：完成 1 套二年级每日一练"
                      maxLength={120}
                      value={missionTitle}
                      onChange={(e) => setMissionTitle(e.target.value)}
                    />
                  </label>

                  <label className="pd-mission-field">
                    <span>爸爸的鼓励留言（选填）</span>
                    <input
                      type="text"
                      className="pd-mission-input"
                      placeholder="例如：爸爸在东京给你加油，做完晚上视频告诉我！"
                      maxLength={140}
                      value={missionNote}
                      onChange={(e) => setMissionNote(e.target.value)}
                    />
                  </label>

                  <div className="pd-mission-row">
                    <label className="pd-mission-field">
                      <span>快捷直达学科</span>
                      <select
                        className="pd-mission-select"
                        value={missionModule}
                        onChange={(e) => setMissionModule(e.target.value)}
                      >
                        {MISSION_TARGET_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="pd-mission-field">
                      <span>完成奖励星星</span>
                      <div className="pd-chips">
                        {[5, 8, 10, 15].map((n) => (
                          <button
                            key={n}
                            type="button"
                            className={`pd-chip${missionReward === n ? ' on' : ''}`}
                            onClick={() => setMissionReward(n)}
                          >
                            +{n} ⭐
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {missionFeedback && <div className="pd-mission-fb">{missionFeedback}</div>}

                  <div className="pd-mission-btns">
                    <button
                      type="button"
                      className="btn primary"
                      disabled={missionSaving}
                      onClick={() => void handleSaveMission()}
                    >
                      {missionSaving ? '发送中...' : '🚀 发送到儿子首页'}
                    </button>
                    {data.dadMission && (
                      <button
                        type="button"
                        className="btn ghost"
                        disabled={missionSaving}
                        onClick={() => void handleClearMission()}
                      >
                        撤下当前任务
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="pd-tabs" role="tablist">
              <button
                type="button"
                className={`pd-tab${tab === 'calendar' ? ' on' : ''}`}
                onClick={() => setTab('calendar')}
              >
                📅 学习日历
              </button>
              <button type="button" className={`pd-tab${tab === 'wrong' ? ' on' : ''}`} onClick={() => setTab('wrong')}>
                ❌ 错题本 ({data.summary.unmasteredWrong})
              </button>
              <button
                type="button"
                className={`pd-tab${tab === 'timeline' ? ' on' : ''}`}
                onClick={() => setTab('timeline')}
              >
                📋 学习记录 ({data.recentEvents?.length || 0})
              </button>
              <button
                type="button"
                className={`pd-tab${tab === 'essays' ? ' on' : ''}`}
                onClick={() => setTab('essays')}
              >
                ✍️ 作文集 ({data.essayWorks?.length || 0})
              </button>
              <button
                type="button"
                className={`pd-tab${tab === 'scores' ? ' on' : ''}`}
                onClick={() => setTab('scores')}
              >
                🏆 成绩单
              </button>
            </div>

            {tab === 'calendar' && (
              <StudyCalendar
                todayKey={data.serverToday || getClientBeijingToday()}
                dailyCalendar={data.dailyCalendar || []}
                recentEvents={data.recentEvents || []}
                moduleLabels={MODULE_LABELS}
              />
            )}

            {tab === 'wrong' && (
              <div>
                <div className="pd-filters">
                  <div className="pd-chips">
                    {SON_WRONG_FILTERS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`pd-chip${modFilter === m ? ' on' : ''}`}
                        onClick={() => setModFilter(m)}
                      >
                        {m === 'all' ? '全部学科' : MODULE_LABELS[m]}
                      </button>
                    ))}
                  </div>
                  <div className="pd-chips">
                    <button
                      type="button"
                      className={`pd-chip${onlyUnmastered ? ' on' : ''}`}
                      onClick={() => setOnlyUnmastered((v) => !v)}
                    >
                      {onlyUnmastered ? '仅看未掌握' : '包含已掌握'}
                    </button>
                    {data.summary.masteredWrong > 0 && (
                      <button type="button" className="pd-chip" onClick={() => void handleClearMastered()}>
                        🧹 清理已掌握 ({data.summary.masteredWrong})
                      </button>
                    )}
                  </div>
                </div>

                {filteredWrongs.length === 0 ? (
                  <div className="pd-empty">
                    {onlyUnmastered ? '🎉 太棒了！当前筛选下没有未掌握的错题啦！' : '还没有错题记录，孩子做测验答错时会自动收录到这里。'}
                  </div>
                ) : (
                  <div className="pd-list">
                    {filteredWrongs.map((w) => (
                      <div key={w.id} className={`pd-item${w.mastered ? ' mastered' : ''}`}>
                        <div className="pd-item-top">
                          <div className="pd-badges">
                            <span className="pd-badge">
                              {MODULE_LABELS[w.module] || w.module}
                              {w.category ? ` · ${w.category}` : ''}
                            </span>
                            <span className="pd-badge cnt">错 {w.wrong_count} 次</span>
                            {w.mastered && <span className="pd-badge done">✅ 已掌握</span>}
                          </div>
                          <span className="pd-time">{formatDualTime(w.last_wrong_at)}</span>
                        </div>
                        <div className="pd-q">{w.question}</div>
                        <div className="pd-ans-row">
                          <span className="pd-ans-ok">正确答案：{w.correct_answer}</span>
                          {w.last_user_answer && <span className="pd-ans-bad">上次错选：{w.last_user_answer}</span>}
                        </div>
                        <div className="pd-item-actions">
                          <button type="button" className="pd-mini-btn" onClick={() => speakWrongItem(w)}>
                            🔊 朗读复习
                          </button>
                          <button
                            type="button"
                            className="pd-mini-btn ok"
                            onClick={() => void handleToggleMastered(w)}
                          >
                            {w.mastered ? '↩️ 标为需复习' : '✅ 标为已掌握'}
                          </button>
                          <button
                            type="button"
                            className="pd-mini-btn danger"
                            onClick={() => void handleDeleteWrong(w.id)}
                          >
                            删除
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'timeline' && (
              <div>
                <div className="pd-filters">
                  <div className="pd-chips">
                    {SON_TIMELINE_FILTERS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`pd-chip${timelineMod === m ? ' on' : ''}`}
                        onClick={() => setTimelineMod(m)}
                      >
                        {m === 'all' ? '全部学科' : MODULE_LABELS[m]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pd-list">
                  {filteredEvents.length === 0 ? (
                    <div className="pd-empty">{activeRangeLabel}内暂无该学科记录。</div>
                  ) : (
                    filteredEvents.map((ev) => (
                      <div key={ev.id} className="pd-item">
                        <div className="pd-item-top">
                          <div className="pd-badges">
                            <span className="pd-badge">{MODULE_LABELS[ev.module] || ev.module}</span>
                            {ev.score !== null && ev.total !== null && (
                              <span className="pd-badge done">
                                得分 {ev.score} / {ev.total}
                              </span>
                            )}
                            {ev.stars > 0 && <span className="pd-badge">+{ev.stars} ⭐</span>}
                          </div>
                          <span className="pd-time">{formatDualTime(ev.created_at)}</span>
                        </div>
                        <div className="pd-q">{ev.title}</div>
                        {ev.detail && <div style={{ fontSize: 13, color: 'var(--muted)' }}>{ev.detail}</div>}
                        <div className="pd-item-actions">
                          <button
                            type="button"
                            className="pd-mini-btn danger"
                            onClick={() => void handleDeleteEvent(ev.id)}
                          >
                            🗑 删除此条记录
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {tab === 'essays' && (
              <div className="pd-list">
                {!data.essayWorks?.length ? (
                  <div className="pd-empty">孩子在「小学作文工坊」保存作文后，你可以在这里全文阅读并朗读！</div>
                ) : (
                  data.essayWorks.map((work, idx) => (
                    <div key={`${work.title || 'essay'}-${idx}`} className="pd-essay-card">
                      <div className="pd-item-top">
                        <h3 className="pd-essay-title">《{work.title || '未命名作文'}》</h3>
                        <span className="pd-time">
                          {work.date || ''} · {work.chars || 0} 字
                        </span>
                      </div>
                      <div className="pd-essay-body">{work.text}</div>
                      <div className="pd-item-actions" style={{ marginTop: 10 }}>
                        <button
                          type="button"
                          className="pd-mini-btn"
                          onClick={() => speakRichZh(`${work.title || ''}。${work.text || ''}`, 0.9)}
                        >
                          🔊 朗读全文
                        </button>
                      </div>
                    </div>
                  ))
                )}

                {Boolean(data.essayFavs?.length) && (
                  <div className="pd-item">
                    <div className="pd-q">💎 孩子收藏的好词好句（{data.essayFavs?.length} 个）</div>
                    <div className="pd-chips">
                      {data.essayFavs?.map((f, idx) => (
                        <button
                          key={`${f.w || ''}-${idx}`}
                          type="button"
                          className="pd-chip"
                          onClick={() => f.w && speakZh(f.w, 0.9)}
                        >
                          🔊 {f.w}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'scores' && (
              <div className="pd-list">
                <div className="pd-item">
                  <div className="pd-q">
                    📈 {activeRangeLabel}各科活跃分布（共 {data.summary.rangeEvents} 次，历史总计 {data.summary.totalEventsAll} 次）
                  </div>
                  {!data.summary.moduleStats.length ? (
                    <div style={{ fontSize: 13, color: 'var(--muted)' }}>{activeRangeLabel}暂无记录</div>
                  ) : (
                    data.summary.moduleStats.map((s) => (
                      <div key={s.module} className="pd-bar-row">
                        <span className="pd-bar-label">{MODULE_LABELS[s.module] || s.module}</span>
                        <div className="pd-bar-track">
                          <div
                            className="pd-bar-fill"
                            style={{ width: `${Math.max(8, Math.round((s.count / maxModuleCount) * 100))}%` }}
                          />
                        </div>
                        <span style={{ width: 64, textAlign: 'right', fontSize: 12.5, color: 'var(--muted)' }}>
                          {s.count} 次
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="pd-item">
                  <div className="pd-q">🏅 个人最高纪录</div>
                  {Object.keys(data.summary.bestScores).length === 0 ? (
                    <div style={{ fontSize: 13, color: 'var(--muted)' }}>完成一轮测验后会自动同步最高分</div>
                  ) : (
                    Object.entries(data.summary.bestScores).map(([k, v]) => (
                      <div key={k} className="pd-item-top" style={{ padding: '4px 0' }}>
                        <span style={{ fontWeight: 700, fontSize: 14 }}>{formatBestKey(k)}</span>
                        <span className="pd-badge done">{v} 分 / 题</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>
      <StarRulesModal
        open={showStarRules}
        stars={data?.summary?.stars ?? 0}
        showSyncNote
        onClose={() => setShowStarRules(false)}
      />
      <StarRedeemModal
        open={showStarRedeem}
        stars={data?.summary?.stars ?? 0}
        redemptions={data?.starRedemptions || []}
        onClose={() => setShowStarRedeem(false)}
        onSubmit={handleRedeemStars}
      />
    </section>
  );
}
