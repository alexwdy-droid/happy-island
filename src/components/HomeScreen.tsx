import type { CSSProperties } from 'react';
import { ISLAND_MODULES } from '../modules/registry';

interface HomeScreenProps {
  onSelectModule: (id: string) => void;
}

export function HomeScreen({ onSelectModule }: HomeScreenProps) {
  return (
    <section className="screen active" id="screen-home">
      <p className="home-lead">今天想学点什么？选一个学习岛吧 ✨</p>
      <div className="menu-grid">
        {ISLAND_MODULES.map((mod) => (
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
      <div className="parent-entry-row">
        <button type="button" className="parent-entry-btn" onClick={() => onSelectModule('parent')}>
          📊 家长看板 · 查看学习记录与错题本
        </button>
      </div>
    </section>
  );
}
