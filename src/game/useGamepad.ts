import { useEffect, useRef } from 'react';

export type GamepadDirection = 'up' | 'down' | 'left' | 'right';

interface UseGamepadNavigationOptions {
  enabled: boolean;
  onDirection: (dir: GamepadDirection) => void;
  onConfirm: () => void;
  onCancel?: () => void;
  onSecondary?: () => void;
  onShoulder?: () => void;
}

const AXIS_THRESHOLD = 0.55;
const REPEAT_INITIAL_DELAY_MS = 320;
const REPEAT_INTERVAL_MS = 165;

function isButtonPressed(pad: Gamepad, idx: number): boolean {
  const btn = pad.buttons[idx];
  return Boolean(btn && (btn.pressed || btn.value > 0.6));
}

function readSnapshot() {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let confirm = false;
  let cancel = false;
  let secondary = false;
  let shoulder = false;

  if (typeof navigator !== 'undefined' && navigator.getGamepads) {
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (!pad) continue;
      const axX = pad.axes[0] ?? 0;
      const axY = pad.axes[1] ?? 0;

      if (isButtonPressed(pad, 12) || axY < -AXIS_THRESHOLD) up = true;
      if (isButtonPressed(pad, 13) || axY > AXIS_THRESHOLD) down = true;
      if (isButtonPressed(pad, 14) || axX < -AXIS_THRESHOLD) left = true;
      if (isButtonPressed(pad, 15) || axX > AXIS_THRESHOLD) right = true;

      if (isButtonPressed(pad, 0) || isButtonPressed(pad, 9)) confirm = true;
      if (isButtonPressed(pad, 1) || isButtonPressed(pad, 8)) cancel = true;
      if (isButtonPressed(pad, 2) || isButtonPressed(pad, 3)) secondary = true;
      if (isButtonPressed(pad, 4) || isButtonPressed(pad, 5)) shoulder = true;
    }
  }

  return { up, down, left, right, confirm, cancel, secondary, shoulder };
}

/**
 * Polls connected USB/Bluetooth joysticks & TV gamepads cleanly while UI screens/modals are active.
 * Captures an initial snapshot so held buttons from gameplay do not misfire on open.
 */
export function useGamepadNavigation(options: UseGamepadNavigationOptions): void {
  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  useEffect(() => {
    if (!options.enabled) return;

    // Seed with currently held state so entering a modal while holding a button doesn't auto-click
    let prev = readSnapshot();
    const mountTime = performance.now();
    const repeatNextAt: Record<GamepadDirection, number> = {
      up: 0,
      down: 0,
      left: 0,
      right: 0,
    };

    let rafId = 0;

    const tick = (now: number) => {
      const cur = readSnapshot();

      // Ignore brief residual inputs during first 140ms after modal/screen mounts
      if (now - mountTime >= 140) {
        const dirs: GamepadDirection[] = ['up', 'down', 'left', 'right'];
        for (const dir of dirs) {
          const isHeld = cur[dir];
          const wasHeld = prev[dir];
          if (isHeld && !wasHeld) {
            callbacksRef.current.onDirection(dir);
            repeatNextAt[dir] = now + REPEAT_INITIAL_DELAY_MS;
          } else if (isHeld && wasHeld && now >= repeatNextAt[dir]) {
            callbacksRef.current.onDirection(dir);
            repeatNextAt[dir] = now + REPEAT_INTERVAL_MS;
          }
        }

        if (cur.confirm && !prev.confirm) {
          callbacksRef.current.onConfirm();
        } else if (cur.secondary && !prev.secondary) {
          callbacksRef.current.onSecondary?.();
        } else if (cur.shoulder && !prev.shoulder) {
          callbacksRef.current.onShoulder?.();
        } else if (cur.cancel && !prev.cancel) {
          callbacksRef.current.onCancel?.();
        }
      }

      prev = cur;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [options.enabled]);
}
