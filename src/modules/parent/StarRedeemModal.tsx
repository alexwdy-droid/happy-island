import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export interface StarRedemptionItem {
  id: string;
  redeemedAt: string;
  action: 'deduct' | 'reset';
  amount: number;
  before: number;
  after: number;
  note: string;
}

interface StarRedeemModalProps {
  open: boolean;
  stars: number;
  redemptions: StarRedemptionItem[];
  onClose: () => void;
  onSubmit: (payload: {
    action: 'deduct' | 'reset';
    amount?: number;
    note: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

const QUICK_AMOUNTS = [5, 10, 20, 30] as const;

function formatRedeemTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function StarRedeemModal({
  open,
  stars,
  redemptions,
  onClose,
  onSubmit,
}: StarRedeemModalProps) {
  const [mode, setMode] = useState<'deduct' | 'reset'>('deduct');
  const [amountInput, setAmountInput] = useState('10');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setMsg(null);
    setMode('deduct');
    setAmountInput(String(Math.min(10, Math.max(1, stars))));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, stars, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const parsedAmount = Math.max(0, Math.floor(Number(amountInput) || 0));
  const effectiveDeduct = mode === 'reset' ? stars : Math.min(stars, parsedAmount);
  const previewAfter = Math.max(0, stars - effectiveDeduct);
  const canConfirm = !submitting && stars > 0 && effectiveDeduct > 0;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setSubmitting(true);
    setMsg(null);
    const res = await onSubmit({
      action: mode,
      amount: mode === 'deduct' ? effectiveDeduct : undefined,
      note: note.trim(),
    });
    setSubmitting(false);
    if (res.ok) {
      setNote('');
      setMsg({
        kind: 'ok',
        text:
          mode === 'reset'
            ? `已全部清零（本次兑换 ${effectiveDeduct} ⭐），孩子设备下次打开将自动同步！`
            : `已成功扣减 ${effectiveDeduct} ⭐，剩余 ${previewAfter} ⭐！`,
      });
    } else {
      setMsg({ kind: 'err', text: res.error || '操作失败，请重试' });
    }
  };

  return createPortal(
    <div
      className="star-modal-mask"
      role="dialog"
      aria-modal="true"
      aria-label="兑换奖励与星星清零"
      onClick={onClose}
    >
      <div className="star-modal-card pd-redeem-card" onClick={(e) => e.stopPropagation()}>
        <div className="star-modal-head">
          <div>
            <div className="star-modal-title">🎁 星星兑换奖励 / 清零</div>
            <div className="star-modal-sub">发完奖励扣减或清零，儿子国内设备打开会自动同步余额</div>
          </div>
          <button type="button" className="star-modal-close" aria-label="关闭" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="pd-redeem-bal">
          <span>当前累计星星</span>
          <b>⭐ {stars}</b>
        </div>

        {/* 快捷选择 */}
        <div className="pd-redeem-quick">
          {QUICK_AMOUNTS.map((n) => (
            <button
              key={n}
              type="button"
              disabled={stars <= 0}
              className={`pd-rq-btn${mode === 'deduct' && parsedAmount === n ? ' on' : ''}`}
              onClick={() => {
                setMode('deduct');
                setAmountInput(String(Math.min(n, stars)));
                setMsg(null);
              }}
            >
              -{n} ⭐
            </button>
          ))}
          <button
            type="button"
            disabled={stars <= 0}
            className={`pd-rq-btn reset${mode === 'reset' ? ' on' : ''}`}
            onClick={() => {
              setMode('reset');
              setMsg(null);
            }}
          >
            🧹 全部清零
          </button>
        </div>

        {/* 自定义数量与备注 */}
        <div className="pd-redeem-form">
          {mode === 'deduct' && (
            <label className="pd-redeem-field">
              <span>自定义扣减颗数</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={Math.max(1, stars)}
                className="pd-redeem-input"
                value={amountInput}
                disabled={stars <= 0}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setMsg(null);
                }}
              />
            </label>
          )}
          <label className="pd-redeem-field">
            <span>奖励备注（选填）</span>
            <input
              type="text"
              maxLength={60}
              className="pd-redeem-input"
              placeholder="例如：兑换小电车模型、买乐高、看动画"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </div>

        {stars > 0 ? (
          <div className="pd-redeem-preview">
            本次操作：
            <b>
              {mode === 'reset' ? `全部清零（-${effectiveDeduct} ⭐）` : `扣减 ${effectiveDeduct} ⭐`}
            </b>
            ，操作后剩余 <b>⭐ {previewAfter}</b>
          </div>
        ) : (
          <div className="pd-redeem-preview">当前星星为 0，等宝贝继续学习攒够星星再来兑换吧！</div>
        )}

        {msg && <div className={`pd-redeem-msg ${msg.kind}`}>{msg.text}</div>}

        <button
          type="button"
          className={`pd-redeem-submit${mode === 'reset' ? ' danger' : ''}`}
          disabled={!canConfirm}
          onClick={() => void handleConfirm()}
        >
          {submitting
            ? '正在更新云端余额...'
            : mode === 'reset'
              ? `🧹 确认全部清零（-${effectiveDeduct} ⭐）`
              : `🎁 确认扣减 ${effectiveDeduct} ⭐`}
        </button>

        {/* 最近兑换记录 */}
        {redemptions.length > 0 && (
          <div className="pd-redeem-hist">
            <div className="pd-redeem-hist-t">📜 最近兑换 / 清零记录</div>
            <div className="pd-redeem-hist-list">
              {redemptions.slice(0, 8).map((item) => (
                <div key={item.id} className="pd-redeem-hist-row">
                  <div className="pd-rh-main">
                    <span className="pd-rh-note">{item.note}</span>
                    <span className="pd-rh-time">{formatRedeemTime(item.redeemedAt)}</span>
                  </div>
                  <div className="pd-rh-num">
                    <span className="pd-rh-amt">-{item.amount}⭐</span>
                    <span className="pd-rh-chg">
                      {item.before}→{item.after}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
