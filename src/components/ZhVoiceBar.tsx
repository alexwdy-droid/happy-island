import { useEffect, useState } from 'react';
import {
  getPreferredZhVoiceName,
  getZhSpeechRate,
  getZhVoices,
  loadVoices,
  onVoicesChanged,
  pickZhVoice,
  setPreferredZhVoiceName,
  setZhSpeechRate,
  speakZh,
} from '../core/speech';

const SPEED_OPTIONS = [
  { label: '慢速', rate: 0.85 },
  { label: '自然', rate: 0.96 },
  { label: '流畅', rate: 1.08 },
];

export function ZhVoiceBar() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getZhVoices());
  const [selected, setSelected] = useState<string>(() => getPreferredZhVoiceName() || pickZhVoice()?.name || '');
  const [rate, setRate] = useState<number>(() => getZhSpeechRate());
  const [showTip, setShowTip] = useState(false);

  useEffect(() => {
    const refresh = () => {
      const list = getZhVoices();
      setVoices(list);
      const pref = getPreferredZhVoiceName();
      if (pref && list.some((v) => v.name === pref)) {
        setSelected(pref);
      } else if (list[0]) {
        setSelected(list[0].name);
      }
    };
    loadVoices();
    refresh();
    return onVoicesChanged(refresh);
  }, []);

  const handleVoiceChange = (name: string) => {
    setSelected(name);
    setPreferredZhVoiceName(name);
    speakZh('春风轻轻吹过，小花在阳光下露出了甜甜的笑脸。');
  };

  const handleRateChange = (nextRate: number) => {
    setRate(nextRate);
    setZhSpeechRate(nextRate);
    speakZh('小鸟在枝头欢快地唱着歌，校园里充满了欢声笑语。');
  };

  if (!voices.length) return null;

  return (
    <div className="zh-voice-bar">
      <div className="zvb-row">
        <label className="zvb-label" htmlFor="zhVoiceSelect">
          🎙️ 朗读音色
        </label>
        <select
          id="zhVoiceSelect"
          className="zvb-select"
          value={selected}
          onChange={(e) => handleVoiceChange(e.target.value)}
        >
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name}
              {v.localService === false ? '（在线高清）' : ''}
            </option>
          ))}
        </select>

        <div className="zvb-speeds" role="group" aria-label="朗读语速">
          {SPEED_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              className={`zvb-pill${Math.abs(rate - opt.rate) < 0.03 ? ' on' : ''}`}
              onClick={() => handleRateChange(opt.rate)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="zvb-pill"
          onClick={() => speakZh('清晨，温暖的阳光洒进教室。同学们精神饱满，准备开始快乐的学习！')}
        >
          🔊 试听
        </button>

        <button type="button" className="zvb-tip-btn" onClick={() => setShowTip((v) => !v)}>
          {showTip ? '收起提示' : '如何更像真人？'}
        </button>
      </div>

      {showTip && (
        <p className="zvb-tip">
          💡 本地语音效果取决于设备已安装的中文语音包：用 <b>Edge 浏览器</b> 打开自带「微软晓晓 Online」接近真人音色；
          在 <b>iPad / iPhone / Mac</b> 可前往「系统设置 → 辅助功能 → 朗读内容 → 声音 → 中文」下载免费的 <b>增强版 / Siri</b> 语音，刷新后会自动优先使用！
        </p>
      )}
    </div>
  );
}
