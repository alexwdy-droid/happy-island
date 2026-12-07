import { useState } from 'react';
import { JP_LEVEL_TREE_DATA, type LevelTreeLeaf } from './jpLevelTreeData';

export function JpLevelTree() {
  const [isOpen, setIsOpen] = useState(false);
  const [openLeafIds, setOpenLeafIds] = useState<Record<string, boolean>>({});

  const toggleLeaf = (leafId: string) => {
    setOpenLeafIds((prev) => ({
      ...prev,
      [leafId]: !prev[leafId],
    }));
  };

  const renderLeaf = (leaf: LevelTreeLeaf, accent: string) => {
    const isLeafOpen = Boolean(openLeafIds[leaf.id]);
    return (
      <li key={leaf.id} className={`jp-lt-leaf-item${isLeafOpen ? ' is-open' : ''}`}>
        <button
          type="button"
          className="jp-lt-leaf-btn"
          aria-expanded={isLeafOpen}
          onClick={() => toggleLeaf(leaf.id)}
          style={{ ['--lt-accent' as string]: accent }}
        >
          <span className="jp-lt-leaf-main">
            <span className="jp-lt-leaf-icon" aria-hidden="true">
              {leaf.icon}
            </span>
            <span className="jp-lt-leaf-label">{leaf.label}</span>
          </span>
          <span className="jp-lt-leaf-toggle">
            {isLeafOpen ? '收起详情 ▾' : '点开看重点 ▸'}
          </span>
        </button>

        {isLeafOpen && (
          <div
            className="jp-lt-leaf-detail"
            style={{ ['--lt-accent' as string]: accent }}
          >
            <div className="jp-lt-detail-block">
              <div className="jp-lt-detail-title">📌 在学什么</div>
              <p className="jp-lt-detail-text">{leaf.whatYouLearn}</p>
            </div>

            <div className="jp-lt-detail-block">
              <div className="jp-lt-detail-title">🎯 学习重点</div>
              <ul className="jp-lt-focus-list">
                {leaf.keyFocus.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="jp-lt-detail-block">
              <div className="jp-lt-detail-title">🧩 核心知识点</div>
              <div className="jp-lt-kp-list">
                {leaf.knowledgePoints.map((kp, idx) => (
                  <div key={idx} className="jp-lt-kp-item">
                    <strong>{kp.name}</strong>
                    <span>{kp.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </li>
    );
  };

  if (!isOpen) {
    return (
      <div className="jp-lt-collapsed-wrap">
        <button
          type="button"
          className="jp-lt-launch-btn"
          aria-expanded={false}
          onClick={() => setIsOpen(true)}
        >
          <span className="jp-lt-launch-left">
            <span className="jp-lt-launch-icon" aria-hidden="true">
              🌳
            </span>
            <span className="jp-lt-launch-text">
              <strong>JLPT N5–N1 级别作用与知识点树状图</strong>
              <small>点击展开完整树形结构，点开任意叶子节点查看该级别学什么与核心重点</small>
            </span>
          </span>
          <span className="jp-lt-launch-arrow">展开树状图 ▼</span>
        </button>
      </div>
    );
  }

  return (
    <div className="jp-rm-section jp-lt-panel">
      <div className="jp-lt-header">
        <div>
          <h3>🌳 JLPT N5–N1 级别作用与知识点树状图</h3>
          <p className="jp-lt-sub">
            从上到下理清每个级别的现实作用；点击任意叶子节点可展开「在学什么 / 学习重点 / 知识点清单」。
          </p>
        </div>
        <button
          type="button"
          className="jp-lt-close-btn"
          aria-expanded={true}
          onClick={() => setIsOpen(false)}
        >
          收起为按钮 ▲
        </button>
      </div>

      <div className="jp-lt-root-node">
        <span className="jp-lt-root-badge">ROOT</span>
        <strong>🧭 日语能力全景树（JLPT N5 → N1）</strong>
        <span>从旅游破冰到母语级深度阅读的五阶跃迁</span>
      </div>

      <ul className="jp-lt-tree-levels">
        {JP_LEVEL_TREE_DATA.map((level) => (
          <li
            key={level.id}
            className="jp-lt-level-node"
            style={{ ['--lt-accent' as string]: level.accent }}
          >
            <div className="jp-lt-level-card">
              <div className="jp-lt-level-head">
                <span className="jp-lt-level-badge">{level.badge}</span>
                <div className="jp-lt-level-meta">
                  <div className="jp-lt-level-role">{level.roleTitle}</div>
                  <div className="jp-lt-level-stats">{level.stats}</div>
                </div>
              </div>
              <p className="jp-lt-level-desc">{level.roleDesc}</p>

              <ul className="jp-lt-branches">
                {level.branches.map((branch) => (
                  <li key={branch.id} className="jp-lt-branch-node">
                    <div className="jp-lt-branch-title">
                      <span aria-hidden="true">{branch.icon}</span>
                      <span>{branch.title}</span>
                    </div>
                    <ul className="jp-lt-leaves">
                      {branch.leaves.map((leaf) => renderLeaf(leaf, level.accent))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
