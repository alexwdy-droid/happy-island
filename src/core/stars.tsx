import { useEffect, useState } from 'react';
import { canRecordSonProgress } from './profile';
import { getInt, setInt, STORAGE_KEYS } from './storage';
import { recordStarsDelta, registerStarApplier } from './telemetry';

type StarListener = (stars: number) => void;

let currentStars = getInt(STORAGE_KEYS.STARS, 0);
const listeners = new Set<StarListener>();

function emitStars(next: number): number {
  const safe = Math.max(0, Math.floor(next));
  currentStars = safe;
  setInt(STORAGE_KEYS.STARS, currentStars);
  listeners.forEach((fn) => fn(currentStars));
  return currentStars;
}

export function getStars(): number {
  return currentStars;
}

/** 仅同步设置本地星星展示（用于云端对账与家长扣减/清零，不产生新增 delta） */
export function setStars(n: number): number {
  return emitStars(n);
}

export function addStars(n: number): number {
  // 爸爸/家长预览模式下测试儿子卡片不增加儿子星星，杜绝测试污染
  if (!canRecordSonProgress()) return currentStars;
  const delta = Math.max(0, Math.floor(n));
  if (delta <= 0) return currentStars;
  emitStars(currentStars + delta);
  recordStarsDelta(delta);
  return currentStars;
}

registerStarApplier((nextStars) => {
  setStars(nextStars);
});

export function subscribeStars(listener: StarListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useStars(): number {
  const [stars, setStars] = useState<number>(() => getStars());
  useEffect(() => {
    setStars(getStars());
    return subscribeStars(setStars);
  }, []);
  return stars;
}
