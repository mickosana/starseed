import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Home, Play, RotateCcw, Star, Timer, Trophy, X, Zap } from 'lucide-react';
import { CRITTER_ROSTER } from '../game/curriculum';
import { soundEngine } from '../game/audio';
import { speakText, stopSpeaking } from '../game/voice';
import { CritterInfo, ProgressStats } from '../game/types';
import { useGamepadNavigation } from '../game/useGamepad';
import { CritterPortrait } from './GameArtwork';

interface PauseModalProps {
  levelNumber: number;
  levelTitle: string;
  onResume: () => void;
  onRestartLevel: () => void;
  onExitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  levelNumber,
  levelTitle,
  onResume,
  onRestartLevel,
  onExitToTitle,
}) => {
  const [focusIdx, setFocusIdx] = useState(0);

  useGamepadNavigation({
    enabled: true,
    onDirection: (dir) => {
      if (dir === 'up') {
        soundEngine.playUiMove();
        setFocusIdx((i) => Math.max(0, i - 1));
      } else if (dir === 'down') {
        soundEngine.playUiMove();
        setFocusIdx((i) => Math.min(2, i + 1));
      }
    },
    onConfirm: () => {
      soundEngine.playUiSelect();
      if (focusIdx === 0) onResume();
      else if (focusIdx === 1) onRestartLevel();
      else onExitToTitle();
    },
    onCancel: () => {
      soundEngine.playUiSelect();
      onResume();
    },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['ArrowUp', 'ArrowDown', 'Enter', ' ', 'Select', 'Accept', 'DPadCenter', 'Escape', 'Backspace'].includes(
          e.key
        )
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (e.key === 'Escape' || e.key === 'Backspace') {
        soundEngine.playUiSelect();
        onResume();
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        soundEngine.playUiMove();
        setFocusIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        soundEngine.playUiMove();
        setFocusIdx((i) => Math.min(2, i + 1));
      } else if (
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.key === 'Select' ||
        e.key === 'Accept' ||
        e.key === 'DPadCenter'
      ) {
        soundEngine.playUiSelect();
        if (focusIdx === 0) onResume();
        else if (focusIdx === 1) onRestartLevel();
        else onExitToTitle();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [focusIdx, onResume, onRestartLevel, onExitToTitle]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75">
      <div className="w-full max-w-md bg-[#FFFDF7] text-slate-900 rounded-3xl border-4 border-emerald-500 p-7 shadow-2xl text-center">
        <div className="text-sm font-bold text-emerald-700 mb-1">
          Level {levelNumber} · {levelTitle}
        </div>
        <h2 className="font-display font-extrabold text-3xl text-slate-900 mb-6">Game Paused</h2>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSelect();
              onResume();
            }}
            className={`tv-focusable min-h-[56px] w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-extrabold text-xl flex items-center justify-center gap-2.5 cursor-pointer ${
              focusIdx === 0 ? 'tv-focused' : ''
            }`}
          >
            <Play className="w-5 h-5 fill-slate-950" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSelect();
              onRestartLevel();
            }}
            className={`tv-focusable min-h-[54px] w-full rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-lg flex items-center justify-center gap-2.5 cursor-pointer ${
              focusIdx === 1 ? 'tv-focused' : ''
            }`}
          >
            <RotateCcw className="w-5 h-5" />
            <span>Restart Island</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSelect();
              onExitToTitle();
            }}
            className={`tv-focusable min-h-[54px] w-full rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-lg flex items-center justify-center gap-2.5 cursor-pointer ${
              focusIdx === 2 ? 'tv-focused' : ''
            }`}
          >
            <Home className="w-5 h-5" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface LevelCompleteModalProps {
  levelNumber: number;
  critter: CritterInfo;
  starsEarned: number;
  score: number;
  berriesCollected: number;
  berriesTotal: number;
  clearSeconds: number;
  stageSpeedBonus: number;
  puzzleSpeedBonus: number;
  voiceEnabled: boolean;
  onNextLevel: () => void;
  onExitToTitle: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export const LevelCompleteModal: React.FC<LevelCompleteModalProps> = ({
  levelNumber,
  critter,
  starsEarned,
  score,
  berriesCollected,
  berriesTotal,
  clearSeconds,
  stageSpeedBonus,
  puzzleSpeedBonus,
  voiceEnabled,
  onNextLevel,
  onExitToTitle,
}) => {
  const [focusIdx, setFocusIdx] = useState(0);
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (voiceEnabled) {
      speakText(
        `Yay! You rescued ${critter.name} the ${critter.species}! Did you know? ${critter.funFact}`
      );
    }
    return () => stopSpeaking();
  }, [voiceEnabled, critter]);

  // Festive celebratory confetti fountain & twinkling star burst behind the modal
  useEffect(() => {
    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isTv =
      typeof navigator !== 'undefined' &&
      /Android|TV|AFT|BRAVIA|MIBOX|SHIELD|WebView|; wv\)/i.test(navigator.userAgent);

    let width = 0;
    let height = 0;
    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const scale = isTv ? Math.min(1, 960 / width) : Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['#FBBF24', '#34D399', '#38BDF8', '#F472B6', '#A78BFA', '#FDE047'];
    const count = isTv ? 54 : 84;
    const pieces = Array.from({ length: count }, (_, i) => {
      const fromLeft = i % 2 === 0;
      return {
        x: fromLeft ? width * (0.18 + (i % 7) * 0.03) : width * (0.82 - (i % 7) * 0.03),
        y: height * (0.58 + (i % 5) * 0.04),
        vx: (fromLeft ? 1 : -1) * (120 + (i % 11) * 28),
        vy: -(380 + (i % 9) * 58),
        w: 7 + (i % 5) * 2,
        h: 4 + (i % 3) * 2,
        rot: i * 0.4,
        rotV: (i % 2 === 0 ? 1 : -1) * (3 + (i % 4) * 1.4),
        color: colors[i % colors.length],
        isStar: i % 5 === 0,
      };
    });

    let rafId = 0;
    let lastTs = performance.now();
    const minFrameMs = isTv ? 28 : 16;

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      const elapsed = now - lastTs;
      if (elapsed < minFrameMs) return;
      const dt = Math.min(0.05, elapsed / 1000);
      lastTs = now;

      ctx.clearRect(0, 0, width, height);
      for (const p of pieces) {
        p.vy += 420 * dt;
        p.vx *= 1 - 0.35 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.rotV * dt;

        if (p.y > height + 24) {
          p.y = -18;
          p.x = ((p.x + width * 0.37) % width + width) % width;
          p.vx = (Math.random() - 0.5) * 90;
          p.vy = 80 + Math.random() * 140;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.isStar) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.48, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
        }
        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  useGamepadNavigation({
    enabled: true,
    onDirection: (dir) => {
      if (dir === 'left') {
        soundEngine.playUiMove();
        setFocusIdx(0);
      } else if (dir === 'right') {
        soundEngine.playUiMove();
        setFocusIdx(1);
      }
    },
    onConfirm: () => {
      soundEngine.playUiSelect();
      stopSpeaking();
      if (focusIdx === 0) onNextLevel();
      else onExitToTitle();
    },
    onCancel: () => {
      stopSpeaking();
      onExitToTitle();
    },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Select', 'Accept', 'DPadCenter', 'Escape'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        soundEngine.playUiMove();
        setFocusIdx(0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        soundEngine.playUiMove();
        setFocusIdx(1);
      } else if (
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.key === 'Select' ||
        e.key === 'Accept' ||
        e.key === 'DPadCenter'
      ) {
        soundEngine.playUiSelect();
        stopSpeaking();
        if (focusIdx === 0) onNextLevel();
        else onExitToTitle();
      } else if (e.key === 'Escape') {
        stopSpeaking();
        onExitToTitle();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [focusIdx, onNextLevel, onExitToTitle]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75">
      <canvas
        ref={confettiCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 w-full h-full z-40"
      />
      <div className="animate-celebrate-pop relative z-50 w-full max-w-xl bg-[#FFFDF7] text-slate-900 rounded-3xl border-4 border-amber-400 p-6 sm:p-8 shadow-2xl text-center">
        <div className="text-sm font-bold text-emerald-700 mb-1">
          Stage {levelNumber} Complete
        </div>
        <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 mb-4">
          You Rescued {critter.name}!
        </h2>

        {/* Stars Earned (Staggered Pop Celebration) */}
        <div className="flex items-center justify-center gap-3 mb-5">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className="animate-star-burst"
              style={{ animationDelay: `${120 + (s - 1) * 150}ms` }}
            >
              <Star
                className={`w-11 h-11 ${
                  s <= starsEarned
                    ? 'fill-amber-400 text-amber-500 drop-shadow-[0_3px_8px_rgba(245,158,11,0.45)]'
                    : 'fill-slate-200 text-slate-300'
                }`}
              />
            </div>
          ))}
        </div>

        {/* Critter Sticker & Educational Fun Fact */}
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 mb-4 flex flex-col sm:flex-row items-center gap-4 text-left">
          <div className="shrink-0 animate-critter-cheer">
            <CritterPortrait critter={critter} size={88} />
          </div>
          <div>
            <div className="font-display font-extrabold text-lg text-emerald-950">
              {critter.name} the {critter.species}
            </div>
            <div className="text-xs font-bold text-emerald-700 mb-1">
              Habitat: {critter.habitat}
            </div>
            <p className="text-sm sm:text-base text-slate-700 font-medium leading-snug">
              {critter.funFact}
            </p>
          </div>
        </div>

        {/* Speed & Performance Metrics */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 text-sm sm:text-base font-bold text-slate-700 mb-5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 font-mono-num">
            <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
            {berriesCollected}/{berriesTotal}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 font-mono-num">
            <Timer className="w-4 h-4 text-sky-600" />
            Time {formatDuration(clearSeconds)}
            {stageSpeedBonus > 0 && (
              <span className="text-emerald-700"> (+{stageSpeedBonus})</span>
            )}
          </span>
          {puzzleSpeedBonus > 0 && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-mono-num">
              <Zap className="w-4 h-4 text-amber-500" />
              Quiz Speed +{puzzleSpeedBonus}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-900 text-amber-300 font-mono-num">
            <Trophy className="w-4 h-4" />
            Score {score}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSelect();
              onNextLevel();
            }}
            className={`tv-focusable min-h-[58px] px-7 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-xl flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap w-full sm:w-auto ${
              focusIdx === 0 ? 'tv-focused' : ''
            }`}
          >
            <span>Next Stage</span>
            <ArrowRight className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSelect();
              onExitToTitle();
            }}
            className={`tv-focusable min-h-[58px] px-6 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-lg flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap w-full sm:w-auto ${
              focusIdx === 1 ? 'tv-focused' : ''
            }`}
          >
            <Home className="w-5 h-5" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface GameOverModalProps {
  levelNumber: number;
  score: number;
  onRetryLevel: () => void;
  onExitToTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  levelNumber,
  score,
  onRetryLevel,
  onExitToTitle,
}) => {
  const [focusIdx, setFocusIdx] = useState(0);

  useGamepadNavigation({
    enabled: true,
    onDirection: (dir) => {
      if (dir === 'left') {
        soundEngine.playUiMove();
        setFocusIdx(0);
      } else if (dir === 'right') {
        soundEngine.playUiMove();
        setFocusIdx(1);
      }
    },
    onConfirm: () => {
      soundEngine.playUiSelect();
      if (focusIdx === 0) onRetryLevel();
      else onExitToTitle();
    },
    onCancel: () => onExitToTitle(),
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Select', 'Accept', 'DPadCenter', 'Escape'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        soundEngine.playUiMove();
        setFocusIdx(0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        soundEngine.playUiMove();
        setFocusIdx(1);
      } else if (
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.key === 'Select' ||
        e.key === 'Accept' ||
        e.key === 'DPadCenter'
      ) {
        soundEngine.playUiSelect();
        if (focusIdx === 0) onRetryLevel();
        else onExitToTitle();
      } else if (e.key === 'Escape') {
        onExitToTitle();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [focusIdx, onRetryLevel, onExitToTitle]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/75">
      <div className="w-full max-w-md bg-[#FFFDF7] text-slate-900 rounded-3xl border-4 border-rose-400 p-7 shadow-2xl text-center">
        <Trophy className="w-12 h-12 text-amber-500 mx-auto mb-3" />
        <h2 className="font-display font-extrabold text-3xl text-slate-900 mb-2">
          Take a Quick Rest!
        </h2>
        <p className="text-base text-slate-600 font-medium mb-4">
          Pip bumped too many critters on Island {levelNumber}. Ready to hop back in?
        </p>
        <div className="font-mono-num font-bold text-lg text-slate-800 mb-6">
          Score: {score}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSelect();
              onRetryLevel();
            }}
            className={`tv-focusable min-h-[56px] px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-lg flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              focusIdx === 0 ? 'tv-focused' : ''
            }`}
          >
            <RotateCcw className="w-5 h-5" />
            <span>Play Again</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSelect();
              onExitToTitle();
            }}
            className={`tv-focusable min-h-[56px] px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-lg flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
              focusIdx === 1 ? 'tv-focused' : ''
            }`}
          >
            <Home className="w-5 h-5" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface StickerBookModalProps {
  stats: ProgressStats;
  onClose: () => void;
}

