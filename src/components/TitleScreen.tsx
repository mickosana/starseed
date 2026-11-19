import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  BookOpen,
  Building2,
  CalendarCheck,
  Camera,
  Gamepad2,
  Play,
  TreePine,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AgeTier, LearningTrack, ProgressStats, ScenarioKind } from '../game/types';
import { soundEngine } from '../game/audio';
import { CRITTER_ROSTER, DIFFICULTY_PROFILES } from '../game/curriculum';
import { GamepadDirection, useGamepadNavigation } from '../game/useGamepad';
import { unlockSpeechSynthesis } from '../game/voice';
import { StarseedLogo } from './GameArtwork';

interface TitleScreenProps {
  ageTier: AgeTier;
  track: LearningTrack;
  scenario: ScenarioKind;
  stats: ProgressStats;
  dailyClaimableCount: number;
  modalOpen?: boolean;
  isMuted: boolean;
  voiceEnabled: boolean;
  cameraEnabled: boolean;
  onSelectAgeTier: (tier: AgeTier) => void;
  onSelectTrack: (track: LearningTrack) => void;
  onSelectScenario: (scenario: ScenarioKind) => void;
  onToggleCamera: (enabled: boolean) => void;
  onStartGame: () => void;
  onOpenDailyMissions: () => void;
  onOpenStickerBook: () => void;
  onToggleMute: () => void;
  onToggleVoice: () => void;
}

const AGE_OPTIONS: Array<{ id: AgeTier; label: string; sub: string }> = [
  { id: 'sprout', label: 'Sprout', sub: 'Ages 4–6' },
  { id: 'explorer', label: 'Explorer', sub: 'Ages 7–9' },
  { id: 'master', label: 'Master', sub: 'Ages 10+' },
  { id: 'adult', label: 'Adult', sub: '18+ · Pro' },
];

