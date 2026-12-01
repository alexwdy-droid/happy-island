import { useStars } from '../core/stars';

interface HeaderProps {
  showHome: boolean;
  onGoHome: () => void;
}

export function Header({ showHome, onGoHome }: HeaderProps) {
  const stars = useStars();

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
      <div className="star-badge" aria-label="获得星星">
        ⭐ <b id="starCount">{stars}</b>
      </div>
    </header>
  );
}
