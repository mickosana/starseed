import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { soundEngine } from '../game/audio';
import { computeBoardMetrics, renderGame, screenToGrid } from '../game/renderer';
import {
  FloatingText,
  GatePuzzle,
  LevelData,
  Particle,
  PlayerState,
} from '../game/types';

export interface HudSnapshot {
  hearts: number;
  maxHearts: number;
  berriesCollected: number;
  berriesTotal: number;
  score: number;
}

export interface GameCanvasHandle {
  stepDirection: (dx: number, dy: number) => void;
  triggerAction: () => void;
  resolvePuzzle: (puzzle: GatePuzzle, firstTry: boolean) => void;
}

interface GameCanvasProps {
  level: LevelData;
  initialScore: number;
  isPaused: boolean;
  hasActivePuzzle: boolean;
  onHudUpdate: (hud: HudSnapshot) => void;
  onOpenPuzzle: (puzzle: GatePuzzle) => void;
  onLevelComplete: (finalScore: number, starsEarned: number, berriesCollected: number, berriesTotal: number) => void;
  onGameOver: (finalScore: number) => void;
  onRequestPause: () => void;
}

const MAX_HEARTS = 3;
const PARTICLE_POOL_SIZE = 160;
const FLOAT_TEXT_POOL_SIZE = 24;

function createParticlePool(): Particle[] {
  return Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 4,
    color: '#FBBF24',
    alpha: 1,
    life: 0,
    maxLife: 0.5,
    kind: 'circle',
    rotation: 0,
    vRot: 0,
  }));
}

function createFloatTextPool(): FloatingText[] {
  return Array.from({ length: FLOAT_TEXT_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vy: -40,
    text: '',
    color: '#FBBF24',
    life: 0,
    maxLife: 0.8,
  }));
}