const TRACK_OPTIONS: Array<{ id: LearningTrack; label: string }> = [
  { id: 'mixed', label: 'All Mix' },
  { id: 'math', label: 'Math' },
  { id: 'words', label: 'Words' },
  { id: 'science', label: 'Science' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  ageTier,
  track,
  scenario,
  stats,
  dailyClaimableCount,
  modalOpen = false,
  isMuted,
  voiceEnabled,
  cameraEnabled,
  onSelectAgeTier,
  onSelectTrack,
  onSelectScenario,
  onToggleCamera,
  onStartGame,
  onOpenDailyMissions,
  onOpenStickerBook,
  onToggleMute,
  onToggleVoice,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  // TV remote D-pad row/col state:
  // Row 0 = Age Tier (0..3)
  // Row 1 = Track (0..3)
  // Row 2 = World Scenario (0=Woodland Forest, 1=Metro City)
  // Row 3 = Play Mode (0=TV/Joystick, 1=Camera AI)
  // Row 4 = Actions (0=Start, 1=Daily Missions, 2=Critter Book, 3=Read Aloud, 4=Mute)
  const [focusRow, setFocusRow] = useState<number>(4);
  const [focusCol, setFocusCol] = useState<number>(0);

  const startBtnRef = useRef<HTMLButtonElement | null>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    startBtnRef.current?.focus();
  }, []);

  const isConstrainedTv =
    typeof navigator !== 'undefined' &&
    /Android|TV|AFT|BRAVIA|MIBOX|SHIELD|WebView|; wv\)/i.test(navigator.userAgent);

  // Live animated fireflies, pollen motes, and drifting forest leaves behind the menu
  useEffect(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Pre-render 2 tiny glow sprites once instead of allocating 24 radial gradients every frame
    const createGlowSprite = (warm: boolean) => {
      const sprite = document.createElement('canvas');
      sprite.width = 32;
      sprite.height = 32;
      const sctx = sprite.getContext('2d');
      if (sctx) {
        const grad = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        if (warm) {
          grad.addColorStop(0, 'rgba(254, 240, 138, 1)');
          grad.addColorStop(0.35, 'rgba(250, 204, 21, 0.45)');
          grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        } else {
          grad.addColorStop(0, 'rgba(167, 243, 208, 0.95)');
          grad.addColorStop(0.35, 'rgba(52, 211, 153, 0.38)');
          grad.addColorStop(1, 'rgba(52, 211, 153, 0)');
        }
        sctx.fillStyle = grad;
        sctx.fillRect(0, 0, 32, 32);
      }
      return sprite;
    };

    const warmSprite = createGlowSprite(true);
    const coolSprite = createGlowSprite(false);

    let width = 0;
    let height = 0;
    let scaleX = 1;
    let scaleY = 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const maxCanvasW = isConstrainedTv ? 720 : 1280;
      const targetScale = isConstrainedTv
        ? Math.min(1, maxCanvasW / width)
        : Math.min(window.devicePixelRatio || 1, 1.5, maxCanvasW / width);
      canvas.width = Math.max(1, Math.round(width * targetScale));
      canvas.height = Math.max(1, Math.round(height * targetScale));
      scaleX = canvas.width / width;
      scaleY = canvas.height / height;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const fireflyCount = isConstrainedTv ? 12 : 20;
    const leafCount = isConstrainedTv ? 5 : 8;

    const fireflies = Array.from({ length: fireflyCount }, (_, i) => ({
      x: ((i * 97) % 100) / 100,
      y: ((i * 53 + 17) % 100) / 100,
      r: 2.4 + (i % 4) * 1.1,
      speedX: (0.008 + (i % 5) * 0.003) * (i % 2 === 0 ? 1 : -1),
      speedY: 0.006 + (i % 4) * 0.0025,
      phase: i * 0.85,
      warm: i % 3 !== 0,
    }));

    const leaves = Array.from({ length: leafCount }, (_, i) => ({
      x: ((i * 83 + 11) % 100) / 100,
      y: ((i * 37) % 100) / 100,
      size: 6 + (i % 4) * 2.2,
      speedY: 0.022 + (i % 3) * 0.009,
      swayAmp: 18 + (i % 3) * 8,
      rot: i * 0.7,
      rotSpeed: (i % 2 === 0 ? 1 : -1) * 0.75,
      phase: i * 1.1,
      gold: i % 3 === 0,
    }));

    let rafId = 0;
    let lastTs = performance.now();
    const minFrameMs = isConstrainedTv ? 33 : 16;

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      const elapsedMs = now - lastTs;
      if (elapsedMs < minFrameMs) return;

      const dt = Math.min(0.06, Math.max(0, elapsedMs / 1000));
      lastTs = now;
      const t = now * 0.001;

      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Blit pre-rendered glow sprites for zero per-frame gradient allocation
      for (const f of fireflies) {
        f.x = (f.x + f.speedX * dt + 1) % 1;
        f.y = (f.y - f.speedY * dt + 1) % 1;
        const px = f.x * width + Math.sin(t * 1.1 + f.phase) * 18;
        const py = f.y * height + Math.cos(t * 0.9 + f.phase) * 12;
        const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + f.phase));

        const glowR = f.r * 5.2;
        ctx.globalAlpha = pulse * 0.92;
        ctx.drawImage(
          f.warm ? warmSprite : coolSprite,
          px - glowR,
          py - glowR,
          glowR * 2,
          glowR * 2
        );
      }

      // Draw gently drifting woodland leaves without save/restore stack churn
      ctx.globalAlpha = 1;
      for (const leaf of leaves) {
        leaf.y += leaf.speedY * dt;
        if (leaf.y > 1.06) {
          leaf.y = -0.06;
          leaf.x = (leaf.x + 0.37) % 1;
        }
        leaf.rot += leaf.rotSpeed * dt;
        const px = leaf.x * width + Math.sin(t * 1.3 + leaf.phase) * leaf.swayAmp;
        const py = leaf.y * height;

        const cos = Math.cos(leaf.rot);
        const sin = Math.sin(leaf.rot);
        ctx.setTransform(
          cos * scaleX,
          sin * scaleY,
          -sin * scaleX,
          cos * scaleY,
          px * scaleX,
          py * scaleY
        );
        ctx.fillStyle = leaf.gold ? 'rgba(251, 191, 36, 0.55)' : 'rgba(110, 231, 183, 0.5)';
        ctx.beginPath();
        ctx.ellipse(0, 0, leaf.size, leaf.size * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isConstrainedTv]);

  const getMaxCol = (row: number) => {
    if (row === 0) return AGE_OPTIONS.length - 1;
    if (row === 1) return TRACK_OPTIONS.length - 1;
    if (row === 2 || row === 3) return 1;
    return 4;
  };

  const moveFocus = useCallback((dir: GamepadDirection) => {
    soundEngine.playUiMove();
    if (dir === 'up') {
      setFocusRow((r) => {
        const nextR = Math.max(0, r - 1);
        setFocusCol((c) => Math.min(c, getMaxCol(nextR)));
        return nextR;
      });
    } else if (dir === 'down') {
      setFocusRow((r) => {
        const nextR = Math.min(4, r + 1);
        setFocusCol((c) => Math.min(c, getMaxCol(nextR)));
        return nextR;
      });
    } else if (dir === 'left') {
      setFocusCol((c) => Math.max(0, c - 1));
    } else {
      setFocusCol((c) => Math.min(getMaxCol(focusRow), c + 1));
    }
  }, [focusRow]);

  const activateFocused = useCallback(() => {
    soundEngine.unlock();
    if (focusRow === 0) {
      soundEngine.playUiSelect();
      onSelectAgeTier(AGE_OPTIONS[focusCol].id);
    } else if (focusRow === 1) {
      soundEngine.playUiSelect();
      onSelectTrack(TRACK_OPTIONS[focusCol].id);
    } else if (focusRow === 2) {
      soundEngine.playUiSelect();
      onSelectScenario(focusCol === 1 ? 'city' : 'forest');
    } else if (focusRow === 3) {
      soundEngine.playUiSelect();
      onToggleCamera(focusCol === 1);
    } else {
      if (focusCol === 0) {
        unlockSpeechSynthesis();
        soundEngine.playUiSelect();
        onStartGame();
      } else if (focusCol === 1) {
        soundEngine.playUiSelect();
        onOpenDailyMissions();
      } else if (focusCol === 2) {
        soundEngine.playUiSelect();
        onOpenStickerBook();
      } else if (focusCol === 3) {
        soundEngine.playUiSelect();
        onToggleVoice();
      } else {
        onToggleMute();
      }
    }
  }, [
    focusRow,
    focusCol,
    onSelectAgeTier,
    onSelectTrack,
    onSelectScenario,
    onToggleCamera,
    onStartGame,
    onOpenDailyMissions,
    onOpenStickerBook,
    onToggleVoice,
    onToggleMute,
  ]);

  useGamepadNavigation({
    enabled: !modalOpen,
    onDirection: moveFocus,
    onConfirm: activateFocused,
  });

  useEffect(() => {
    if (modalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Select', 'Accept', 'DPadCenter'].includes(
          key
        )
      ) {
        e.preventDefault();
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
        activateFocused();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, moveFocus, activateFocused]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0E2720] flex flex-col justify-between">
      {/* Generated Key Art Backdrop (static on constrained TVs to avoid full-screen JPEG re-rasterization) */}
      {!imgFailed ? (
        <img
          src="/src/assets/images/title_starlight_valley_1795073449001.jpg"
          alt="Starseed Valley 3D forest adventure"
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setImgFailed(true)}
          className={`${
            isConstrainedTv ? '' : 'animate-title-backdrop '
          }absolute inset-0 w-full h-full object-cover object-right select-none pointer-events-none`}
        />
      ) : (
        <div
          className={`${
            isConstrainedTv ? '' : 'animate-title-backdrop '
          }absolute inset-0 pointer-events-none`}
          style={{
            background:
              'radial-gradient(circle at 75% 45%, #34D399 0%, #0E4D3D 45%, #0B1F1A 100%)',
          }}
        />
      )}

      {/* Animated Sunbeams through the Forest Canopy */}
      <div
        aria-hidden="true"
        className="animate-title-sunbeam absolute -top-24 right-[10%] w-48 sm:w-72 h-[140%] pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(254, 240, 138, 0.24) 0%, rgba(167, 243, 208, 0.08) 55%, rgba(16, 185, 129, 0) 100%)',
        }}
      />
      {!isConstrainedTv && (
        <div
          aria-hidden="true"
          className="animate-title-sunbeam absolute -top-24 right-[30%] w-32 sm:w-52 h-[135%] pointer-events-none"
          style={{
            animationDelay: '-4.2s',
            background:
              'linear-gradient(180deg, rgba(253, 224, 71, 0.18) 0%, rgba(52, 211, 153, 0.06) 60%, rgba(16, 185, 129, 0) 100%)',
          }}
        />
      )}

      {/* Measured contrast scrim over left negative-space region */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(10, 28, 23, 0.92) 0%, rgba(10, 28, 23, 0.74) 46%, rgba(10, 28, 23, 0.18) 80%, rgba(10, 28, 23, 0.05) 100%)',
        }}
      />

      {/* Live Glowing Fireflies & Drifting Forest Leaves Overlay */}
      <canvas
        ref={particleCanvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Main Content Container */}
      <div className="relative z-10 flex-1 flex flex-col justify-center px-6 sm:px-12 lg:px-16 max-w-4xl">
        {/* Bespoke Inline SVG Title Lockup */}
        <div className="mb-2 sm:mb-3">
          <div className="animate-title-logo inline-block">
            <StarseedLogo className="w-[220px] sm:w-[290px] lg:w-[340px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)]" />
          </div>
          <p className="mt-1 text-sm sm:text-base text-[#ECFDF5]/90 max-w-xl font-medium leading-snug">
            Run through sunlit forests or bustling city streets, brave dynamic weather, and solve spoken Star Gate puzzles.
          </p>
        </div>

        {/* Clean Unboxed Stats Line */}
        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-amber-200/90 font-semibold mb-2.5">
          <span className="font-mono-num">Best Score: {stats.highScore}</span>
          <span aria-hidden="true" className="text-emerald-400/70">·</span>
          <span className="font-mono-num">Star Coins: {stats.starCoins}</span>
          <span aria-hidden="true" className="text-emerald-400/70">·</span>
          <span className="font-mono-num">
            Critters: {stats.unlockedCritters.length}/{CRITTER_ROSTER.length}
          </span>
        </div>

        {/* Age Tier Selector (Row 0) */}
        <div className="mb-2">
          <div className="text-xs font-semibold text-emerald-200/85 mb-1">
            Difficulty & Age
          </div>
          <div className="inline-flex flex-wrap gap-1.5 bg-[#091D17]/80 p-1 rounded-2xl border border-emerald-400/20">
            {AGE_OPTIONS.map((opt, idx) => {
              const active = ageTier === opt.id;
              const isFocused = focusRow === 0 && focusCol === idx;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiSelect();
                    setFocusRow(0);
                    setFocusCol(idx);
                    onSelectAgeTier(opt.id);
                  }}
                  className={`tv-focusable min-h-[42px] px-3.5 py-1 rounded-xl text-left flex flex-col justify-center whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-emerald-500 text-slate-950 font-bold shadow-md'
                      : 'text-emerald-50/85 hover:bg-emerald-900/50 font-semibold'
                  } ${isFocused ? 'tv-focused' : ''}`}
                >
                  <span className="text-sm leading-tight">{opt.label}</span>
                  <span
                    className={`text-[11px] leading-tight ${
                      active ? 'text-slate-900/80' : 'text-emerald-200/70'
                    }`}
                  >
                    {opt.sub}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-emerald-100/80 font-medium">
            {DIFFICULTY_PROFILES[ageTier].summary}
          </p>
        </div>

        {/* Learning Track Selector (Row 1) */}
        <div className="mb-2">
          <div className="text-xs font-semibold text-emerald-200/85 mb-1">
            Learning Adventure
          </div>
          <div className="inline-flex flex-wrap gap-1.5 bg-[#091D17]/80 p-1 rounded-2xl border border-emerald-400/20">
            {TRACK_OPTIONS.map((opt, idx) => {
              const active = track === opt.id;
              const isFocused = focusRow === 1 && focusCol === idx;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiSelect();
                    setFocusRow(1);
                    setFocusCol(idx);
                    onSelectTrack(opt.id);
                  }}
                  className={`tv-focusable min-h-[40px] px-4 py-1 rounded-xl text-sm whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 font-bold shadow-md'
                      : 'text-emerald-50/85 hover:bg-emerald-900/50 font-semibold'
                  } ${isFocused ? 'tv-focused' : ''}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* World Scenario Selector (Row 2): Forest Trail vs Metro City */}
        <div className="mb-2">
          <div className="text-xs font-semibold text-emerald-200/85 mb-1">
            World Scenario
          </div>
          <div className="inline-flex flex-wrap gap-1.5 bg-[#091D17]/80 p-1 rounded-2xl border border-emerald-400/20">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiSelect();
                setFocusRow(2);
                setFocusCol(0);
                onSelectScenario('forest');
              }}
              className={`tv-focusable min-h-[42px] px-4 py-1.5 rounded-xl text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                scenario === 'forest'
                  ? 'bg-emerald-400 text-slate-950 font-bold shadow-md'
                  : 'text-emerald-50/85 hover:bg-emerald-900/50 font-semibold'
              } ${focusRow === 2 && focusCol === 0 ? 'tv-focused' : ''}`}
            >
              <TreePine className="w-4 h-4" />
              <span>Woodland Forest</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiSelect();
                setFocusRow(2);
                setFocusCol(1);
                onSelectScenario('city');
              }}
              className={`tv-focusable min-h-[42px] px-4 py-1.5 rounded-xl text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                scenario === 'city'
                  ? 'bg-indigo-400 text-slate-950 font-bold shadow-md'
                  : 'text-emerald-50/85 hover:bg-emerald-900/50 font-semibold'
              } ${focusRow === 2 && focusCol === 1 ? 'tv-focused' : ''}`}
            >
              <Building2 className="w-4 h-4" />
              <span>Metro City</span>
            </button>
          </div>
        </div>

        {/* Play Mode Selector (Row 3): TV/Joystick vs Camera AI Active Motion */}
        <div className="mb-3.5">
          <div className="text-xs font-semibold text-emerald-200/85 mb-1">
            Active Controls
          </div>
          <div className="inline-flex flex-wrap gap-1.5 bg-[#091D17]/80 p-1 rounded-2xl border border-emerald-400/20">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiSelect();
                setFocusRow(3);
                setFocusCol(0);
                onToggleCamera(false);
              }}
              className={`tv-focusable min-h-[42px] px-4 py-1.5 rounded-xl text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                !cameraEnabled
                  ? 'bg-sky-400 text-slate-950 font-bold shadow-md'
                  : 'text-emerald-50/85 hover:bg-emerald-900/50 font-semibold'
              } ${focusRow === 3 && focusCol === 0 ? 'tv-focused' : ''}`}
            >
              <Gamepad2 className="w-4 h-4" />
              <span>TV Remote / Joystick</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiSelect();
                setFocusRow(3);
                setFocusCol(1);
                onToggleCamera(true);
              }}
              className={`tv-focusable min-h-[42px] px-4 py-1.5 rounded-xl text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                cameraEnabled
                  ? 'bg-sky-400 text-slate-950 font-bold shadow-md'
                  : 'text-emerald-50/85 hover:bg-emerald-900/50 font-semibold'
              } ${focusRow === 3 && focusCol === 1 ? 'tv-focused' : ''}`}
            >
              <Camera className="w-4 h-4" />
              <span>Camera AI Body Play</span>
            </button>
          </div>
        </div>

        {/* Primary & Secondary Action Buttons (Row 4) */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            ref={startBtnRef}
            type="button"
            onClick={() => {
              soundEngine.unlock();
              unlockSpeechSynthesis();
              soundEngine.playUiSelect();
              onStartGame();
            }}
            className={`tv-focusable min-h-[52px] px-6 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-lg flex items-center gap-2.5 shadow-lg whitespace-nowrap shrink-0 cursor-pointer ${
              focusRow === 4 && focusCol === 0 ? 'tv-focused' : ''
            }`}
          >
            <Play className="w-5 h-5 fill-slate-950" />
            <span>{scenario === 'city' ? 'Start City Run' : 'Start Forest Run'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiSelect();
              setFocusRow(4);
              setFocusCol(1);
              onOpenDailyMissions();
            }}
            className={`tv-focusable min-h-[52px] px-4 py-2.5 rounded-2xl bg-[#13352B]/90 hover:bg-[#194639] text-emerald-50 border border-emerald-400/30 font-bold text-sm sm:text-base flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
              focusRow === 4 && focusCol === 1 ? 'tv-focused' : ''
            }`}
          >
            <CalendarCheck className="w-5 h-5 text-amber-300" />
            <span>Daily Missions</span>
            {dailyClaimableCount > 0 && (
              <span className="font-mono-num text-xs font-extrabold px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950">
                {dailyClaimableCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiSelect();
              setFocusRow(4);
              setFocusCol(2);
              onOpenStickerBook();
            }}
            className={`tv-focusable min-h-[52px] px-4 py-2.5 rounded-2xl bg-[#13352B]/90 hover:bg-[#194639] text-emerald-50 border border-emerald-400/30 font-bold text-sm sm:text-base flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
              focusRow === 4 && focusCol === 2 ? 'tv-focused' : ''
            }`}
          >
            <BookOpen className="w-5 h-5 text-amber-300" />
            <span>Critter Book</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiSelect();
              setFocusRow(4);
              setFocusCol(3);
              onToggleVoice();
            }}
            className={`tv-focusable min-h-[52px] px-4 py-2.5 rounded-2xl border font-bold text-sm flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
              voiceEnabled
                ? 'bg-emerald-500/90 hover:bg-emerald-400 text-slate-950 border-emerald-300'
                : 'bg-[#13352B]/90 hover:bg-[#194639] text-emerald-100 border-emerald-400/30'
            } ${focusRow === 4 && focusCol === 3 ? 'tv-focused' : ''}`}
          >
            <AudioLines className="w-5 h-5" />
            <span>{voiceEnabled ? 'Read Aloud: On' : 'Read Aloud: Off'}</span>
          </button>

          <button
            type="button"
            aria-label={isMuted ? 'Unmute Sound' : 'Mute Sound'}
            onClick={() => {
              soundEngine.unlock();
              setFocusRow(4);
              setFocusCol(4);
              onToggleMute();
            }}
            className={`tv-focusable min-h-[52px] min-w-[52px] px-4 py-2.5 rounded-2xl bg-[#13352B]/90 hover:bg-[#194639] text-emerald-50 border border-emerald-400/30 flex items-center justify-center cursor-pointer ${
              focusRow === 4 && focusCol === 4 ? 'tv-focused' : ''
            }`}
          >
            {isMuted ? <VolumeX className="w-6 h-6 text-rose-300" /> : <Volume2 className="w-6 h-6 text-emerald-300" />}
          </button>
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="relative z-10 px-6 sm:px-12 lg:px-16 pb-4 pt-2">
        <p className="text-xs sm:text-sm text-emerald-100/75 font-medium">
          Arrows / Joystick Steer · OK / Space Hop · Camera AI: Pump Hands Run, Arms Out Steer, Hands Up Jump · Esc Pause
        </p>
      </div>
    </div>
  );
};
