import { useEffect, useState } from 'react';
import { getInt, setInt, STORAGE_KEYS } from './storage';
import { syncSnapshot } from './telemetry';

type StarListener = (stars: number) => void;

let currentStars = getInt(STORAGE_KEYS.STARS, 0);
const listeners = new Set<StarListener>();

export function getStars(): number {
  return currentStars;
}

export function addStars(n: number): number {
  currentStars += n;
  setInt(STORAGE_KEYS.STARS, currentStars);
  listeners.forEach((fn) => fn(currentStars));
  syncSnapshot();
  return currentStars;
}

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
