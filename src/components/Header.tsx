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
  const [accountOpen, setAccountOpen] = useState<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);
  const accountWrapRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (!accountOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (accountWrapRef.current && !accountWrapRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountOpen]);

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
    setAccountOpen(false);
    if (window.confirm('确定要退出并切换账号吗？下次进入需要重新输入对应家庭口令。')) {
      void clearPwaCaches().finally(() => {
        window.location.href = '/__auth/logout';
      });
    }
  };

  const roleMeta = profile.isDad
    ? {
        emoji: '👨',
        short: '爸爸',
        cls: 'dad',
        desc: '试玩儿子卡片不记日志、不加星星',
      }
    : profile.isMom
      ? profile.momSonMode
        ? {
            emoji: '👦',
            short: '等等记账',
            cls: 'son-on',
            desc: '妈妈手机 · 当前正在记录等等学习与星星',
          }
        : {
            emoji: '👩',
            short: '妈妈',
            cls: 'mom',
            desc: '预览模式 · 点卡片不记儿子日志与星星',
          }
      : profile.role === 'baby'
        ? {
            emoji: '🍼',
            short: '妹妹',
            cls: 'mom',
            desc: '妹妹启蒙模式 · 试玩不记哥哥学习记录',
          }
        : {
            emoji: '👦',
            short: '等等',
            cls: 'son',
            desc: '儿子账号 · 正常记录学习日历与星星',
          };

  return (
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

        <div className="account-wrap" ref={accountWrapRef}>
          <button
            type="button"
            className={`account-btn ${roleMeta.cls}`}
            aria-expanded={accountOpen}
            aria-label={`当前账号：${roleMeta.short}，点击切换账号或查看状态`}
            title={`${roleMeta.short} · ${roleMeta.desc}`}
            onClick={() => setAccountOpen((v) => !v)}
          >
            <span className="acct-ico">{roleMeta.emoji}</span>
            <span className="acct-txt">{roleMeta.short}</span>
            <span className="acct-lock" aria-hidden="true">🔒</span>
          </button>

          {accountOpen && (
            <div className="account-pop" role="menu">
              <div className="acct-pop-head">
                <b>
                  {roleMeta.emoji} 当前账号：{roleMeta.short}
                </b>
                <span>{roleMeta.desc}</span>
              </div>
              {profile.isMom && (
                <button
                  type="button"
                  className="acct-pop-btn toggle"
                  onClick={() => {
                    profile.setMomSonMode(!profile.momSonMode);
                    setAccountOpen(false);
                  }}
                >
                  {profile.momSonMode ? '👩 切回妈妈预览（不记儿子账）' : '👦 切换等等做题（开启记账）'}
                </button>
              )}
              <button type="button" className="acct-pop-btn danger" onClick={handleLock}>
                🔒 切换账号 / 退出登录
              </button>
            </div>
          )}
        </div>
      </div>
      <StarRulesModal
        open={showStarRules}
        stars={stars}
        onClose={() => setShowStarRules(false)}
      />
    </header>
  );
}
