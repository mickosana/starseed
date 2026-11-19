import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DailyMissionsModal,
  RewardCelebration,
} from './components/DailyMissionsModal';
import {
  Forest3DCanvas,
  Forest3DHandle,
  ForestHudSnapshot,
  LevelSpeedSummary,
} from './components/Forest3DCanvas';
import { GameHUD } from './components/GameHUD';
import {
  GameOverModal,
  LevelCompleteModal,
  PauseModal,
  StickerBookModal,
} from './components/GameModals';
import { PuzzleModal } from './components/PuzzleModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { soundEngine } from './game/audio';
import { CRITTER_ROSTER } from './game/curriculum';
import { BIOMES } from './game/levels';
import {
  getCheckInRewardForStreak,
  getClaimableCount,
  getLocalDateKey,
  incrementMissionProgress,
  loadOrCreateDailyMissions,
  pickNextLockedCritter,
  saveDailyMissions,
  STICKER_SHOP_COST,
} from './game/missions';
import {
  getStoredVoiceEnabled,
  setStoredVoiceEnabled,
  speakText,
  stopSpeaking,
  unlockSpeechSynthesis,
} from './game/voice';
import {
  AgeTier,
  CritterInfo,
  DailyMissionState,
  GameScreen,
  GatePuzzle,
  LearningTrack,
  ProgressStats,
  ScenarioKind,
} from './game/types';

const STATS_STORAGE_KEY = 'starseed_valley_progress_v1';
const PREFS_STORAGE_KEY = 'starseed_valley_prefs_v1';
const CITY_DISTRICT_NAMES = [
  'Sunrise Avenue',
  'Emerald Plaza',
  'Twilight Midtown',
  'Harbor Skyline',
];

interface UserPrefs {
  ageTier: AgeTier;
  track: LearningTrack;
  scenario: ScenarioKind;
}

function loadPrefs(): UserPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserPrefs>;
      const validAge =
        parsed.ageTier === 'sprout' ||
        parsed.ageTier === 'explorer' ||
        parsed.ageTier === 'master' ||
        parsed.ageTier === 'adult'
          ? parsed.ageTier
          : 'explorer';
      const validTrack =
        parsed.track === 'mixed' ||
        parsed.track === 'math' ||
        parsed.track === 'words' ||
        parsed.track === 'science'
          ? parsed.track
          : 'mixed';
      const validScenario: ScenarioKind = parsed.scenario === 'city' ? 'city' : 'forest';
      return { ageTier: validAge, track: validTrack, scenario: validScenario };
    }
  } catch {
    // Ignore storage read error
  }
  return { ageTier: 'explorer', track: 'mixed', scenario: 'forest' };
}

function savePrefs(prefs: UserPrefs): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage write error
  }
}

function loadStats(): ProgressStats {
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProgressStats>;
      return {
        unlockedCritters: Array.isArray(parsed.unlockedCritters) ? parsed.unlockedCritters : [],
        highScore: typeof parsed.highScore === 'number' ? parsed.highScore : 0,
        highestLevel: typeof parsed.highestLevel === 'number' ? parsed.highestLevel : 1,
        puzzlesSolved: typeof parsed.puzzlesSolved === 'number' ? parsed.puzzlesSolved : 0,
        starCoins: typeof parsed.starCoins === 'number' ? parsed.starCoins : 0,
      };
    }
  } catch {
    // Ignore storage read error
  }
  return {
    unlockedCritters: [],
    highScore: 0,
    highestLevel: 1,
    puzzlesSolved: 0,
    starCoins: 0,
  };
}

function saveStats(stats: ProgressStats): void {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage write error
  }
}

