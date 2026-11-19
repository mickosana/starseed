import React from 'react';
import {
  AudioLines,
  CalendarCheck,
  Camera,
  CameraOff,
  CloudFog,
  CloudRain,
  Coins,
  Gamepad2,
  Heart,
  Pause,
  Star,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ScenarioKind, WeatherKind } from '../game/types';

interface GameHUDProps {
  levelNumber: number;
  levelTitle: string;
  scenario: ScenarioKind;
  weather: WeatherKind;
  hearts: number;
  maxHearts: number;
  berriesCollected: number;
  berriesTotal: number;
  score: number;
  starCoins: number;
  dailyClaimableCount: number;
  progressPct: number;
  actionLabel: string;
  isMuted: boolean;
  voiceEnabled: boolean;
  cameraEnabled: boolean;
  showTouchPad: boolean;
  onToggleMute: () => void;
  onToggleVoice: () => void;
  onToggleCamera: () => void;
  onToggleTouchPad: () => void;
  onOpenDailyMissions: () => void;
  onPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  levelNumber,
  levelTitle,
  scenario,
  weather,
  hearts,
  maxHearts,
  berriesCollected,
  berriesTotal,
  score,
  starCoins,
  dailyClaimableCount,
  progressPct,
  actionLabel,
  isMuted,
  voiceEnabled,
  cameraEnabled,
  showTouchPad,
  onToggleMute,
  onToggleVoice,
  onToggleCamera,
  onToggleTouchPad,
  onOpenDailyMissions,
  onPause,
}) => {
  const weatherDisplay =
    weather === 'rainy'
      ? { label: 'Rainy', Icon: CloudRain, colorClass: 'text-sky-300' }
      : weather === 'misty'
        ? { label: 'Misty', Icon: CloudFog, colorClass: 'text-slate-200' }
        : { label: 'Clear', Icon: Sun, colorClass: 'text-amber-300' };
  const WeatherIcon = weatherDisplay.Icon;

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-3">
        {/* Left Perimeter Cluster */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-5 bg-[#0C241D]/92 border border-emerald-400/25 rounded-2xl px-4 py-2 shadow-md">
          <div className="flex items-center gap-2">
            <span className="font-display font-extrabold text-sm sm:text-base text-amber-300 whitespace-nowrap">
              {scenario === 'city' ? 'City' : 'Forest'} {levelNumber}
            </span>
            <span aria-hidden="true" className="text-emerald-400/50 hidden sm:inline">·</span>
            <span className="text-sm sm:text-base font-semibold text-emerald-50 hidden sm:inline whitespace-nowrap">
              {levelTitle}
            </span>
          </div>

          {/* Hearts */}
          <div className="flex items-center gap-1" aria-label={`Lives: ${hearts} of ${maxHearts}`}>
            {Array.from({ length: maxHearts }).map((_, idx) => {
              const full = idx < hearts;
              return (
                <Heart
                  key={idx}
                  className={`w-5 h-5 sm:w-6 sm:h-6 ${
                    full ? 'fill-rose-500 text-rose-400' : 'fill-slate-800 text-slate-600'
                  }`}
                />
              );
            })}
          </div>

          {/* Star-Berries */}
          <div className="flex items-center gap-1.5 text-amber-300 font-bold text-sm sm:text-base">
            <Star className="w-5 h-5 fill-amber-400 text-amber-300" />
            <span className="font-mono-num">
              {berriesCollected}/{berriesTotal}
            </span>
          </div>

          {/* Live Dynamic Weather */}
          <div
            className={`hidden md:flex items-center gap-1.5 text-sm font-semibold ${weatherDisplay.colorClass}`}
            aria-label={`Weather: ${weatherDisplay.label}`}
          >
            <WeatherIcon className="w-4 h-4" />
            <span>{weatherDisplay.label}</span>
          </div>

          {/* Trail Progress */}
          <div className="hidden lg:flex items-center gap-1.5 text-sm font-semibold text-emerald-200">
            <span>Trail</span>
            <span className="font-mono-num font-bold text-emerald-50">{progressPct}%</span>
          </div>

          {/* Score */}
          <div className="text-sm sm:text-base font-semibold text-emerald-100">
            <span className="text-emerald-300/80 mr-1.5">Score</span>
            <span className="font-mono-num font-bold text-white">{score}</span>
          </div>

          {/* Star Coins */}
          <div className="hidden sm:flex items-center gap-1.5 text-sm sm:text-base font-bold text-amber-300">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="font-mono-num">{starCoins}</span>
          </div>
        </div>

        {/* Right Interactive Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenDailyMissions}
            title="Daily Missions"
            aria-label="Open Daily Missions"
            className="tv-focusable min-h-[46px] min-w-[46px] px-3 rounded-xl bg-[#0C241D]/92 hover:bg-[#13382D] border border-emerald-400/25 text-emerald-100 flex items-center justify-center gap-1.5 text-sm font-semibold cursor-pointer"
          >
            <CalendarCheck className="w-5 h-5 text-amber-300" />
            <span className="hidden lg:inline whitespace-nowrap">Missions</span>
            {dailyClaimableCount > 0 && (
              <span className="font-mono-num text-xs font-extrabold px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950">
                {dailyClaimableCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleCamera}
            title={cameraEnabled ? 'Turn Camera AI Off' : 'Turn Camera AI On'}
            aria-label={cameraEnabled ? 'Turn Camera AI Off' : 'Turn Camera AI On'}
            className={`tv-focusable min-h-[46px] min-w-[46px] px-3 rounded-xl border flex items-center justify-center gap-1.5 text-sm font-semibold cursor-pointer ${
              cameraEnabled
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-[#0C241D]/92 text-emerald-100 border-emerald-400/25 hover:bg-[#13382D]'
            }`}
          >
            {cameraEnabled ? <Camera className="w-5 h-5" /> : <CameraOff className="w-5 h-5" />}
            <span className="hidden lg:inline whitespace-nowrap">
              {cameraEnabled ? 'Cam AI' : 'Camera'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleVoice}
            title={voiceEnabled ? 'Read Aloud On' : 'Read Aloud Off'}
            aria-label={voiceEnabled ? 'Turn Read Aloud Off' : 'Turn Read Aloud On'}
            className={`tv-focusable min-h-[46px] min-w-[46px] px-3 rounded-xl border flex items-center justify-center gap-1.5 text-sm font-semibold cursor-pointer ${
              voiceEnabled
                ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                : 'bg-[#0C241D]/92 text-emerald-100 border-emerald-400/25 hover:bg-[#13382D]'
            }`}
          >
            <AudioLines className="w-5 h-5" />
            <span className="hidden xl:inline whitespace-nowrap">Read</span>
          </button>

          <button
            type="button"
            onClick={onToggleTouchPad}
            title="Toggle Virtual Joystick"
            aria-label="Toggle Virtual Joystick"
            className={`tv-focusable min-h-[46px] min-w-[46px] px-3 rounded-xl border flex items-center justify-center gap-1.5 text-sm font-semibold cursor-pointer ${
              showTouchPad
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-[#0C241D]/92 text-emerald-100 border-emerald-400/25 hover:bg-[#13382D]'
            }`}
          >
            <Gamepad2 className="w-5 h-5" />
            <span className="hidden md:inline whitespace-nowrap">Stick</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
            aria-label={isMuted ? 'Unmute Sound' : 'Mute Sound'}
            className="tv-focusable min-h-[46px] min-w-[46px] rounded-xl bg-[#0C241D]/92 hover:bg-[#13382D] border border-emerald-400/25 text-emerald-100 flex items-center justify-center cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="w-5 h-5 text-rose-300" />
            ) : (
              <Volume2 className="w-5 h-5 text-emerald-300" />
            )}
          </button>

          <button
            type="button"
            onClick={onPause}
            title="Pause Game"
            aria-label="Pause Game"
            className="tv-focusable min-h-[46px] px-3.5 rounded-xl bg-[#0C241D]/92 hover:bg-[#13382D] border border-emerald-400/25 text-emerald-50 font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Pause className="w-5 h-5 text-amber-300" />
            <span className="hidden sm:inline whitespace-nowrap">Pause</span>
          </button>
        </div>
      </div>

      {/* Transient 3D Action Callout */}
      {actionLabel && (
        <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-20 px-5 py-1.5 rounded-2xl bg-[#0C241D]/92 border border-amber-300/60 text-amber-300 font-display font-extrabold text-lg sm:text-xl shadow-lg">
          {actionLabel}
        </div>
      )}
    </>
  );
};
