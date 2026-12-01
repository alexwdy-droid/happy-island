import { clearPwaCaches } from '../core/authGuard';
import { useStars } from '../core/stars';

interface HeaderProps {
  showHome: boolean;
  onGoHome: () => void;
}

export function Header({ showHome, onGoHome }: HeaderProps) {
  const stars = useStars();

  const handleLock = () => {
    if (window.confirm('确定要锁定并退出登录吗？下次进入需要重新输入家庭口令。')) {
      void clearPwaCaches().finally(() => {
        window.location.href = '/__auth/logout';
      });
    }
  };

  return (
    <header className="hero">
      <button
        type="button"
        className="home-btn"
        id="homeBtn"
        aria-label="返回首页"
        hidden={!showHome}
        onClick={onGoHome}
      >
        🏠
      </button>
      <div className="hero-text">
        <h1>快乐学习岛-等等加油</h1>
        <p>汉字·拼音·作文·英文·数学·日语 · 边玩边学</p>
      </div>
      <div className="hero-actions">
        <div className="star-badge" aria-label="获得星星">
          ⭐ <b id="starCount">{stars}</b>
        </div>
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
    </header>
  );
}
