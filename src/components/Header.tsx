import { useEffect, useRef, useState } from 'react';
import { clearPwaCaches } from '../core/authGuard';
import { useFamilyProfile } from '../core/profile';
import { useStars } from '../core/stars';
import { StarRulesModal } from './StarRulesModal';

interface HeaderProps {
  showHome: boolean;
  onGoHome: () => void;
  /** 宝宝模式开启长按 2 秒防误触返回首页 */
  longPressHome?: boolean;
}

const HOLD_MS = 1800;

export function Header({ showHome, onGoHome, longPressHome = false }: HeaderProps) {
  const stars = useStars();
  const profile = useFamilyProfile();
  const [holdPct, setHoldPct] = useState<number>(0);
  const [showHoldHint, setShowHoldHint] = useState<boolean>(false);
  const [showStarRules, setShowStarRules] = useState<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);

  const stopHold = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHoldPct(0);
  };

  useEffect(() => {
    return () => {
      stopHold();
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, []);

  const flashHoldHint = () => {
    setShowHoldHint(true);
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = window.setTimeout(() => setShowHoldHint(false), 1800);
  };

  const handleHomePointerDown = () => {
    if (!longPressHome) return;
    completedRef.current = false;
    startRef.current = performance.now();
    const tick = (now: number) => {
      const pct = Math.min(100, ((now - startRef.current) / HOLD_MS) * 100);
      setHoldPct(pct);
      if (pct >= 100) {
        completedRef.current = true;
        stopHold();
        setShowHoldHint(false);
        onGoHome();
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  };

  const handleHomePointerEnd = () => {
    if (!longPressHome) return;
    const wasHolding = rafRef.current !== null;
    stopHold();
    if (wasHolding && !completedRef.current) {
      flashHoldHint();
    }
  };

  const handleHomeClick = () => {
    if (longPressHome) {
      if (!completedRef.current) flashHoldHint();
      return;
    }
    onGoHome();
  };

  const handleLock = () => {
    if (window.confirm('确定要锁定并退出登录吗？下次进入需要重新输入家庭口令。')) {
      void clearPwaCaches().finally(() => {
        window.location.href = '/__auth/logout';
      });
    }
  };

  return (
    <>
      <header className={`hero${showHome ? ' hero-sub' : ''}`}>
        <div className="home-btn-wrap" hidden={!showHome}>
          <button
            type="button"
            className={`home-btn${longPressHome ? ' hold-guard' : ''}`}
            id="homeBtn"
            aria-label={longPressHome ? '长按2秒返回首页' : '返回首页'}
            title={longPressHome ? '防误触：长按 2 秒返回首页' : '返回首页'}
            onPointerDown={handleHomePointerDown}
            onPointerUp={handleHomePointerEnd}
            onPointerLeave={handleHomePointerEnd}
            onPointerCancel={handleHomePointerEnd}
            onClick={handleHomeClick}
          >
            {longPressHome && holdPct > 0 && (
              <span className="home-hold-fill" style={{ height: `${holdPct}%` }} />
            )}
            <span className="home-btn-ico">🏠</span>
            <span className="home-btn-txt">首页</span>
          </button>
          {longPressHome && showHoldHint && (
            <span className="home-hold-tip">长按 2 秒返回首页</span>
          )}
        </div>
        <div className="hero-text">
          <h1>快乐学习岛-等等加油</h1>
          <p>汉字·拼音·作文·英文·数学·日语·宝宝启蒙</p>
        </div>
        <div className="hero-actions">
          <button
            type="button"
            className={`star-badge${longPressHome ? ' is-locked' : ''}`}
            aria-label="获得星星，点击查看星星获得规则"
            title={
              profile.isPreview
                ? '当前为预览模式，测试不增加儿子星星'
                : longPressHome
                  ? '累计星星'
                  : '点击查看怎么赚星星'
            }
            onClick={() => {
              if (!longPressHome) setShowStarRules(true);
            }}
          >
            ⭐ <b id="starCount">{stars}</b>
            {!longPressHome && <span className="star-help-dot" aria-hidden="true">?</span>}
          </button>
          <button
            type="button"
            className="lock-btn"
            aria-label="锁定并退出登录"
            title="锁定并退出登录"
            onClick={handleLock}
          >
            🔒
          </button>
        </div>
        <StarRulesModal
          open={showStarRules}
          stars={stars}
          onClose={() => setShowStarRules(false)}
        />
      </header>

      {profile.isSon && (
        <div className="role-banner son" role="status">
          <span>👦 当前账号：等等（儿子）· 正常记录学习与星星</span>
          {!longPressHome && (
            <button type="button" className="role-switch-btn" onClick={handleLock}>
              切换账号
            </button>
          )}
        </div>
      )}

      {profile.isDad && (
        <div className="role-banner dad" role="status">
          <span>👨 当前账号：爸爸 · 试玩儿子卡片不记日志与星星</span>
          {!longPressHome && (
            <button type="button" className="role-switch-btn" onClick={handleLock}>
              切换账号
            </button>
          )}
        </div>
      )}

      {profile.isMom && (
        <div className={`role-banner ${profile.momSonMode ? 'son-on' : 'mom'}`} role="status">
          <span>
            {profile.momSonMode
              ? '👩 妈妈账号 · 👦 等等做题中（正常记账）'
              : '👩 当前账号：妈妈（预览不记儿子账）'}
          </span>
          <div className="role-banner-btns">
            <button
              type="button"
              className="role-toggle-btn"
              onClick={() => profile.setMomSonMode(!profile.momSonMode)}
            >
              {profile.momSonMode ? '切回预览' : '👦 切换等等做题'}
            </button>
            {!longPressHome && (
              <button type="button" className="role-switch-btn" onClick={handleLock}>
                切换账号
              </button>
            )}
          </div>
        </div>
      )}

      {profile.role === 'baby' && (
        <div className="role-banner mom" role="status">
          <span>🍼 当前账号：妹妹 · 试玩不记哥哥学习记录</span>
          {!longPressHome && (
            <button type="button" className="role-switch-btn" onClick={handleLock}>
              切换账号
            </button>
          )}
        </div>
      )}
    </>
  );
}
