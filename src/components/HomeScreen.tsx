import { useEffect, useState, type CSSProperties } from 'react';
import { useFamilyProfile } from '../core/profile';
import { beep, confetti } from '../core/sfx';
import { speakZh } from '../core/speech';
import { addStars } from '../core/stars';
import {
  completeDadMission,
  getCachedDadMission,
  refreshDadMission,
  subscribeDadMission,
  type DadMission,
} from '../core/telemetry';
import { ISLAND_MODULES } from '../modules/registry';

interface HomeScreenProps {
  onSelectModule: (id: string) => void;
}

export function HomeScreen({ onSelectModule }: HomeScreenProps) {
  const profile = useFamilyProfile();
  const kidsModules = ISLAND_MODULES.filter((m) => m.section !== 'toddler' && m.section !== 'adult');
  const toddlerModules = ISLAND_MODULES.filter((m) => m.section === 'toddler');
  const adultModules = ISLAND_MODULES.filter((m) => m.section === 'adult');

  const [mission, setMission] = useState<DadMission | null>(() => getCachedDadMission());

  useEffect(() => {
    const unsub = subscribeDadMission(setMission);
    void refreshDadMission().then((m) => {
      if (m !== undefined) setMission(m);
    });
    return unsub;
  }, []);

  const targetModMeta = mission?.targetModule
    ? ISLAND_MODULES.find((m) => m.id === mission.targetModule)
    : undefined;

  const handleSpeakMission = () => {
    if (!mission) return;
    const text = mission.note
      ? `爸爸今天的小任务是：${mission.title}。爸爸对你说：${mission.note}`
      : `爸爸今天的小任务是：${mission.title}。完成后可以得${mission.rewardStars}颗星星！`;
    speakZh(text, 0.9);
  };

  const handleCompleteMission = () => {
    if (!mission || mission.completedAt || !profile.canRecordSon) return;
    addStars(mission.rewardStars);
    beep('ok');
    confetti(36);
    completeDadMission(mission);
    speakZh(`太棒了！完成了爸爸的小任务，奖励${mission.rewardStars}颗星星！`, 0.92);
  };

  return (
    <section className="screen active" id="screen-home">
      {mission && (
        <div className={`dad-mission-card${mission.completedAt ? ' is-done' : ''}`}>
          <div className="dm-top">
            <span className="dm-badge">
              {mission.completedAt ? '🎉 爸爸任务已完成' : '💌 爸爸从日本发来的今日小任务'}
            </span>
            <span className="dm-reward">+{mission.rewardStars} ⭐</span>
          </div>
          <div className="dm-title">{mission.title}</div>
          {mission.note && <div className="dm-note">“{mission.note}”</div>}
          <div className="dm-actions">
            <button type="button" className="dm-btn ghost" onClick={handleSpeakMission}>
              🔊 听爸爸说
            </button>
            {targetModMeta && (
              <button
                type="button"
                className="dm-btn go"
                onClick={() => onSelectModule(targetModMeta.id)}
              >
                🚀 去{targetModMeta.title}
              </button>
            )}
            {mission.completedAt ? (
              <span className="dm-done-pill">✅ 已领 +{mission.rewardStars}⭐</span>
            ) : profile.canRecordSon ? (
              <button type="button" className="dm-btn done" onClick={handleCompleteMission}>
                ✅ 我完成啦！
              </button>
            ) : (
              <span className="dm-preview-pill">👁️ 仅等等账号可打卡领星</span>
            )}
          </div>
        </div>
      )}

      <div className="home-sec-head">
        <span>🎒 等等的小学岛</span>
        <span className="home-sec-hint">
          {profile.isPreview ? '当前为预览模式，测试不记儿子日志与星星' : '高频学科排在最前，选一个开始吧 ✨'}
        </span>
      </div>
      <div className="menu-grid">
        {kidsModules.map((mod) => (
          <button
            key={mod.id}
            type="button"
            className="menu-card"
            data-module={mod.id}
            style={{ '--c1': mod.colors[0], '--c2': mod.colors[1] } as CSSProperties}
            onClick={() => onSelectModule(mod.id)}
          >
            <span className="mc-icon">{mod.icon}</span>
            <span className="mc-title">{mod.title}</span>
            <span className="mc-sub">{mod.subtitle}</span>
            <span className="mc-arrow">→</span>
          </button>
        ))}
      </div>
      <p className="home-tip">学完记得回来看看星星有没有变多 ⭐</p>

      {toddlerModules.length > 0 && (
        <div className="toddler-section">
          <div className="home-sec-head toddler">
            <span>🍼 妹妹启蒙角</span>
            <span className="home-sec-hint">宝宝大卡片点读 · 巧虎动画影院</span>
          </div>
          <div className="toddler-grid">
            {toddlerModules.map((mod) => (
              <button
                key={mod.id}
                type="button"
                className="menu-card toddler-card"
                data-module={mod.id}
                style={{ '--c1': mod.colors[0], '--c2': mod.colors[1] } as CSSProperties}
                onClick={() => onSelectModule(mod.id)}
              >
                <span className="mc-icon">{mod.icon}</span>
                <span className="mc-title">{mod.title}</span>
                <span className="mc-sub">{mod.subtitle}</span>
                <span className="mc-arrow">→</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {adultModules.length > 0 && (
        <div className="adult-section">
          <div className="adult-section-head">
            <span>🗼 爸爸进阶专区</span>
            <span className="adult-section-hint">可收藏 /jp 到手机主屏一键直达</span>
          </div>
          <div className="adult-grid">
            {adultModules.map((mod) => (
              <button
                key={mod.id}
                type="button"
                className="menu-card adult-card"
                data-module={mod.id}
                style={{ '--c1': mod.colors[0], '--c2': mod.colors[1] } as CSSProperties}
                onClick={() => onSelectModule(mod.id)}
              >
                <span className="mc-icon">{mod.icon}</span>
                <span className="mc-title">{mod.title}</span>
                <span className="mc-sub">{mod.subtitle}</span>
                <span className="mc-arrow">→</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="parent-entry-row">
        <button type="button" className="parent-entry-btn" onClick={() => onSelectModule('parent')}>
          📊 家长看板 · 学习日历 · 错题本 · 布置任务
        </button>
      </div>
    </section>
  );
}
