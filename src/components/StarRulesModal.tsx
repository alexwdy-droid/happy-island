import { useEffect } from 'react';
import { createPortal } from 'react-dom';

interface StarRulesModalProps {
  open: boolean;
  stars: number;
  onClose: () => void;
  showSyncNote?: boolean;
}

const STAR_RULES: Array<{
  icon: string;
  name: string;
  reward: string;
  detail: string;
}> = [
  {
    icon: '📝',
    name: '考试天地',
    reward: '+3 ～ +15 ⭐',
    detail: '每日一练 3～6 颗 · 期中卷 5～12 颗 · 期末卷 6～15 颗 · 错题重考每攻克 1 题 +2 颗',
  },
  {
    icon: '🈶',
    name: '汉字 / 英文听写',
    reward: '+1 ～ +5 ⭐',
    detail: '自动报听写批改后按正确率奖励：全对 +5、≥80% +3、≥60% +2、完成 +1',
  },
  {
    icon: '🔢',
    name: '数学乐园',
    reward: '每题 +2 / 结轮 +1～5 ⭐',
    detail: '每答对 1 题实时 +2 颗，整轮结束按正确率再发 1～5 颗奖励星',
  },
  {
    icon: '📜',
    name: '古诗词 · 拼音 · 英语对话 · 电车馆',
    reward: '+1 ～ +5 ⭐',
    detail: '每完成一轮闯关/测验，按答对题数发放 1～5 颗星星',
  },
  {
    icon: '✍️',
    name: '小学作文工坊',
    reward: '+2 ～ +3 ⭐',
    detail: '修辞病句答对 +2 颗 + 结轮奖励；写满 30 字并保存作文额外 +3 颗',
  },
  {
    icon: '🔠',
    name: '26 字母 · 日语入门',
    reward: '+1 ～ +5 ⭐',
    detail: '描红、找字母、配对与听音答对每次 +1～2 颗，通关再奖 1～5 颗',
  },
];

export function StarRulesModal({
  open,
  stars,
  onClose,
  showSyncNote = false,
}: StarRulesModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="star-modal-mask"
      role="dialog"
      aria-modal="true"
      aria-label="星星获得规则"
      onClick={onClose}
    >
      <div className="star-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="star-modal-head">
          <div>
            <div className="star-modal-title">⭐ 怎么赚星星？</div>
            <div className="star-modal-sub">当前已累计 {stars} 颗星星 · 认真练习就能攒星星！</div>
          </div>
          <button
            type="button"
            className="star-modal-close"
            aria-label="关闭"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="star-rule-list">
          {STAR_RULES.map((rule) => (
            <div key={rule.name} className="star-rule-item">
              <div className="star-rule-top">
                <span className="star-rule-name">
                  {rule.icon} {rule.name}
                </span>
                <span className="star-rule-badge">{rule.reward}</span>
              </div>
              <div className="star-rule-desc">{rule.detail}</div>
            </div>
          ))}
        </div>

        <div className="star-rule-note">
          <div>📌 仅统计儿子的小学学习模块，爸爸的日语馆、宝宝启蒙屋与巧虎动画影院不会增加星星。</div>
          {showSyncNote && (
            <div style={{ marginTop: 4 }}>
              ☁️ 同步说明：孩子每次赚取的星星按增量累加到云端（多设备自动合并）；家长在看板兑换或清零后，孩子设备下次打开会自动同步为最新余额。
            </div>
          )}
        </div>

        <button type="button" className="star-modal-ok" onClick={onClose}>
          我知道啦，去赚星星 ⭐
        </button>
      </div>
    </div>,
    document.body,
  );
}
