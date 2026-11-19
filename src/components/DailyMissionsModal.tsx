import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Coins,
  Flame,
  Gift,
  Sparkles,
  Sticker,
  Trophy,
  X,
} from 'lucide-react';
import { CRITTER_ROSTER } from '../game/curriculum';
import { soundEngine } from '../game/audio';
import {
  DAILY_STREAK_REWARDS,
  getCheckInRewardForStreak,
  STICKER_SHOP_COST,
} from '../game/missions';
import { CritterInfo, DailyMissionState, ProgressStats } from '../game/types';
import { GamepadDirection, useGamepadNavigation } from '../game/useGamepad';
import { speakText } from '../game/voice';
import { CritterPortrait } from './GameArtwork';

export interface RewardCelebration {
  title: string;
  coinsEarned: number;
  unlockedCritter?: CritterInfo | null;
}

interface DailyMissionsModalProps {
  missionState: DailyMissionState;
  stats: ProgressStats;
  voiceEnabled: boolean;
  onClaimCheckIn: () => RewardCelebration | null;
  onClaimMission: (missionId: string) => RewardCelebration | null;
  onClaimBonusChest: () => RewardCelebration | null;
  onRedeemSticker: () => RewardCelebration | null;
  onClose: () => void;
}

// TV Remote Focus Slots:
// 0 = Daily Check-In button
// 1..3 = Mission 1..3 Claim buttons
// 4 = All-Clear Bonus Chest button
// 5 = Trade Coins for Sticker button
// 6 = Close button
type FocusSlot = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const DailyMissionsModal: React.FC<DailyMissionsModalProps> = ({
  missionState,
  stats,
  voiceEnabled,
  onClaimCheckIn,
  onClaimMission,
  onClaimBonusChest,
  onRedeemSticker,
  onClose,
}) => {
  const [celebration, setCelebration] = useState<RewardCelebration | null>(null);

  const allMissionsCompleted = missionState.missions.every((m) => m.progress >= m.target);
  const allStickersOwned = stats.unlockedCritters.length >= CRITTER_ROSTER.length;
  const canRedeemSticker = !allStickersOwned && stats.starCoins >= STICKER_SHOP_COST;
  const nextCheckInDay = (missionState.streakDays % DAILY_STREAK_REWARDS.length) + 1;
  const todayCheckInReward = getCheckInRewardForStreak(nextCheckInDay);

  const pickInitialFocus = (): FocusSlot => {
    if (!missionState.checkInClaimedToday) return 0;
    const readyMissionIdx = missionState.missions.findIndex(
      (m) => m.progress >= m.target && !m.claimed
    );
    if (readyMissionIdx >= 0) return (readyMissionIdx + 1) as FocusSlot;
    if (allMissionsCompleted && !missionState.bonusChestClaimed) return 4;
    if (canRedeemSticker) return 5;
    return 6;
  };

  const [focusSlot, setFocusSlot] = useState<FocusSlot>(pickInitialFocus);

  const triggerCelebration = useCallback(
    (result: RewardCelebration | null) => {
      if (!result) return;
      if (result.unlockedCritter) {
        soundEngine.playLevelWin();
      } else {
        soundEngine.playCorrect();
      }
      setCelebration(result);
      if (voiceEnabled) {
        const stickerPart = result.unlockedCritter
          ? ` and unlocked ${result.unlockedCritter.name} the ${result.unlockedCritter.species} sticker!`
          : '!';
        const coinPart =
          result.coinsEarned > 0 ? `You earned ${result.coinsEarned} Star Coins` : 'Awesome reward';
        speakText(`${result.title}! ${coinPart}${stickerPart}`);
      }
    },
    [voiceEnabled]
  );

  const activateFocus = useCallback(
    (slot: FocusSlot) => {
      soundEngine.unlock();
      if (slot === 0) {
        if (!missionState.checkInClaimedToday) {
          triggerCelebration(onClaimCheckIn());
        } else {
          soundEngine.playUiMove();
        }
      } else if (slot >= 1 && slot <= 3) {
        const mission = missionState.missions[slot - 1];
        if (mission && mission.progress >= mission.target && !mission.claimed) {
          triggerCelebration(onClaimMission(mission.id));
        } else {
          soundEngine.playUiMove();
        }
      } else if (slot === 4) {
        if (allMissionsCompleted && !missionState.bonusChestClaimed) {
          triggerCelebration(onClaimBonusChest());
        } else {
          soundEngine.playUiMove();
        }
      } else if (slot === 5) {
        if (canRedeemSticker) {
          triggerCelebration(onRedeemSticker());
        } else {
          soundEngine.playUiMove();
        }
      } else {
        soundEngine.playUiSelect();
        onClose();
      }
    },
    [
      missionState,
      allMissionsCompleted,
      canRedeemSticker,
      onClaimCheckIn,
      onClaimMission,
      onClaimBonusChest,
      onRedeemSticker,
      onClose,
      triggerCelebration,
    ]
  );

  const moveFocus = useCallback((dir: GamepadDirection) => {
    soundEngine.playUiMove();
    setFocusSlot((prev) => {
      if (dir === 'up') {
        if (prev === 6) return 0;
        if (prev >= 1 && prev <= 3) return 0;
        if (prev === 4 || prev === 5) return 1;
        return 6;
      }
      if (dir === 'down') {
        if (prev === 6) return 0;
        if (prev === 0) return 1;
        if (prev >= 1 && prev <= 3) return 4;
        return prev;
      }
      if (dir === 'left') {
        if (prev === 2) return 1;
        if (prev === 3) return 2;
        if (prev === 5) return 4;
        if (prev === 0) return 6;
        return prev;
      }
      if (prev === 1) return 2;
      if (prev === 2) return 3;
      if (prev === 4) return 5;
      if (prev === 0) return 6;
      return prev;
    });
  }, []);

  useGamepadNavigation({
    enabled: true,
    onDirection: moveFocus,
    onConfirm: () => activateFocus(focusSlot),
    onCancel: () => {
      soundEngine.playUiMove();
      onClose();
    },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      if (
        [
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'Enter',
          ' ',
          'Select',
          'Accept',
          'DPadCenter',
          'Escape',
          'Backspace',
          'GoBack',
          'BrowserBack',
        ].includes(key)
      ) {
        e.preventDefault();
        e.stopPropagation();
      }

      if (key === 'Escape' || key === 'Backspace' || key === 'GoBack' || key === 'BrowserBack') {
        soundEngine.playUiMove();
        onClose();
        return;
      }

      if (key === 'ArrowUp' || key === 'w' || key === 'W') {
        moveFocus('up');
      } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
        moveFocus('down');
      } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        moveFocus('left');
      } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        moveFocus('right');
      } else if (
        key === 'Enter' ||
        key === ' ' ||
        key === 'Select' ||
        key === 'Accept' ||
        key === 'DPadCenter'
      ) {
        activateFocus(focusSlot);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [focusSlot, moveFocus, activateFocus, onClose]);

  const activeStreakHighlight = missionState.checkInClaimedToday
    ? ((Math.max(1, missionState.streakDays) - 1) % DAILY_STREAK_REWARDS.length) + 1
    : nextCheckInDay;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-missions-heading"
        className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#FFFDF7] text-slate-900 rounded-3xl border-4 border-amber-400 p-5 sm:p-7 shadow-2xl overflow-y-auto"
      >
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 border-2 border-amber-400 flex items-center justify-center shrink-0">
              <CalendarCheck className="w-7 h-7 text-amber-700" />
            </div>
            <div>
              <h2
                id="daily-missions-heading"
                className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900 leading-tight"
              >
                Daily Forest Missions
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-semibold">
                Come back every day for Star Coins & new Critter Stickers!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="min-h-[44px] px-3.5 rounded-xl bg-orange-50 border border-orange-200 flex items-center gap-1.5 text-orange-900 font-bold text-sm">
              <Flame className="w-4 h-4 text-orange-500 fill-orange-400" />
              <span className="font-mono-num">{missionState.streakDays}d Streak</span>
            </div>

            <div className="min-h-[44px] px-3.5 rounded-xl bg-amber-100 border border-amber-300 flex items-center gap-1.5 text-amber-950 font-bold text-sm">
              <Coins className="w-4 h-4 text-amber-600" />
              <span className="font-mono-num">{stats.starCoins} Coins</span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiSelect();
                onClose();
              }}
              aria-label="Close Daily Missions"
              className={`tv-focusable min-h-[46px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center gap-1.5 cursor-pointer ${
                focusSlot === 6 ? 'tv-focused' : ''
              }`}
            >
              <X className="w-5 h-5" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Reward Celebration Banner */}
        {celebration && (
          <div className="mb-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 p-4 flex items-center gap-4">
            {celebration.unlockedCritter ? (
              <CritterPortrait critter={celebration.unlockedCritter} size={64} />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-amber-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-8 h-8 text-slate-950" />
              </div>
            )}
            <div className="flex-1">
              <div className="font-display font-extrabold text-lg text-emerald-950">
                {celebration.title}
              </div>
              <div className="text-sm sm:text-base text-emerald-800 font-semibold">
                {celebration.coinsEarned > 0 && `+${celebration.coinsEarned} Star Coins`}
                {celebration.coinsEarned > 0 && celebration.unlockedCritter ? ' · ' : ''}
                {celebration.unlockedCritter &&
                  `Unlocked ${celebration.unlockedCritter.name} the ${celebration.unlockedCritter.species} Sticker!`}
              </div>
            </div>
          </div>
        )}

        {/* 7-Day Daily Check-In Streak Strip */}
        <div className="mb-5 rounded-2xl bg-amber-50/90 border-2 border-amber-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="font-display font-extrabold text-lg text-slate-900">
                Daily Return Check-In
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 font-medium">
                {missionState.checkInClaimedToday
                  ? 'Today’s check-in bonus is claimed! Come back tomorrow to grow your streak.'
                  : `Today’s Day ${nextCheckInDay} reward: ${todayCheckInReward.label}`}
              </p>
            </div>

            <button
              type="button"
              disabled={missionState.checkInClaimedToday}
              onClick={() => {
                setFocusSlot(0);
                activateFocus(0);
              }}
              className={`tv-focusable min-h-[48px] px-5 py-2 rounded-xl font-display font-extrabold text-sm sm:text-base flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                missionState.checkInClaimedToday
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default'
                  : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md'
              } ${focusSlot === 0 ? 'tv-focused' : ''}`}
            >
              {missionState.checkInClaimedToday ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                  <span>Checked In Today</span>
                </>
              ) : (
                <>
                  <Gift className="w-5 h-5" />
                  <span>Claim Daily Check-In</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {DAILY_STREAK_REWARDS.map((item) => {
              const completed =
                missionState.checkInClaimedToday && item.day <= activeStreakHighlight;
              const isToday = !missionState.checkInClaimedToday && item.day === nextCheckInDay;

              return (
                <div
                  key={item.day}
                  className={`rounded-xl p-2 text-center border flex flex-col items-center justify-center gap-0.5 ${
                    completed
                      ? 'bg-emerald-500 border-emerald-600 text-white'
                      : isToday
                        ? 'bg-amber-200 border-amber-500 text-slate-950 font-bold'
                        : 'bg-white border-amber-200 text-slate-600'
                  }`}
                >
                  <span className="text-[11px] font-bold">Day {item.day}</span>
                  {item.sticker ? (
                    <Sticker className="w-4 h-4 my-0.5" />
                  ) : (
                    <Coins className="w-4 h-4 my-0.5" />
                  )}
                  <span className="text-[11px] font-bold leading-tight">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3 Daily Missions */}
        <h3 className="font-display font-extrabold text-lg text-slate-900 mb-2.5">
          Today’s 3 Forest Quests
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
          {missionState.missions.map((mission, idx) => {
            const pct = Math.min(100, Math.round((mission.progress / mission.target) * 100));
            const ready = mission.progress >= mission.target && !mission.claimed;
            const slot = (idx + 1) as FocusSlot;

            return (
              <div
                key={mission.id}
                className={`rounded-2xl border-2 p-4 flex flex-col justify-between gap-3 ${
                  mission.claimed
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : ready
                      ? 'bg-amber-50 border-amber-400 shadow-sm'
                      : 'bg-white border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-display font-extrabold text-base text-slate-900">
                      {mission.title}
                    </span>
                    <span className="text-xs font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-lg whitespace-nowrap">
                      {mission.rewardSticker
                        ? `Sticker + ${mission.rewardCoins}`
                        : `+${mission.rewardCoins} Coins`}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 font-medium leading-snug mb-3">
                    {mission.description}
                  </p>

                  {/* Progress Bar */}
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1">
                    <span>Progress</span>
                    <span className="font-mono-num">
                      {mission.progress}/{mission.target}
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        mission.progress >= mission.target ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => {
                    setFocusSlot(slot);
                    activateFocus(slot);
                  }}
                  className={`tv-focusable min-h-[46px] w-full px-3 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                    mission.claimed
                      ? 'bg-emerald-100 text-emerald-800 cursor-default'
                      : ready
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-sm'
                        : 'bg-slate-100 text-slate-500 cursor-default'
                  } ${focusSlot === slot ? 'tv-focused' : ''}`}
                >
                  {mission.claimed ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Claimed</span>
                    </>
                  ) : ready ? (
                    <>
                      <Gift className="w-4 h-4" />
                      <span>Claim Reward!</span>
                    </>
                  ) : (
                    <span>In Progress</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Bottom Row: All-Clear Bonus Chest & Star Coin Sticker Shop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">
          <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-4 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 font-display font-extrabold text-base text-emerald-950">
                <Trophy className="w-5 h-5 text-amber-600" />
                <span>All-3 Bonus Chest</span>
              </div>
              <p className="text-xs sm:text-sm text-emerald-800 font-medium">
                Finish all 3 quests for +50 Coins & a Critter Sticker!
              </p>
            </div>

            <button
              type="button"
              disabled={!allMissionsCompleted || missionState.bonusChestClaimed}
              onClick={() => {
                setFocusSlot(4);
                activateFocus(4);
              }}
              className={`tv-focusable min-h-[48px] px-4 rounded-xl font-display font-bold text-sm whitespace-nowrap shrink-0 cursor-pointer ${
                missionState.bonusChestClaimed
                  ? 'bg-emerald-200 text-emerald-900 cursor-default'
                  : allMissionsCompleted
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md'
                    : 'bg-white text-slate-500 border border-slate-200 cursor-default'
              } ${focusSlot === 4 ? 'tv-focused' : ''}`}
            >
              {missionState.bonusChestClaimed
                ? 'Opened!'
                : allMissionsCompleted
                  ? 'Open Chest!'
                  : `${missionState.missions.filter((m) => m.progress >= m.target).length}/3 Done`}
            </button>
          </div>

          <div className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-4 flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 font-display font-extrabold text-base text-sky-950">
                <Sticker className="w-5 h-5 text-sky-600" />
                <span>Sticker Reward Shop</span>
              </div>
              <p className="text-xs sm:text-sm text-sky-800 font-medium">
                {allStickersOwned
                  ? `All ${CRITTER_ROSTER.length} Critter Stickers unlocked!`
                  : `Trade ${STICKER_SHOP_COST} Star Coins for a surprise sticker (${stats.unlockedCritters.length}/${CRITTER_ROSTER.length}).`}
              </p>
            </div>

            <button
              type="button"
              disabled={!canRedeemSticker}
              onClick={() => {
                setFocusSlot(5);
                activateFocus(5);
              }}
              className={`tv-focusable min-h-[48px] px-4 rounded-xl font-display font-bold text-sm whitespace-nowrap shrink-0 cursor-pointer ${
                allStickersOwned
                  ? 'bg-emerald-200 text-emerald-900 cursor-default'
                  : canRedeemSticker
                    ? 'bg-sky-500 hover:bg-sky-400 text-white shadow-md'
                    : 'bg-white text-slate-500 border border-slate-200 cursor-default'
              } ${focusSlot === 5 ? 'tv-focused' : ''}`}
            >
              {allStickersOwned
                ? 'Complete!'
                : `Get Sticker (${STICKER_SHOP_COST})`}
            </button>
          </div>
        </div>

        <div className="text-xs text-slate-500 font-medium text-center mt-2">
          Arrows Move · OK Claim · Esc Close
        </div>
      </div>
    </div>
  );
};
