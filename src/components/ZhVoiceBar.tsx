import { useEffect, useState } from 'react';
import {
  AI_VOICE_OPTIONS,
  checkAiTtsConfigured,
  getAiVoice,
  isAiTtsEnabled,
  setAiTtsEnabled,
  setAiVoice,
  speakRichJaParts,
  speakRichZh,
} from '../core/aiTts';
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

export function ZhVoiceBar({ lang = 'zh' }: { lang?: 'zh' | 'ja' }) {
  const [aiAvailable, setAiAvailable] = useState(false);
  const [aiOn, setAiOn] = useState<boolean>(() => isAiTtsEnabled());
  const [aiVoice, setAiVoiceState] = useState<string>(() => getAiVoice());

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => (lang === 'zh' ? getZhVoices() : []));
  const [selected, setSelected] = useState<string>(() => (lang === 'zh' ? getPreferredZhVoiceName() || pickZhVoice()?.name || '' : ''));
  const [rate, setRate] = useState<number>(() => getZhSpeechRate());
  const [showTip, setShowTip] = useState(false);

  useEffect(() => {
    void checkAiTtsConfigured().then(setAiAvailable);
  }, []);

  useEffect(() => {
    if (lang !== 'zh') return;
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
  }, [lang]);

  const handleToggleAi = () => {
    const next = !aiOn;
    setAiOn(next);
    setAiTtsEnabled(next);
  };

  const handleAiVoiceChange = (voiceId: string) => {
    setAiVoiceState(voiceId);
    setAiVoice(voiceId);
    if (lang === 'ja') {
      speakRichJaParts(['おはようございます！今日も楽しく日本語を勉強しましょう。']);
    } else {
      speakRichZh('春风轻轻吹过，小花在阳光下露出了甜甜的笑脸。');
    }
  };

  const handleLocalVoiceChange = (name: string) => {
    setSelected(name);
    setPreferredZhVoiceName(name);
    speakZh('春风轻轻吹过，小花在阳光下露出了甜甜的笑脸。');
  };

  const handleRateChange = (nextRate: number) => {
    setRate(nextRate);
    setZhSpeechRate(nextRate);
    speakZh('小鸟在枝头欢快地唱着歌，校园里充满了欢声笑语。');
  };

  const usingAi = aiAvailable && aiOn;

  if (lang === 'ja' && !aiAvailable) return null;
  if (!aiAvailable && !voices.length) return null;

  return (
    <div className="zh-voice-bar">
      <div className="zvb-row">
        {aiAvailable && (
          <button
            type="button"
            className={`zvb-pill${usingAi ? ' on' : ''}`}
            style={
              usingAi
                ? { background: 'linear-gradient(135deg,#ff9a6b,#ff6b9d)', color: '#fff' }
                : undefined
            }
            onClick={handleToggleAi}
          >
            {usingAi ? '✨ AI 老师真人朗读 · 已开启' : '✨ 开启 AI 老师朗读'}
          </button>
        )}

        {usingAi ? (
          <>
            <select
              aria-label="选择 AI 老师音色"
              className="zvb-select"
              value={aiVoice}
              onChange={(e) => handleAiVoiceChange(e.target.value)}
            >
              {AI_VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  🎙️ {v.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="zvb-pill"
              onClick={() =>
                lang === 'ja'
                  ? speakRichJaParts(['おはようございます。今日はいい天気ですね！'])
                  : speakRichZh('清晨，温暖的阳光洒进教室。同学们精神饱满，准备开始快乐的学习！')
              }
            >
              🔊 试听
            </button>
          </>
        ) : lang === 'ja' ? null : (
          <>
            <label className="zvb-label" htmlFor="zhVoiceSelect">
              🎙️ 本地音色
            </label>
            <select
              id="zhVoiceSelect"
              className="zvb-select"
              value={selected}
              onChange={(e) => handleLocalVoiceChange(e.target.value)}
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
          </>
        )}

        {!aiAvailable && (
          <button type="button" className="zvb-tip-btn" onClick={() => setShowTip((v) => !v)}>
            {showTip ? '收起提示' : '如何开启真人 AI 音色？'}
          </button>
        )}
      </div>

      {showTip && !aiAvailable && (
        <p className="zvb-tip">
          💡 在 Vercel 环境变量中配置 <code>GEMINI_API_KEY</code> 并重新部署，即可自动启用「✨ AI 语文老师真人朗读」；
          若继续用本地语音，在 Edge 浏览器自带「微软晓晓」，或在 iPad/Mac 设置里下载中文「增强版 / Siri」语音即可显著改善。
        </p>
      )}
    </div>
  );
}
