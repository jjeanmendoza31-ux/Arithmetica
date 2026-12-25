import type { PlayerState } from './types';

// Bumped to v2 to clear previous local saves and send players back to onboarding
const STORAGE_KEY = 'arithmetica_phase1_save_v2';
const LEGACY_KEYS = ['arithmetica_phase1_save_v1'];

function purgeLegacySaves(): void {
  try {
    for (const key of LEGACY_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors in restricted sandboxes
  }
}

export function savePlayer(player: PlayerState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(player));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export function loadPlayer(): PlayerState | null {
  purgeLegacySaves();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerState>;
    if (!parsed || !parsed.classId || !parsed.attributes || typeof parsed.level !== 'number') {
      return null;
    }
    const gender = parsed.gender === 'male' || parsed.gender === 'female' ? parsed.gender : 'female';
    return { ...(parsed as PlayerState), gender };
  } catch {
    return null;
  }
}

export function clearPlayerSave(): void {
  purgeLegacySaves();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
