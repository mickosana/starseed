import { CRITTER_ROSTER } from './curriculum';
import { CritterInfo, DailyMission, DailyMissionKind, DailyMissionState } from './types';

const DAILY_MISSIONS_KEY = 'starseed_valley_daily_missions_v1';
export const STICKER_SHOP_COST = 75;

export interface StreakRewardDay {
  day: number;
  coins: number;
  sticker: boolean;
  label: string;
}

export const DAILY_STREAK_REWARDS: StreakRewardDay[] = [
  { day: 1, coins: 20, sticker: false, label: '+20 Coins' },
  { day: 2, coins: 30, sticker: false, label: '+30 Coins' },
  { day: 3, coins: 25, sticker: true, label: 'Sticker + 25' },
  { day: 4, coins: 40, sticker: false, label: '+40 Coins' },
  { day: 5, coins: 50, sticker: false, label: '+50 Coins' },
  { day: 6, coins: 60, sticker: false, label: '+60 Coins' },
  { day: 7, coins: 100, sticker: true, label: 'Sticker + 100' },
];

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(date: Date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

function hashDateSeed(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const SLOT_1_GATHER: Array<Omit<DailyMission, 'id' | 'progress' | 'claimed'>> = [
  {
    kind: 'collect_treats',
    title: 'Berry Gatherer',
    description: 'Collect 8 starberries or golden acorns in the 3D forest.',
    target: 8,
    rewardCoins: 30,
    rewardSticker: false,
  },
  {
    kind: 'collect_treats',
    title: 'Starlight Harvest',
    description: 'Grab 12 starberries or acorns along the trail.',
    target: 12,
    rewardCoins: 40,
    rewardSticker: false,
  },
];

const SLOT_2_ACTION: Array<Omit<DailyMission, 'id' | 'progress' | 'claimed'>> = [
  {
    kind: 'hop_obstacles',
    title: 'Forest Hopper',
    description: 'Hop cleanly over 4 fallen logs or boulders.',
    target: 4,
    rewardCoins: 35,
    rewardSticker: false,
  },
  {
    kind: 'mushroom_bounce',
    title: 'Mushroom Spring',
    description: 'Bounce off 2 glowing mushrooms along the forest path.',
    target: 2,
    rewardCoins: 35,
    rewardSticker: false,
  },
  {
    kind: 'finish_island',
    title: 'Critter Rescuer',
    description: 'Complete 1 full Forest Island adventure to rescue a friend.',
    target: 1,
    rewardCoins: 45,
    rewardSticker: false,
  },
];

const SLOT_3_LEARNING: Array<Omit<DailyMission, 'id' | 'progress' | 'claimed'>> = [
  {
    kind: 'solve_puzzles',
    title: 'Star Gate Explorer',
    description: 'Unlock 2 Star Gate learning puzzles today.',
    target: 2,
    rewardCoins: 30,
    rewardSticker: true,
  },
  {
    kind: 'first_try_puzzle',
    title: 'Sharp Thinker',
    description: 'Solve 1 Star Gate puzzle correctly on your very first try.',
    target: 1,
    rewardCoins: 35,
    rewardSticker: true,
  },
];

export function generateDailyMissions(dateKey: string): DailyMission[] {
  const seed = hashDateSeed(dateKey);
  const m1 = SLOT_1_GATHER[seed % SLOT_1_GATHER.length];
  const m2 = SLOT_2_ACTION[(seed >> 3) % SLOT_2_ACTION.length];
  const m3 = SLOT_3_LEARNING[(seed >> 6) % SLOT_3_LEARNING.length];

  return [m1, m2, m3].map((m, idx) => ({
    ...m,
    id: `${dateKey}-m${idx + 1}`,
    progress: 0,
    claimed: false,
  }));
}

export function loadOrCreateDailyMissions(now: Date = new Date()): DailyMissionState {
  const today = getLocalDateKey(now);
  const yesterday = getYesterdayDateKey(now);

  try {
    const raw = localStorage.getItem(DAILY_MISSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyMissionState>;
      if (parsed.dateKey === today && Array.isArray(parsed.missions) && parsed.missions.length === 3) {
        return {
          dateKey: today,
          streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
          lastCheckInDate: typeof parsed.lastCheckInDate === 'string' ? parsed.lastCheckInDate : null,
          checkInClaimedToday: Boolean(parsed.checkInClaimedToday),
          missions: parsed.missions,
          bonusChestClaimed: Boolean(parsed.bonusChestClaimed),
        };
      }

      // New calendar day: preserve streak if checked in yesterday, otherwise reset streak
      const lastCheck = typeof parsed.lastCheckInDate === 'string' ? parsed.lastCheckInDate : null;
      const keptStreak =
        lastCheck === yesterday && typeof parsed.streakDays === 'number' ? parsed.streakDays : 0;

      const fresh: DailyMissionState = {
        dateKey: today,
        streakDays: keptStreak,
        lastCheckInDate: lastCheck,
        checkInClaimedToday: false,
        missions: generateDailyMissions(today),
        bonusChestClaimed: false,
      };
      saveDailyMissions(fresh);
      return fresh;
    }
  } catch {
    // Ignore storage read failure
  }

  const initial: DailyMissionState = {
    dateKey: today,
    streakDays: 0,
    lastCheckInDate: null,
    checkInClaimedToday: false,
    missions: generateDailyMissions(today),
    bonusChestClaimed: false,
  };
  saveDailyMissions(initial);
  return initial;
}

export function saveDailyMissions(state: DailyMissionState): void {
  try {
    localStorage.setItem(DAILY_MISSIONS_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write failure
  }
}

export function incrementMissionProgress(
  state: DailyMissionState,
  kind: DailyMissionKind,
  amount = 1
): DailyMissionState {
  let changed = false;
  const missions = state.missions.map((m) => {
    if (m.kind !== kind || m.progress >= m.target) return m;
    changed = true;
    return {
      ...m,
      progress: Math.min(m.target, m.progress + amount),
    };
  });
  if (!changed) return state;
  const next = { ...state, missions };
  saveDailyMissions(next);
  return next;
}

export function getCheckInRewardForStreak(nextStreakDay: number): StreakRewardDay {
  const idx = ((Math.max(1, nextStreakDay) - 1) % DAILY_STREAK_REWARDS.length);
  return DAILY_STREAK_REWARDS[idx];
}

export function getClaimableCount(state: DailyMissionState): number {
  let count = state.checkInClaimedToday ? 0 : 1;
  for (const m of state.missions) {
    if (m.progress >= m.target && !m.claimed) count += 1;
  }
  const allComplete = state.missions.every((m) => m.progress >= m.target);
  if (allComplete && !state.bonusChestClaimed) count += 1;
  return count;
}

export function pickNextLockedCritter(unlockedIds: string[]): CritterInfo | null {
  return CRITTER_ROSTER.find((c) => !unlockedIds.includes(c.id)) ?? null;
}
