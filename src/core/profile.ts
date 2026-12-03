import { useEffect, useState } from 'react';

export type FamilyRole = 'son' | 'dad' | 'mom' | 'baby';

const ROLE_STORAGE_KEY = 'hi-family-role-v1';
const MOM_SON_MODE_KEY = 'hi-mom-son-mode';
const VALID_ROLES = new Set<string>(['son', 'dad', 'mom', 'baby']);

function readInitialRole(): FamilyRole {
  try {
    // 本地开发可用 ?role=dad|mom|son 预览不同家庭账号视图
    if (
      typeof window !== 'undefined' &&
      (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
    ) {
      const q = new URLSearchParams(window.location.search).get('role')?.toLowerCase();
      if (q && VALID_ROLES.has(q)) return q as FamilyRole;
    }
    const saved = window.localStorage.getItem(ROLE_STORAGE_KEY);
    if (saved && VALID_ROLES.has(saved)) return saved as FamilyRole;
  } catch {
    // ignore storage errors
  }
  return 'son';
}

function readInitialMomSonMode(): boolean {
  try {
    return window.sessionStorage.getItem(MOM_SON_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

let currentRole: FamilyRole = readInitialRole();
let momSonMode: boolean = readInitialMomSonMode();
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore
    }
  });
}

export function getFamilyRole(): FamilyRole {
  return currentRole;
}

export function setFamilyRole(next: FamilyRole): void {
  if (!VALID_ROLES.has(next)) return;
  const changed = currentRole !== next;
  currentRole = next;
  try {
    window.localStorage.setItem(ROLE_STORAGE_KEY, next);
  } catch {
    // ignore
  }
  if (next !== 'mom' && momSonMode) {
    momSonMode = false;
    try {
      window.sessionStorage.removeItem(MOM_SON_MODE_KEY);
    } catch {
      // ignore
    }
  }
  if (changed) notify();
}

export function clearStoredFamilyRole(): void {
  currentRole = 'son';
  momSonMode = false;
  try {
    window.localStorage.removeItem(ROLE_STORAGE_KEY);
    window.sessionStorage.removeItem(MOM_SON_MODE_KEY);
  } catch {
    // ignore
  }
  notify();
}

export function isMomSonMode(): boolean {
  return currentRole === 'mom' && momSonMode;
}

export function setMomSonMode(enabled: boolean): void {
  if (currentRole !== 'mom') return;
  momSonMode = Boolean(enabled);
  try {
    if (momSonMode) {
      window.sessionStorage.setItem(MOM_SON_MODE_KEY, '1');
    } else {
      window.sessionStorage.removeItem(MOM_SON_MODE_KEY);
    }
  } catch {
    // ignore
  }
  notify();
}

/** 当前设备是否允许写入「儿子（等等）」的学习记录、星星、错题与考试云同步 */
export function canRecordSonProgress(): boolean {
  if (currentRole === 'son') return true;
  if (currentRole === 'mom' && momSonMode) return true;
  return false;
}

export function isPreviewMode(): boolean {
  return !canRecordSonProgress();
}

export function getActingAsHeader(): Record<string, string> {
  if (currentRole === 'mom' && momSonMode) {
    return { 'x-acting-as': 'son' };
  }
  return {};
}

export function subscribeFamilyProfile(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export interface FamilyProfileSnapshot {
  role: FamilyRole;
  momSonMode: boolean;
  canRecordSon: boolean;
  isPreview: boolean;
  isDad: boolean;
  isMom: boolean;
  isSon: boolean;
  isParent: boolean;
}

function getSnapshot(): FamilyProfileSnapshot {
  const canRecordSon = canRecordSonProgress();
  return {
    role: currentRole,
    momSonMode: isMomSonMode(),
    canRecordSon,
    isPreview: !canRecordSon,
    isDad: currentRole === 'dad',
    isMom: currentRole === 'mom',
    isSon: currentRole === 'son',
    isParent: currentRole === 'dad' || currentRole === 'mom',
  };
}

export function useFamilyProfile(): FamilyProfileSnapshot & {
  setMomSonMode: (enabled: boolean) => void;
} {
  const [snap, setSnap] = useState<FamilyProfileSnapshot>(() => getSnapshot());
  useEffect(() => {
    setSnap(getSnapshot());
    return subscribeFamilyProfile(() => setSnap(getSnapshot()));
  }, []);
  return { ...snap, setMomSonMode };
}