export default function App() {
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [ageTier, setAgeTierState] = useState<AgeTier>(initialPrefs.ageTier);
  const [track, setTrackState] = useState<LearningTrack>(initialPrefs.track);
  const [scenario, setScenarioState] = useState<ScenarioKind>(initialPrefs.scenario);

  const setAgeTier = useCallback(
    (nextTier: AgeTier) => {
      setAgeTierState(nextTier);
      savePrefs({ ageTier: nextTier, track, scenario });
    },
    [track, scenario]
  );

  const setTrack = useCallback(
    (nextTrack: LearningTrack) => {
      setTrackState(nextTrack);
      savePrefs({ ageTier, track: nextTrack, scenario });
    },
    [ageTier, scenario]
  );

  const setScenario = useCallback(
    (nextScenario: ScenarioKind) => {
      setScenarioState(nextScenario);
      savePrefs({ ageTier, track, scenario: nextScenario });
    },
    [ageTier, track]
  );
  const [stats, setStats] = useState<ProgressStats>(() => loadStats());
  const [dailyMissions, setDailyMissions] = useState<DailyMissionState>(() =>
    loadOrCreateDailyMissions()
  );
  const [isMuted, setIsMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => getStoredVoiceEnabled());
  const [cameraEnabled, setCameraEnabled] = useState<boolean>(false);
  const [showStickerBook, setShowStickerBook] = useState<boolean>(false);
  const [showDailyMissions, setShowDailyMissions] = useState<boolean>(false);

  // Detect touch tablet so virtual joystick defaults on for touch-first devices, off for TV/desktop
  const [showTouchPad, setShowTouchPad] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(pointer: coarse)').matches;
    }
    return false;
  });

  const [levelNumber, setLevelNumber] = useState<number>(1);
  const [runSeedKey, setRunSeedKey] = useState<number>(1);
  const [runScore, setRunScore] = useState<number>(0);

  const [hud, setHud] = useState<ForestHudSnapshot>({
    hearts: 3,
    maxHearts: 3,
    berriesCollected: 0,
    berriesTotal: 0,
    score: 0,
    progressPct: 0,
    isRunning: false,
    isGrabbing: false,
    actionLabel: '',
    weather: 'clear',
  });

  const [activePuzzle, setActivePuzzle] = useState<GatePuzzle | null>(null);
  const [levelResult, setLevelResult] = useState<{
    starsEarned: number;
    berriesCollected: number;
    berriesTotal: number;
    score: number;
    critter: CritterInfo;
    clearSeconds: number;
    stageSpeedBonus: number;
    puzzleSpeedBonus: number;
  } | null>(null);

  const forestRef = useRef<Forest3DHandle | null>(null);

  // Sync cheerful background music mode and gentle ducking when puzzles/narration modals are open
  useEffect(() => {
    if (screen === 'TITLE_MENU') {
      soundEngine.setMusicMode('menu');
    } else if (screen === 'PLAYING') {
      soundEngine.setMusicMode('adventure');
    } else {
      soundEngine.setMusicMode('menu');
    }
    const shouldDuck =
      activePuzzle !== null ||
      showDailyMissions ||
      showStickerBook ||
      screen === 'LEVEL_COMPLETE' ||
      screen === 'PAUSED' ||
      screen === 'GAME_OVER';
    soundEngine.setMusicDuck(shouldDuck);
  }, [screen, activePuzzle, showDailyMissions, showStickerBook]);

  // Hide on-screen virtual stick automatically if user presses TV remote / keyboard arrows
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      unlockSpeechSynthesis();
      soundEngine.unlock();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        setShowTouchPad(false);
      }
    };
    const onPointer = () => {
      unlockSpeechSynthesis();
      soundEngine.unlock();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  const ensureCurrentDayMissions = useCallback((state: DailyMissionState): DailyMissionState => {
    const today = getLocalDateKey();
    return state.dateKey === today ? state : loadOrCreateDailyMissions();
  }, []);

  const openDailyMissionsPanel = useCallback(() => {
    setDailyMissions((prev) => ensureCurrentDayMissions(prev));
    setShowDailyMissions(true);
  }, [ensureCurrentDayMissions]);

  const handleToggleMute = useCallback(() => {
    const next = soundEngine.toggleMute();
    setIsMuted(next);
  }, []);

  const handleToggleVoice = useCallback(() => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      setStoredVoiceEnabled(next);
      if (next) {
        unlockSpeechSynthesis();
        speakText('Read aloud is on!');
      } else {
        stopSpeaking();
      }
      return next;
    });
  }, []);

  const startNewGame = useCallback(() => {
    setLevelNumber(1);
    setRunScore(0);
    setRunSeedKey((k) => k + 1);
    setActivePuzzle(null);
    setLevelResult(null);
    setScreen('PLAYING');
  }, []);

  const startLevel = useCallback((num: number, baseScore: number) => {
    setLevelNumber(num);
    setRunScore(baseScore);
    setRunSeedKey((k) => k + 1);
    setActivePuzzle(null);
    setLevelResult(null);
    setScreen('PLAYING');
  }, []);

  const handleMissionEvent = useCallback(
    (event: 'collect' | 'hop_obstacle' | 'bounce') => {
      const kind =
        event === 'collect'
          ? 'collect_treats'
          : event === 'hop_obstacle'
            ? 'hop_obstacles'
            : 'mushroom_bounce';
      setDailyMissions((prev) => incrementMissionProgress(ensureCurrentDayMissions(prev), kind, 1));
    },
    [ensureCurrentDayMissions]
  );

  const handlePuzzleSolved = useCallback(
    (firstTry: boolean, solveSeconds: number) => {
      if (!activePuzzle) return;
      const solvedPuzzle = activePuzzle;
      setActivePuzzle(null);
      forestRef.current?.resolvePuzzle(solvedPuzzle, firstTry, solveSeconds);

      setStats((prev) => {
        const next: ProgressStats = {
          ...prev,
          puzzlesSolved: prev.puzzlesSolved + 1,
        };
        saveStats(next);
        return next;
      });

      setDailyMissions((prev) => {
        let next = incrementMissionProgress(ensureCurrentDayMissions(prev), 'solve_puzzles', 1);
        if (firstTry) {
          next = incrementMissionProgress(next, 'first_try_puzzle', 1);
        }
        return next;
      });
    },
    [activePuzzle, ensureCurrentDayMissions]
  );

  const handleLevelComplete = useCallback(
    (
      finalScore: number,
      starsEarned: number,
      berriesCollected: number,
      berriesTotal: number,
      critter: CritterInfo,
      speedSummary: LevelSpeedSummary
    ) => {
      setRunScore(finalScore);
      setLevelResult({
        starsEarned,
        berriesCollected,
        berriesTotal,
        score: finalScore,
        critter,
        clearSeconds: speedSummary.clearSeconds,
        stageSpeedBonus: speedSummary.stageSpeedBonus,
        puzzleSpeedBonus: speedSummary.puzzleSpeedBonus,
      });
      setScreen('LEVEL_COMPLETE');

      setStats((prev) => {
        const unlocked = prev.unlockedCritters.includes(critter.id)
          ? prev.unlockedCritters
          : [...prev.unlockedCritters, critter.id];
        const next: ProgressStats = {
          unlockedCritters: unlocked,
          highScore: Math.max(prev.highScore, finalScore),
          highestLevel: Math.max(prev.highestLevel, levelNumber + 1),
          puzzlesSolved: prev.puzzlesSolved,
          starCoins: prev.starCoins,
        };
        saveStats(next);
        return next;
      });

      setDailyMissions((prev) =>
        incrementMissionProgress(ensureCurrentDayMissions(prev), 'finish_island', 1)
      );
    },
    [levelNumber, ensureCurrentDayMissions]
  );

  const handleGameOver = useCallback((finalScore: number) => {
    setRunScore(finalScore);
    setScreen('GAME_OVER');
    setStats((prev) => {
      if (finalScore <= prev.highScore) return prev;
      const next = { ...prev, highScore: finalScore };
      saveStats(next);
      return next;
    });
  }, []);

  const handleClaimCheckIn = useCallback((): RewardCelebration | null => {
    const current = ensureCurrentDayMissions(dailyMissions);
    if (current.checkInClaimedToday) return null;

    const today = getLocalDateKey();
    const nextStreak = current.streakDays + 1;
    const reward = getCheckInRewardForStreak(nextStreak);
    const unlockedCritter = reward.sticker ? pickNextLockedCritter(stats.unlockedCritters) : null;
    const bonusCoinsForOwnedStickers = reward.sticker && !unlockedCritter ? 40 : 0;
    const coinsEarned = reward.coins + bonusCoinsForOwnedStickers;

    const nextMissions: DailyMissionState = {
      ...current,
      streakDays: nextStreak,
      lastCheckInDate: today,
      checkInClaimedToday: true,
    };
    saveDailyMissions(nextMissions);
    setDailyMissions(nextMissions);

    const nextStats: ProgressStats = {
      ...stats,
      starCoins: stats.starCoins + coinsEarned,
      unlockedCritters: unlockedCritter
        ? [...stats.unlockedCritters, unlockedCritter.id]
        : stats.unlockedCritters,
    };
    saveStats(nextStats);
    setStats(nextStats);

    return {
      title: `Day ${nextStreak} Check-In Claimed`,
      coinsEarned,
      unlockedCritter,
    };
  }, [dailyMissions, stats, ensureCurrentDayMissions]);

  const handleClaimMission = useCallback(
    (missionId: string): RewardCelebration | null => {
      const current = ensureCurrentDayMissions(dailyMissions);
      const targetMission = current.missions.find((m) => m.id === missionId);
      if (!targetMission || targetMission.progress < targetMission.target || targetMission.claimed) {
        return null;
      }

      const unlockedCritter = targetMission.rewardSticker
        ? pickNextLockedCritter(stats.unlockedCritters)
        : null;
      const bonusCoinsForOwnedStickers = targetMission.rewardSticker && !unlockedCritter ? 40 : 0;
      const coinsEarned = targetMission.rewardCoins + bonusCoinsForOwnedStickers;

      const nextMissions: DailyMissionState = {
        ...current,
        missions: current.missions.map((m) => (m.id === missionId ? { ...m, claimed: true } : m)),
      };
      saveDailyMissions(nextMissions);
      setDailyMissions(nextMissions);

      const nextStats: ProgressStats = {
        ...stats,
        starCoins: stats.starCoins + coinsEarned,
        unlockedCritters: unlockedCritter
          ? [...stats.unlockedCritters, unlockedCritter.id]
          : stats.unlockedCritters,
      };
      saveStats(nextStats);
      setStats(nextStats);

      return {
        title: `${targetMission.title} Complete`,
        coinsEarned,
        unlockedCritter,
      };
    },
    [dailyMissions, stats, ensureCurrentDayMissions]
  );

  const handleClaimBonusChest = useCallback((): RewardCelebration | null => {
    const current = ensureCurrentDayMissions(dailyMissions);
    const allComplete = current.missions.every((m) => m.progress >= m.target);
    if (!allComplete || current.bonusChestClaimed) return null;

    const unlockedCritter = pickNextLockedCritter(stats.unlockedCritters);
    const coinsEarned = unlockedCritter ? 50 : 90;

    const nextMissions: DailyMissionState = {
      ...current,
      bonusChestClaimed: true,
    };
    saveDailyMissions(nextMissions);
    setDailyMissions(nextMissions);

    const nextStats: ProgressStats = {
      ...stats,
      starCoins: stats.starCoins + coinsEarned,
      unlockedCritters: unlockedCritter
        ? [...stats.unlockedCritters, unlockedCritter.id]
        : stats.unlockedCritters,
    };
    saveStats(nextStats);
    setStats(nextStats);

    return {
      title: 'All-3 Bonus Chest Opened',
      coinsEarned,
      unlockedCritter,
    };
  }, [dailyMissions, stats, ensureCurrentDayMissions]);

  const handleRedeemSticker = useCallback((): RewardCelebration | null => {
    if (stats.starCoins < STICKER_SHOP_COST) return null;
    const unlockedCritter = pickNextLockedCritter(stats.unlockedCritters);
    if (!unlockedCritter) return null;

    const nextStats: ProgressStats = {
      ...stats,
      starCoins: stats.starCoins - STICKER_SHOP_COST,
      unlockedCritters: [...stats.unlockedCritters, unlockedCritter.id],
    };
    saveStats(nextStats);
    setStats(nextStats);

    return {
      title: 'New Sticker Unlocked',
      coinsEarned: 0,
      unlockedCritter,
    };
  }, [stats]);

  const dailyClaimableCount = useMemo(() => getClaimableCount(dailyMissions), [dailyMissions]);
  const biomeIndex = (levelNumber - 1) % BIOMES.length;
  const currentBiome = BIOMES[biomeIndex];
  const levelTitle =
    scenario === 'city' ? CITY_DISTRICT_NAMES[biomeIndex] : currentBiome.name;
  const currentCritter = CRITTER_ROSTER[(levelNumber - 1) % CRITTER_ROSTER.length];
  const anyModalOpen = showDailyMissions || showStickerBook;

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0E2720]">
      {screen === 'TITLE_MENU' && (
        <TitleScreen
          ageTier={ageTier}
          track={track}
          scenario={scenario}
          stats={stats}
          dailyClaimableCount={dailyClaimableCount}
          modalOpen={anyModalOpen}
          isMuted={isMuted}
          voiceEnabled={voiceEnabled}
          cameraEnabled={cameraEnabled}
          onSelectAgeTier={setAgeTier}
          onSelectTrack={setTrack}
          onSelectScenario={setScenario}
          onToggleCamera={setCameraEnabled}
          onStartGame={startNewGame}
          onOpenDailyMissions={openDailyMissionsPanel}
          onOpenStickerBook={() => setShowStickerBook(true)}
          onToggleMute={handleToggleMute}
          onToggleVoice={handleToggleVoice}
        />
      )}

      {screen !== 'TITLE_MENU' && (
        <div className="relative w-full h-full overflow-hidden">
          <Forest3DCanvas
            key={`${scenario}-${levelNumber}-${runSeedKey}`}
            ref={forestRef}
            levelNumber={levelNumber}
            scenario={scenario}
            ageTier={ageTier}
            track={track}
            initialScore={runScore}
            isPaused={screen !== 'PLAYING' || anyModalOpen}
            hasActivePuzzle={activePuzzle !== null}
            cameraEnabled={cameraEnabled}
            onHudUpdate={setHud}
            onOpenPuzzle={setActivePuzzle}
            onLevelComplete={handleLevelComplete}
            onGameOver={handleGameOver}
            onRequestPause={() => setScreen('PAUSED')}
            onMissionEvent={handleMissionEvent}
          />

          <GameHUD
            levelNumber={levelNumber}
            levelTitle={levelTitle}
            scenario={scenario}
            weather={hud.weather}
            hearts={hud.hearts}
            maxHearts={hud.maxHearts}
            berriesCollected={hud.berriesCollected}
            berriesTotal={hud.berriesTotal}
            score={hud.score}
            starCoins={stats.starCoins}
            dailyClaimableCount={dailyClaimableCount}
            progressPct={hud.progressPct}
            actionLabel={hud.actionLabel}
            isMuted={isMuted}
            voiceEnabled={voiceEnabled}
            cameraEnabled={cameraEnabled}
            showTouchPad={showTouchPad}
            onToggleMute={handleToggleMute}
            onToggleVoice={handleToggleVoice}
            onToggleCamera={() => {
              soundEngine.playUiSelect();
              setCameraEnabled((c) => !c);
            }}
            onToggleTouchPad={() => {
              soundEngine.playUiSelect();
              setShowTouchPad((v) => !v);
            }}
            onOpenDailyMissions={() => {
              soundEngine.playUiSelect();
              openDailyMissionsPanel();
            }}
            onPause={() => {
              soundEngine.playUiSelect();
              setScreen('PAUSED');
            }}
          />

          {showTouchPad && screen === 'PLAYING' && !activePuzzle && !cameraEnabled && !anyModalOpen && (
            <TouchControls
              onSteer={(x, y) => forestRef.current?.setTouchSteer(x, y)}
              onJump={() => forestRef.current?.triggerJump()}
              onGrab={() => forestRef.current?.triggerGrab()}
            />
          )}

          {activePuzzle && screen === 'PLAYING' && !anyModalOpen && (
            <PuzzleModal
              puzzle={activePuzzle}
              voiceEnabled={voiceEnabled}
              onSolved={handlePuzzleSolved}
              onWrongAnswer={(penaltyPoints) => forestRef.current?.penalizeScore(penaltyPoints)}
              onCancel={() => {
                setActivePuzzle(null);
                forestRef.current?.stepBackFromGate();
              }}
            />
          )}

          {screen === 'PAUSED' && !anyModalOpen && (
            <PauseModal
              levelNumber={levelNumber}
              levelTitle={levelTitle}
              onResume={() => setScreen('PLAYING')}
              onRestartLevel={() => startLevel(levelNumber, Math.max(0, runScore))}
              onExitToTitle={() => setScreen('TITLE_MENU')}
            />
          )}

          {screen === 'LEVEL_COMPLETE' && levelResult && !anyModalOpen && (
            <LevelCompleteModal
              levelNumber={levelNumber}
              critter={levelResult.critter ?? currentCritter}
              starsEarned={levelResult.starsEarned}
              score={levelResult.score}
              berriesCollected={levelResult.berriesCollected}
              berriesTotal={levelResult.berriesTotal}
              clearSeconds={levelResult.clearSeconds}
              stageSpeedBonus={levelResult.stageSpeedBonus}
              puzzleSpeedBonus={levelResult.puzzleSpeedBonus}
              voiceEnabled={voiceEnabled}
              onNextLevel={() => startLevel(levelNumber + 1, levelResult.score)}
              onExitToTitle={() => setScreen('TITLE_MENU')}
            />
          )}

          {screen === 'GAME_OVER' && !anyModalOpen && (
            <GameOverModal
              levelNumber={levelNumber}
              score={runScore}
              onRetryLevel={() => startLevel(levelNumber, Math.max(0, runScore - 100))}
              onExitToTitle={() => setScreen('TITLE_MENU')}
            />
          )}
        </div>
      )}

      {showStickerBook && (
        <StickerBookModal
          stats={stats}
          onClose={() => setShowStickerBook(false)}
        />
      )}

      {showDailyMissions && (
        <DailyMissionsModal
          missionState={dailyMissions}
          stats={stats}
          voiceEnabled={voiceEnabled}
          onClaimCheckIn={handleClaimCheckIn}
          onClaimMission={handleClaimMission}
          onClaimBonusChest={handleClaimBonusChest}
          onRedeemSticker={handleRedeemSticker}
          onClose={() => setShowDailyMissions(false)}
        />
      )}
    </main>
  );
}