export const StickerBookModal: React.FC<StickerBookModalProps> = ({ stats, onClose }) => {
  const [selectedIdx, setSelectedIdx] = useState(0);

  useGamepadNavigation({
    enabled: true,
    onDirection: (dir) => {
      soundEngine.playUiMove();
      if (dir === 'right') setSelectedIdx((i) => Math.min(CRITTER_ROSTER.length - 1, i + 1));
      else if (dir === 'left') setSelectedIdx((i) => Math.max(0, i - 1));
      else if (dir === 'down') setSelectedIdx((i) => Math.min(CRITTER_ROSTER.length - 1, i + 4));
      else setSelectedIdx((i) => Math.max(0, i - 4));
    },
    onConfirm: () => {
      soundEngine.playUiSelect();
      onClose();
    },
    onCancel: () => {
      soundEngine.playUiSelect();
      onClose();
    },
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Select', 'Accept', 'DPadCenter', 'Escape', 'Backspace'].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (
        e.key === 'Escape' ||
        e.key === 'Backspace' ||
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.key === 'Select' ||
        e.key === 'Accept' ||
        e.key === 'DPadCenter'
      ) {
        soundEngine.playUiSelect();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        soundEngine.playUiMove();
        setSelectedIdx((i) => Math.min(CRITTER_ROSTER.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        soundEngine.playUiMove();
        setSelectedIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        soundEngine.playUiMove();
        setSelectedIdx((i) => Math.min(CRITTER_ROSTER.length - 1, i + 4));
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        soundEngine.playUiMove();
        setSelectedIdx((i) => Math.max(0, i - 4));
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const selectedCritter = CRITTER_ROSTER[selectedIdx];
  const isUnlocked = stats.unlockedCritters.includes(selectedCritter.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#FFFDF7] text-slate-900 rounded-3xl border-4 border-amber-400 p-5 sm:p-7 shadow-2xl">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <BookOpen className="w-7 h-7 text-emerald-700" />
            <div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900 leading-tight">
                Critter Sticker Book
              </h2>
              <p className="text-sm text-slate-600 font-semibold">
                {stats.unlockedCritters.length} of {CRITTER_ROSTER.length} Critters Rescued · Puzzles Solved: {stats.puzzlesSolved} · Star Coins: {stats.starCoins}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playUiSelect();
              onClose();
            }}
            className="tv-focusable min-h-[48px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-5 h-5" />
            <span>Close</span>
          </button>
        </div>

        {/* Grid of Critters */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 overflow-y-auto py-1 mb-4">
          {CRITTER_ROSTER.map((critter, idx) => {
            const unlocked = stats.unlockedCritters.includes(critter.id);
            const focused = selectedIdx === idx;
            return (
              <button
                key={critter.id}
                type="button"
                onClick={() => {
                  soundEngine.playUiSelect();
                  setSelectedIdx(idx);
                }}
                className={`tv-focusable p-3 rounded-2xl border-2 flex flex-col items-center gap-1.5 cursor-pointer ${
                  unlocked
                    ? 'bg-emerald-50 border-emerald-300'
                    : 'bg-slate-100 border-slate-200 opacity-70'
                } ${focused ? 'tv-focused border-amber-500' : ''}`}
              >
                {unlocked ? (
                  <CritterPortrait critter={critter} size={56} />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-slate-300 flex items-center justify-center font-display font-extrabold text-2xl text-slate-500">
                    ?
                  </div>
                )}
                <span className="font-display font-bold text-sm text-slate-900 truncate max-w-full">
                  {unlocked ? critter.name : `Island ${idx + 1}`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Critter Fact Card */}
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-center gap-4">
          {isUnlocked ? (
            <>
              <div className="shrink-0">
                <CritterPortrait critter={selectedCritter} size={68} />
              </div>
              <div>
                <div className="font-display font-extrabold text-lg text-slate-900">
                  {selectedCritter.name} the {selectedCritter.species} · {selectedCritter.habitat}
                </div>
                <p className="text-sm sm:text-base text-slate-700 font-medium">
                  {selectedCritter.funFact}
                </p>
              </div>
            </>
          ) : (
            <div className="text-sm sm:text-base text-slate-600 font-semibold">
              Reach Island {selectedIdx + 1} to rescue this hidden critter and unlock their nature fact!
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
