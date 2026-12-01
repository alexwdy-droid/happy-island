import type { CSSProperties } from 'react';
import { ISLAND_MODULES } from '../modules/registry';

interface HomeScreenProps {
  onSelectModule: (id: string) => void;
}

export function HomeScreen({ onSelectModule }: HomeScreenProps) {
  const kidsModules = ISLAND_MODULES.filter((m) => m.section !== 'adult');
  const adultModules = ISLAND_MODULES.filter((m) => m.section === 'adult');

  return (
    <section className="screen active" id="screen-home">
      <p className="home-lead">今天想学点什么？选一个学习岛吧 ✨</p>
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

      {adultModules.length > 0 && (
        <div className="adult-section">
          <div className="adult-section-head">
            <span>🗼 爸爸进阶专区</span>
            <span className="adult-section-hint">可收藏 /jp 到手机主屏一键直达</span>
          </div>
          {adultModules.map((mod) => (
            <button
              key={mod.id}
              type="button"
              className="adult-card"
              data-module={mod.id}
              style={{ '--c1': mod.colors[0], '--c2': mod.colors[1] } as CSSProperties}
              onClick={() => onSelectModule(mod.id)}
            >
              <span className="ac-icon">{mod.icon}</span>
              <span className="ac-body">
                <span className="ac-title">{mod.title}</span>
                <span className="ac-sub">{mod.subtitle}</span>
              </span>
              <span className="ac-arrow">进入 →</span>
            </button>
          ))}
        </div>
      )}

      <div className="parent-entry-row">
        <button type="button" className="parent-entry-btn" onClick={() => onSelectModule('parent')}>
          📊 家长看板 · 查看学习记录与错题本
        </button>
      </div>
    </section>
  );
}
