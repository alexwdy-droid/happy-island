import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { confetti } from '../../core/sfx';
import { speakZh, stopAllSpeech } from '../../core/speech';
import {
  BABY_DANCE_SONGS,
  playBabyBell,
  playBabyCheer,
  playBabyClap,
  playBabyDrum,
  playPeekabooChime,
  startDanceTrack,
  type BabyDanceSong,
} from './babyAudio';
import { BABY_CARDS, type BabyCardItem } from './babyData';

interface StageBurst {
  id: number;
  x: number;
  y: number;
  emoji: string;
}

const ANIMAL_DANCERS: BabyCardItem[] = BABY_CARDS.filter((c) => c.cat === 'animals');

const CHEER_LINES = [
  '拍拍手，跳一跳！',
  '左摇摇，右摇摇，真棒！',
  '转个小圈圈，耶！',
  '小宝贝跳得太好看啦！',
];

interface BabyDanceStageProps {
  onActivity?: () => void;
}

export function BabyDanceStage({ onActivity }: BabyDanceStageProps) {
  const [songId, setSongId] = useState<string>(BABY_DANCE_SONGS[0].id);
  const [playing, setPlaying] = useState<boolean>(false);
  const [beat, setBeat] = useState<number>(0);
  const [crewOffset, setCrewOffset] = useState<number>(0);
  const [voiceCueOn, setVoiceCueOn] = useState<boolean>(true);
  const [jumpIds, setJumpIds] = useState<Record<string, number>>({});
  const [spinAllTick, setSpinAllTick] = useState<number>(0);
  const [bursts, setBursts] = useState<StageBurst[]>([]);

  const stopTrackRef = useRef<(() => void) | null>(null);
  const burstUidRef = useRef<number>(1);
  const voiceCueRef = useRef<boolean>(voiceCueOn);
  voiceCueRef.current = voiceCueOn;

  const activeSong: BabyDanceSong = useMemo(
    () => BABY_DANCE_SONGS.find((s) => s.id === songId) || BABY_DANCE_SONGS[0],
    [songId],
  );

  // 选 3 只萌宠上台（默认先上：小兔、小猫、小熊）
  const dancers = useMemo(() => {
    const preferred = ['rabbit', 'cat', 'bear', 'duck', 'dog', 'pig', 'sheep', 'elephant', 'frog', 'cow'];
    const ordered = preferred
      .map((id) => ANIMAL_DANCERS.find((a) => a.id === id))
      .filter((x): x is BabyCardItem => Boolean(x));
    const list = ordered.length >= 3 ? ordered : ANIMAL_DANCERS;
    const out: BabyCardItem[] = [];
    for (let i = 0; i < 3; i++) {
      out.push(list[(crewOffset + i) % list.length]);
    }
    return out;
  }, [crewOffset]);

  const spawnBurst = useCallback((emoji: string, x?: number, y?: number) => {
    const id = burstUidRef.current++;
    const bx = x ?? 18 + Math.random() * 64;
    const by = y ?? 18 + Math.random() * 44;
    setBursts((prev) => [...prev.slice(-10), { id, x: bx, y: by, emoji }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 900);
  }, []);

  const stopDance = useCallback(() => {
    if (stopTrackRef.current) {
      stopTrackRef.current();
      stopTrackRef.current = null;
    }
    stopAllSpeech();
    setPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      if (stopTrackRef.current) {
        stopTrackRef.current();
        stopTrackRef.current = null;
      }
      stopAllSpeech();
    };
  }, []);

  const startSong = useCallback(
    (song: BabyDanceSong) => {
      onActivity?.();
      if (stopTrackRef.current) {
        stopTrackRef.current();
        stopTrackRef.current = null;
      }
      stopAllSpeech();
      setSongId(song.id);
      setPlaying(true);

      if (voiceCueRef.current) {
        speakZh(song.cheerZh, 0.92);
      }

      stopTrackRef.current = startDanceTrack(song, {
        onBeat: (b) => {
          setBeat(b);
        },
        onPhraseLoop: (loopCnt) => {
          if (voiceCueRef.current && loopCnt % 2 === 1) {
            const line = CHEER_LINES[loopCnt % CHEER_LINES.length];
            speakZh(line, 0.94);
          }
          spawnBurst('🎵');
        },
      });
    },
    [onActivity, spawnBurst],
  );

  const handleTogglePlay = () => {
    if (playing) {
      stopDance();
    } else {
      startSong(activeSong);
    }
  };

  const handleSelectSong = (song: BabyDanceSong) => {
    if (playing && song.id === songId) {
      stopDance();
      return;
    }
    startSong(song);
  };

  const handleTapDancer = (animal: BabyCardItem) => {
    onActivity?.();
    playPeekabooChime();
    setJumpIds((prev) => ({ ...prev, [animal.id]: Date.now() }));
    spawnBurst(animal.emoji);
    spawnBurst('💖');
    if (voiceCueOn) {
      speakZh(`${animal.zh}，${animal.soundZh}！`, 0.94);
    }
    window.setTimeout(() => {
      setJumpIds((prev) => {
        const next = { ...prev };
        delete next[animal.id];
        return next;
      });
    }, 620);
  };

  const triggerAllJump = () => {
    const now = Date.now();
    const map: Record<string, number> = {};
    dancers.forEach((d) => {
      map[d.id] = now;
    });
    setJumpIds(map);
    window.setTimeout(() => setJumpIds({}), 520);
  };

  const handleToyDrum = () => {
    onActivity?.();
    playBabyDrum(0.34);
    triggerAllJump();
    spawnBurst('🥁');
    spawnBurst('✨');
  };

  const handleToyClap = () => {
    onActivity?.();
    playBabyClap(0.26);
    spawnBurst('👏');
    spawnBurst('💖');
  };

  const handleToyBell = () => {
    onActivity?.();
    playBabyBell(0.22);
    spawnBurst('🔔');
    spawnBurst('⭐');
  };

  const handleToyParty = () => {
    onActivity?.();
    playBabyCheer();
    confetti(34);
    setSpinAllTick((t) => t + 1);
    spawnBurst('🎉');
    spawnBurst('🌸');
    if (voiceCueOn) {
      speakZh('耶！跳得真棒！', 0.95);
    }
  };

  const beatPhase = playing ? (beat % 2 === 0 ? 'beat-a' : 'beat-b') : 'idle';

  return (
    <div className="bd-wrap">
      {/* 梦幻跳舞大舞台 */}
      <div
        className={`bd-stage ${beatPhase}`}
        style={{ '--stage-accent': activeSong.color } as React.CSSProperties}
      >
        <div className="bd-lights" aria-hidden="true">
          <span className="bd-beam b1" />
          <span className="bd-beam b2" />
          <span className="bd-beam b3" />
        </div>

        <div className="bd-stage-top">
          <button
            type="button"
            className={`bd-play-big${playing ? ' on' : ''}`}
            onClick={handleTogglePlay}
          >
            {playing ? `⏸ 停一停 · ${activeSong.emoji} ${activeSong.title}` : `▶️ 放音乐跳舞！${activeSong.emoji}`}
          </button>
        </div>

        {/* 3 只踩点跳舞的超萌动物 */}
        <div className={`bd-dancers${spinAllTick > 0 ? ' spun' : ''}`} key={`crew-${crewOffset}`}>
          {dancers.map((animal, i) => {
            const isCenter = i === 1;
            const isJumping = Boolean(jumpIds[animal.id]);
            return (
              <button
                key={`${animal.id}-${spinAllTick}`}
                type="button"
                className={`bd-dancer${isCenter ? ' center' : ''}${isJumping ? ' jump' : ''}${spinAllTick > 0 ? ' cheer-spin' : ''}`}
                onClick={() => handleTapDancer(animal)}
                aria-label={`点${animal.zh}一起跳舞`}
              >
                <span className="bd-dancer-art">
                  {animal.img ? (
                    <img src={animal.img} alt={animal.zh} loading="eager" />
                  ) : (
                    <span className="bd-dancer-emo">{animal.emoji}</span>
                  )}
                </span>
                <span className="bd-dancer-name">{animal.zh}</span>
              </button>
            );
          })}
        </div>

        {/* 漂浮音符 & 互动特效 */}
        {playing && (
          <div className="bd-float-notes" aria-hidden="true">
            <span>🎵</span>
            <span>🎶</span>
            <span>⭐</span>
            <span>💖</span>
          </div>
        )}

        {bursts.map((b) => (
          <span
            key={b.id}
            className="bd-burst"
            style={{ left: `${b.x}%`, top: `${b.y}%` }}
            aria-hidden="true"
          >
            {b.emoji}
          </span>
        ))}

        <div className="bd-stage-bar">
          <button
            type="button"
            className="bd-mini-pill"
            onClick={() => {
              onActivity?.();
              playPeekabooChime();
              setCrewOffset((n) => (n + 3) % Math.max(3, ANIMAL_DANCERS.length));
            }}
          >
            🐾 换小舞伴
          </button>
          <button
            type="button"
            className={`bd-mini-pill${voiceCueOn ? ' on' : ''}`}
            onClick={() => setVoiceCueOn((v) => !v)}
          >
            {voiceCueOn ? '🎤 跳舞口令：开' : '🔇 纯音乐模式'}
          </button>
        </div>
      </div>

      {/* 4 个超大零延迟打节拍互动按钮（小手随便拍都响！） */}
      <div className="bd-toys" role="group" aria-label="打节拍互动玩具">
        <button type="button" className="bd-toy drum" onClick={handleToyDrum}>
          <span className="bd-toy-ico">🥁</span>
          <span className="bd-toy-lbl">咚咚鼓</span>
        </button>
        <button type="button" className="bd-toy clap" onClick={handleToyClap}>
          <span className="bd-toy-ico">👏</span>
          <span className="bd-toy-lbl">拍拍手</span>
        </button>
        <button type="button" className="bd-toy bell" onClick={handleToyBell}>
          <span className="bd-toy-ico">🔔</span>
          <span className="bd-toy-lbl">摇铃铛</span>
        </button>
        <button type="button" className="bd-toy party" onClick={handleToyParty}>
          <span className="bd-toy-ico">🎉</span>
          <span className="bd-toy-lbl">放礼花</span>
        </button>
      </div>

      {/* 8 首欢快儿歌舞曲大按钮 */}
      <div className="bd-songs-card">
        <div className="bd-songs-head">🎶 点一首歌，跟着节拍跳起来！</div>
        <div className="bd-song-grid">
          {BABY_DANCE_SONGS.map((s) => {
            const isOn = playing && songId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                className={`bd-song-tile${isOn ? ' on' : ''}`}
                style={{ '--sc': s.color } as React.CSSProperties}
                onClick={() => handleSelectSong(s)}
              >
                <span className="bd-st-ico">{s.emoji}</span>
                <span className="bd-st-body">
                  <b>{s.title}</b>
                  <small>{isOn ? '💃 跳舞中...' : s.actionTag}</small>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
