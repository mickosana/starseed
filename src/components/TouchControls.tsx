import React, { useRef, useState } from 'react';
import { ArrowUp, Hand } from 'lucide-react';

interface TouchControlsProps {
  onSteer: (x: number, y: number) => void;
  onJump: () => void;
  onGrab: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onSteer,
  onJump,
  onGrab,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);

  const maxDist = 42;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) {
      dx = (dx / dist) * maxDist;
      dy = (dy / dist) * maxDist;
    }
    setKnob({ x: dx, y: dy });
    onSteer(dx / maxDist, dy / maxDist);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onSteer(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 sm:p-6">
      {/* Left Virtual Analog Joystick */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          e.preventDefault();
          activePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerId.current === e.pointerId) resetStick();
        }}
        onPointerCancel={resetStick}
        aria-label="Virtual Joystick"
        className="pointer-events-auto relative w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-[#0C241D]/82 border-2 border-emerald-300/40 shadow-xl flex items-center justify-center touch-none select-none cursor-pointer"
      >
        <div
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
          className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-emerald-400 border-4 border-emerald-100 shadow-lg"
        />
      </div>

      {/* Right Action Buttons: GRAB & HOP */}
      <div className="pointer-events-auto flex items-end gap-3">
        <button
          type="button"
          aria-label="Grab Items"
          onPointerDown={(e) => {
            e.preventDefault();
            onGrab();
          }}
          className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-emerald-500/92 active:bg-emerald-400 border-4 border-emerald-200 text-slate-950 font-display font-extrabold text-xs sm:text-sm flex flex-col items-center justify-center gap-0.5 shadow-xl touch-manipulation select-none cursor-pointer transition-transform active:scale-95"
        >
          <Hand className="w-6 h-6" />
          <span>GRAB</span>
        </button>

        <button
          type="button"
          aria-label="Hop Over Obstacles"
          onPointerDown={(e) => {
            e.preventDefault();
            onJump();
          }}
          className="w-22 h-22 sm:w-24 sm:h-24 rounded-full bg-amber-400/95 active:bg-amber-300 border-4 border-amber-100 text-slate-950 font-display font-extrabold text-sm sm:text-base flex flex-col items-center justify-center gap-0.5 shadow-xl touch-manipulation select-none cursor-pointer transition-transform active:scale-95"
        >
          <ArrowUp className="w-7 h-7 stroke-[2.75]" />
          <span>HOP</span>
        </button>
      </div>
    </div>
  );
};