export const GameCanvas = React.forwardRef<GameCanvasHandle, GameCanvasProps>(
  (
    {
      level,
      initialScore,
      isPaused,
      hasActivePuzzle,
      onHudUpdate,
      onOpenPuzzle,
      onLevelComplete,
      onGameOver,
      onRequestPause,
    },
    ref
  ) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    // Simulation state kept strictly out of React render loop
    const simRef = useRef<{
      level: LevelData;
      player: PlayerState;
      hearts: number;
      score: number;
      combo: number;
      berriesCollected: number;
      particles: Particle[];
      floatingTexts: FloatingText[];
      time: number;
      hitstopTimer: number;
      shakeTimer: number;
      shakeIntensity: number;
      flashTimer: number;
      bouncePadTimers: Record<string, number>;
      gateUnlockTimers: Record<string, number>;
      finished: boolean;
      heldDir: { dx: number; dy: number } | null;
      heldRepeatTimer: number;
      bufferedDir: { dx: number; dy: number } | null;
      pendingPuzzleTarget: { x: number; y: number } | null;
    }>({
      level,
      player: {
        gridX: level.startX,
        gridY: level.startY,
        fromX: level.startX,
        fromY: level.startY,
        renderX: level.startX,
        renderY: level.startY,
        hopProgress: 1,
        isHopping: false,
        hopHeight: 0.38,
        facingX: 1,
        facingY: 0,
        squashX: 1,
        squashY: 1,
        invulnTimer: 0,
        blinkTimer: 0,
        dashCooldown: 0,
        ridingPlatformId: null,
      },
      hearts: MAX_HEARTS,
      score: initialScore,
      combo: 0,
      berriesCollected: 0,
      particles: createParticlePool(),
      floatingTexts: createFloatTextPool(),
      time: 0,
      hitstopTimer: 0,
      shakeTimer: 0,
      shakeIntensity: 0,
      flashTimer: 0,
      bouncePadTimers: {},
      gateUnlockTimers: {},
      finished: false,
      heldDir: null,
      heldRepeatTimer: 0,
      bufferedDir: null,
      pendingPuzzleTarget: null,
    });

    const flagsRef = useRef({
      isPaused,
      hasActivePuzzle,
    });
    flagsRef.current.isPaused = isPaused;
    flagsRef.current.hasActivePuzzle = hasActivePuzzle;

    const callbacksRef = useRef({
      onHudUpdate,
      onOpenPuzzle,
      onLevelComplete,
      onGameOver,
      onRequestPause,
    });
    callbacksRef.current = {
      onHudUpdate,
      onOpenPuzzle,
      onLevelComplete,
      onGameOver,
      onRequestPause,
    };

    // Reset simulation when level changes
    useEffect(() => {
      simRef.current = {
        level,
        player: {
          gridX: level.startX,
          gridY: level.startY,
          fromX: level.startX,
          fromY: level.startY,
          renderX: level.startX,
          renderY: level.startY,
          hopProgress: 1,
          isHopping: false,
          hopHeight: 0.38,
          facingX: 1,
          facingY: 0,
          squashX: 1,
          squashY: 1,
          invulnTimer: 0,
          blinkTimer: 0,
          dashCooldown: 0,
          ridingPlatformId: null,
        },
        hearts: MAX_HEARTS,
        score: initialScore,
        combo: 0,
        berriesCollected: 0,
        particles: createParticlePool(),
        floatingTexts: createFloatTextPool(),
        time: 0,
        hitstopTimer: 0,
        shakeTimer: 0,
        shakeIntensity: 0,
        flashTimer: 0,
        bouncePadTimers: {},
        gateUnlockTimers: {},
        finished: false,
        heldDir: null,
        heldRepeatTimer: 0,
        bufferedDir: null,
        pendingPuzzleTarget: null,
      };
      callbacksRef.current.onHudUpdate({
        hearts: MAX_HEARTS,
        maxHearts: MAX_HEARTS,
        berriesCollected: 0,
        berriesTotal: level.collectibles.length,
        score: initialScore,
      });
    }, [level, initialScore]);

    const spawnBurst = (
      gx: number,
      gy: number,
      count: number,
      colors: string[],
      kind: Particle['kind'] = 'star',
      speedScale: number = 1
    ) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const { tileSize, offsetX, offsetY } = computeBoardMetrics(
        rect.width,
        rect.height,
        simRef.current.level
      );
      const cx = offsetX + (gx + 0.5) * tileSize;
      const cy = offsetY + (gy + 0.5) * tileSize;

      let spawned = 0;
      for (const p of simRef.current.particles) {
        if (p.active) continue;
        const angle = (Math.PI * 2 * spawned) / count + Math.random() * 0.5;
        const speed = (40 + Math.random() * 110) * speedScale;
        p.active = true;
        p.x = cx;
        p.y = cy;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed - 30;
        p.size = Math.max(3.5, tileSize * (0.09 + Math.random() * 0.06));
        p.color = colors[spawned % colors.length];
        p.alpha = 1;
        p.life = 0.45 + Math.random() * 0.3;
        p.maxLife = p.life;
        p.kind = kind;
        p.rotation = Math.random() * Math.PI * 2;
        p.vRot = (Math.random() - 0.5) * 10;
        spawned++;
        if (spawned >= count) break;
      }
    };

    const spawnPopupText = (gx: number, gy: number, text: string, color: string) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const { tileSize, offsetX, offsetY } = computeBoardMetrics(
        rect.width,
        rect.height,
        simRef.current.level
      );
      const cx = offsetX + (gx + 0.5) * tileSize;
      const cy = offsetY + (gy + 0.25) * tileSize;

      for (const ft of simRef.current.floatingTexts) {
        if (ft.active) continue;
        ft.active = true;
        ft.x = cx;
        ft.y = cy;
        ft.vy = -42;
        ft.text = text;
        ft.color = color;
        ft.life = 0.85;
        ft.maxLife = 0.85;
        break;
      }
    };

    const isTileSafeToStep = (x: number, y: number): boolean => {
      const lvl = simRef.current.level;
      if (x < 0 || y < 0 || x >= lvl.cols || y >= lvl.rows) return false;
      const tile = lvl.tiles[y][x];
      if (tile === 'bush') return false;
      if (tile === 'water') {
        // Check if moving lily pad covers this tile right now
        return lvl.platforms.some((p) => p.y === y && Math.abs(p.x - x) < 0.65);
      }
      return true;
    };

    const attemptStep = (dx: number, dy: number) => {
      const sim = simRef.current;
      if (sim.finished || flagsRef.current.isPaused || flagsRef.current.hasActivePuzzle) return;

      const { player, level: lvl } = sim;
      player.facingX = dx;
      player.facingY = dy;

      if (player.isHopping) {
        sim.bufferedDir = { dx, dy };
        return;
      }

      const targetX = player.gridX + dx;
      const targetY = player.gridY + dy;

      if (targetX < 0 || targetY < 0 || targetX >= lvl.cols || targetY >= lvl.rows) {
        player.squashX = 0.88;
        player.squashY = 1.12;
        return;
      }

      const tile = lvl.tiles[targetY][targetX];

      // Check Gate or Bonus Chest puzzle trigger
      if (tile === 'gate' || tile === 'chest') {
        const puzzle = lvl.puzzles[`${targetX},${targetY}`];
        if (puzzle) {
          sim.pendingPuzzleTarget = { x: targetX, y: targetY };
          soundEngine.playUiSelect();
          callbacksRef.current.onOpenPuzzle(puzzle);
          return;
        }
      }

      if (!isTileSafeToStep(targetX, targetY)) {
        // Gentle bump feedback on bush or water edge
        player.squashX = 1.15;
        player.squashY = 0.86;
        return;
      }

      // Check if riding a platform on destination
      const destPlatform =
        tile === 'water'
          ? lvl.platforms.find((p) => p.y === targetY && Math.abs(p.x - targetX) < 0.65)
          : undefined;

      player.fromX = player.renderX;
      player.fromY = player.renderY;
      player.gridX = destPlatform ? Math.round(destPlatform.x) : targetX;
      player.gridY = targetY;
      player.ridingPlatformId = destPlatform ? destPlatform.id : null;
      player.isHopping = true;
      player.hopProgress = 0;
      player.hopHeight = 0.38;
      player.squashX = 0.82;
      player.squashY = 1.24;

      soundEngine.playHop();
      spawnBurst(player.fromX, player.fromY + 0.15, 4, ['#ECFDF5', '#D1FAE5'], 'circle', 0.45);
    };

    const handleLanding = () => {
      const sim = simRef.current;
      const { player, level: lvl } = sim;

      player.squashX = 1.24;
      player.squashY = 0.78;

      const tile = lvl.tiles[player.gridY][player.gridX];

      // Bouncy Mushroom pad: spring 2 tiles forward if safe!
      if (tile === 'bounce') {
        const key = `${player.gridX},${player.gridY}`;
        sim.bouncePadTimers[key] = 0.3;
        soundEngine.playBounce();
        spawnBurst(player.gridX, player.gridY, 10, ['#FB7185', '#FBBF24', '#FFFDF7'], 'star', 0.9);

        const twoX = player.gridX + player.facingX * 2;
        const twoY = player.gridY + player.facingY * 2;
        if (
          twoX >= 0 &&
          twoY >= 0 &&
          twoX < lvl.cols &&
          twoY < lvl.rows &&
          isTileSafeToStep(twoX, twoY) &&
          lvl.tiles[twoY][twoX] !== 'gate' &&
          lvl.tiles[twoY][twoX] !== 'chest'
        ) {
          player.fromX = player.gridX;
          player.fromY = player.gridY;
          player.gridX = twoX;
          player.gridY = twoY;
          player.isHopping = true;
          player.hopProgress = 0;
          player.hopHeight = 0.85;
          player.squashX = 0.75;
          player.squashY = 1.32;
          return;
        }
      }

      // Collectibles check
      let collectedNow = false;
      for (const item of lvl.collectibles) {
        if (!item.collected && item.x === player.gridX && item.y === player.gridY) {
          item.collected = true;
          collectedNow = true;
          sim.berriesCollected++;
          sim.combo++;
          const pts = 50 + Math.min(50, (sim.combo - 1) * 10);
          sim.score += pts;
          soundEngine.playCollect(sim.combo - 1);
          spawnBurst(item.x, item.y, 12, ['#FBBF24', '#FEF08A', '#34D399'], 'star', 1);
          spawnPopupText(item.x, item.y, `+${pts}`, '#FDE047');
        }
      }

      if (collectedNow) {
        callbacksRef.current.onHudUpdate({
          hearts: sim.hearts,
          maxHearts: MAX_HEARTS,
          berriesCollected: sim.berriesCollected,
          berriesTotal: lvl.collectibles.length,
          score: sim.score,
        });
      }

      // Goal Nest reached -> Rescue Baby Critter!
      if (player.gridX === lvl.goalX && player.gridY === lvl.goalY && !sim.finished) {
        sim.finished = true;
        const heartBonus = sim.hearts * 100;
        sim.score += 250 + heartBonus;
        soundEngine.playLevelWin();
        spawnBurst(
          lvl.goalX,
          lvl.goalY,
          28,
          ['#FBBF24', '#34D399', '#FB7185', '#38BDF8', '#A78BFA'],
          'confetti',
          1.45
        );
        callbacksRef.current.onHudUpdate({
          hearts: sim.hearts,
          maxHearts: MAX_HEARTS,
          berriesCollected: sim.berriesCollected,
          berriesTotal: lvl.collectibles.length,
          score: sim.score,
        });

        const berryRatio =
          lvl.collectibles.length > 0 ? sim.berriesCollected / lvl.collectibles.length : 1;
        let starsEarned = 1;
        if (berryRatio >= 0.65 && sim.hearts >= 2) starsEarned = 2;
        if (berryRatio >= 0.99 && sim.hearts === MAX_HEARTS) starsEarned = 3;

        setTimeout(() => {
          callbacksRef.current.onLevelComplete(
            sim.score,
            starsEarned,
            sim.berriesCollected,
            lvl.collectibles.length
          );
        }, 620);
      }
    };

    useImperativeHandle(ref, () => ({
      stepDirection: (dx: number, dy: number) => {
        soundEngine.unlock();
        attemptStep(dx, dy);
      },
      triggerAction: () => {
        soundEngine.unlock();
        const { player } = simRef.current;
        attemptStep(player.facingX || 1, player.facingY || 0);
      },
      resolvePuzzle: (puzzle: GatePuzzle, firstTry: boolean) => {
        const sim = simRef.current;
        const { targetTileX, targetTileY, isBonusChest } = puzzle;
        sim.level.tiles[targetTileY][targetTileX] = 'path';
        delete sim.level.puzzles[`${targetTileX},${targetTileY}`];

        const bonus = isBonusChest ? (firstTry ? 250 : 150) : firstTry ? 175 : 100;
        sim.score += bonus;
        soundEngine.playGateOpen();
        spawnBurst(
          targetTileX,
          targetTileY,
          18,
          ['#FBBF24', '#34D399', '#38BDF8', '#FFFBEB'],
          'star',
          1.2
        );
        spawnPopupText(targetTileX, targetTileY, `+${bonus}`, '#6EE7B7');

        callbacksRef.current.onHudUpdate({
          hearts: sim.hearts,
          maxHearts: MAX_HEARTS,
          berriesCollected: sim.berriesCollected,
          berriesTotal: sim.level.collectibles.length,
          score: sim.score,
        });

        // Smoothly hop Pip onto the newly opened tile
        const { player } = sim;
        const dx = Math.sign(targetTileX - player.gridX);
        const dy = Math.sign(targetTileY - player.gridY);
        if (Math.abs(targetTileX - player.gridX) + Math.abs(targetTileY - player.gridY) === 1) {
          player.facingX = dx;
          player.facingY = dy;
          player.fromX = player.renderX;
          player.fromY = player.renderY;
          player.gridX = targetTileX;
          player.gridY = targetTileY;
          player.isHopping = true;
          player.hopProgress = 0;
          player.hopHeight = 0.42;
        }
        sim.pendingPuzzleTarget = null;
      },
    }));

    // Keyboard & Android TV Remote D-Pad Input Handling
    useEffect(() => {
      const mapDir = (key: string): { dx: number; dy: number } | null => {
        if (key === 'ArrowUp' || key === 'w' || key === 'W') return { dx: 0, dy: -1 };
        if (key === 'ArrowDown' || key === 's' || key === 'S') return { dx: 0, dy: 1 };
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') return { dx: -1, dy: 0 };
        if (key === 'ArrowRight' || key === 'd' || key === 'D') return { dx: 1, dy: 0 };
        return null;
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (flagsRef.current.isPaused || flagsRef.current.hasActivePuzzle) return;

        if (e.key === 'Escape' || e.key === 'Backspace') {
          e.preventDefault();
          soundEngine.playUiSelect();
          callbacksRef.current.onRequestPause();
          return;
        }

        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          soundEngine.unlock();
          const { player } = simRef.current;
          attemptStep(player.facingX || 1, player.facingY || 0);
          return;
        }

        const dir = mapDir(e.key);
        if (dir) {
          e.preventDefault();
          soundEngine.unlock();
          if (!e.repeat) {
            simRef.current.heldDir = dir;
            simRef.current.heldRepeatTimer = 0.19;
            attemptStep(dir.dx, dir.dy);
          }
        }
      };

      const onKeyUp = (e: KeyboardEvent) => {
        const dir = mapDir(e.key);
        if (dir && simRef.current.heldDir) {
          if (simRef.current.heldDir.dx === dir.dx && simRef.current.heldDir.dy === dir.dy) {
            simRef.current.heldDir = null;
          }
        }
      };

      const onBlur = () => {
        simRef.current.heldDir = null;
        simRef.current.bufferedDir = null;
      };

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);
      return () => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
      };
    });

    // Tablet Touch Swipe & Tap-to-Hop on Canvas
    const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (flagsRef.current.isPaused || flagsRef.current.hasActivePuzzle) return;
      soundEngine.unlock();
      pointerStartRef.current = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (flagsRef.current.isPaused || flagsRef.current.hasActivePuzzle) return;
      const start = pointerStartRef.current;
      pointerStartRef.current = null;
      if (!start || !canvasRef.current) return;

      const dxPx = e.clientX - start.x;
      const dyPx = e.clientY - start.y;
      const dist = Math.hypot(dxPx, dyPx);

      // Swipe gesture
      if (dist >= 26) {
        if (Math.abs(dxPx) > Math.abs(dyPx)) {
          attemptStep(dxPx > 0 ? 1 : -1, 0);
        } else {
          attemptStep(0, dyPx > 0 ? 1 : -1);
        }
        return;
      }

      // Tap directly on tile -> step 1 tile toward tapped grid position
      const gridHit = screenToGrid(e.clientX, e.clientY, canvasRef.current, simRef.current.level);
      if (!gridHit) return;

      const { player } = simRef.current;
      const dgx = gridHit.gx - player.gridX;
      const dgy = gridHit.gy - player.gridY;
      if (dgx === 0 && dgy === 0) return;

      if (Math.abs(dgx) >= Math.abs(dgy)) {
        attemptStep(Math.sign(dgx), 0);
      } else {
        attemptStep(0, Math.sign(dgy));
      }
    };

    // Main 60fps requestAnimationFrame Game Loop
    useEffect(() => {
      let rafId = 0;
      let lastTs = performance.now();

      const loop = (now: number) => {
        const rawDt = (now - lastTs) / 1000;
        lastTs = now;
        const dt = Math.min(Math.max(rawDt, 0), 0.05);

        const canvas = canvasRef.current;
        if (canvas) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const rect = canvas.getBoundingClientRect();
          const targetW = Math.max(1, Math.floor(rect.width * dpr));
          const targetH = Math.max(1, Math.floor(rect.height * dpr));
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const sim = simRef.current;
          const pausedOrModal = flagsRef.current.isPaused || flagsRef.current.hasActivePuzzle;

          if (!pausedOrModal) {
            if (sim.hitstopTimer > 0) {
              sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
            } else {
              sim.time += dt;

              // Update timers
              if (sim.shakeTimer > 0) sim.shakeTimer = Math.max(0, sim.shakeTimer - dt);
              if (sim.flashTimer > 0) sim.flashTimer = Math.max(0, sim.flashTimer - dt);

              for (const k of Object.keys(sim.bouncePadTimers)) {
                sim.bouncePadTimers[k] -= dt;
                if (sim.bouncePadTimers[k] <= 0) delete sim.bouncePadTimers[k];
              }

              // Update moving lily pads
              for (const plat of sim.level.platforms) {
                const prevX = plat.x;
                plat.x += plat.dir * plat.speed * dt;
                if (plat.x >= plat.maxX) {
                  plat.x = plat.maxX;
                  plat.dir = -1;
                } else if (plat.x <= plat.minX) {
                  plat.x = plat.minX;
                  plat.dir = 1;
                }

                // Carry player if riding
                if (sim.player.ridingPlatformId === plat.id && !sim.player.isHopping) {
                  const delta = plat.x - prevX;
                  sim.player.renderX += delta;
                  sim.player.gridX = Math.round(sim.player.renderX);
                }
              }

              // Update patrolling Hazards with telegraph windup
              for (const h of sim.level.hazards) {
                h.stepTimer += dt;
                h.telegraphRatio = Math.min(1, h.stepTimer / h.stepInterval);

                if (h.stepTimer >= h.stepInterval) {
                  h.stepTimer = 0;
                  h.telegraphRatio = 0;
                  const targetWp = h.waypoints[h.waypointIndex];
                  const dx = Math.sign(targetWp.x - h.x);
                  const dy = Math.sign(targetWp.y - h.y);
                  h.x += dx;
                  h.y += dy;
                  h.facingX = dx || h.facingX;
                  h.facingY = dy || h.facingY;

                  if (h.x === targetWp.x && h.y === targetWp.y) {
                    h.waypointIndex = (h.waypointIndex + 1) % h.waypoints.length;
                  }
                }

                // Smoothly glide hazard visual coordinate
                h.renderX += (h.x - h.renderX) * Math.min(1, dt * 14);
                h.renderY += (h.y - h.renderY) * Math.min(1, dt * 14);
              }

              // Update Player
              const p = sim.player;
              p.blinkTimer = (p.blinkTimer + dt) % 3.8;
              if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

              // Spring squash & stretch back to (1,1)
              p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
              p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

              if (p.isHopping) {
                p.hopProgress = Math.min(1, p.hopProgress + dt * 7.2);
                const ease = 1 - Math.pow(1 - p.hopProgress, 2);
                p.renderX = p.fromX + (p.gridX - p.fromX) * ease;
                p.renderY = p.fromY + (p.gridY - p.fromY) * ease;

                if (p.hopProgress >= 1) {
                  p.isHopping = false;
                  p.renderX = p.gridX;
                  p.renderY = p.gridY;
                  handleLanding();

                  if (!p.isHopping && sim.bufferedDir) {
                    const next = sim.bufferedDir;
                    sim.bufferedDir = null;
                    attemptStep(next.dx, next.dy);
                  }
                }
              } else if (sim.heldDir && !sim.finished) {
                sim.heldRepeatTimer -= dt;
                if (sim.heldRepeatTimer <= 0) {
                  sim.heldRepeatTimer = 0.175;
                  attemptStep(sim.heldDir.dx, sim.heldDir.dy);
                }
              }

              // Hazard collision check
              if (!sim.finished && p.invulnTimer <= 0) {
                for (const h of sim.level.hazards) {
                  const dist = Math.hypot(p.renderX - h.renderX, p.renderY - h.renderY);
                  if (dist < 0.52) {
                    sim.hearts = Math.max(0, sim.hearts - 1);
                    sim.combo = 0;
                    p.invulnTimer = 1.6;
                    p.squashX = 1.38;
                    p.squashY = 0.65;
                    sim.hitstopTimer = 0.045;
                    sim.shakeTimer = 0.25;
                    sim.shakeIntensity = 9;
                    sim.flashTimer = 0.22;

                    soundEngine.playBump();
                    spawnBurst(p.renderX, p.renderY, 10, ['#FB7185', '#FDA4AF', '#FFF1F2'], 'circle', 0.95);
                    spawnPopupText(p.renderX, p.renderY, 'OOPS!', '#FB7185');

                    callbacksRef.current.onHudUpdate({
                      hearts: sim.hearts,
                      maxHearts: MAX_HEARTS,
                      berriesCollected: sim.berriesCollected,
                      berriesTotal: sim.level.collectibles.length,
                      score: sim.score,
                    });

                    if (sim.hearts <= 0) {
                      sim.finished = true;
                      setTimeout(() => {
                        callbacksRef.current.onGameOver(sim.score);
                      }, 450);
                    }
                    break;
                  }
                }
              }
            }
          }

          // Always animate pooled particles & floating texts smoothly
          for (const pt of sim.particles) {
            if (!pt.active) continue;
            pt.life -= dt;
            if (pt.life <= 0) {
              pt.active = false;
              continue;
            }
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vy += 140 * dt;
            pt.rotation += pt.vRot * dt;
            pt.alpha = pt.life / pt.maxLife;
          }

          for (const ft of sim.floatingTexts) {
            if (!ft.active) continue;
            ft.life -= dt;
            if (ft.life <= 0) {
              ft.active = false;
              continue;
            }
            ft.y += ft.vy * dt;
          }

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.scale(dpr, dpr);
            renderGame(ctx, rect.width, rect.height, {
              level: sim.level,
              player: sim.player,
              particles: sim.particles,
              floatingTexts: sim.floatingTexts,
              time: sim.time,
              shakeTimer: sim.shakeTimer,
              shakeIntensity: sim.shakeIntensity,
              flashTimer: sim.flashTimer,
              bouncePadTimers: sim.bouncePadTimers,
              gateUnlockTimers: sim.gateUnlockTimers,
            });
            ctx.restore();
          }
        }

        rafId = requestAnimationFrame(loop);
      };

      rafId = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(rafId);
    }, []);

    return (
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="block w-full h-full touch-none cursor-pointer"
      />
    );
  }
);
