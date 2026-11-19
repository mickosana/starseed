import {
  FloatingText,
  LevelData,
  Particle,
  PlayerState,
} from './types';

export interface RenderContextState {
  level: LevelData;
  player: PlayerState;
  particles: Particle[];
  floatingTexts: FloatingText[];
  time: number;
  shakeTimer: number;
  shakeIntensity: number;
  flashTimer: number;
  bouncePadTimers: Record<string, number>;
  gateUnlockTimers: Record<string, number>;
}

export interface BoardMetrics {
  tileSize: number;
  offsetX: number;
  offsetY: number;
}

export function computeBoardMetrics(
  width: number,
  height: number,
  level: LevelData
): BoardMetrics {
  const topReserve = Math.max(76, height * 0.11);
  const bottomReserve = Math.max(24, height * 0.05);
  const sideReserve = Math.max(24, width * 0.04);

  const availW = Math.max(240, width - sideReserve * 2);
  const availH = Math.max(200, height - topReserve - bottomReserve);

  const tileSize = Math.floor(Math.min(availW / level.cols, availH / level.rows));
  const boardW = tileSize * level.cols;
  const boardH = tileSize * level.rows;

  const offsetX = Math.floor((width - boardW) / 2);
  const offsetY = Math.floor(topReserve + (availH - boardH) / 2);

  return { tileSize, offsetX, offsetY };
}

export function screenToGrid(
  clientX: number,
  clientY: number,
  canvas: HTMLCanvasElement,
  level: LevelData
): { gx: number; gy: number } | null {
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const { tileSize, offsetX, offsetY } = computeBoardMetrics(rect.width, rect.height, level);
  const gx = Math.floor((x - offsetX) / tileSize);
  const gy = Math.floor((y - offsetY) / tileSize);
  if (gx < 0 || gy < 0 || gx >= level.cols || gy >= level.rows) {
    return null;
  }
  return { gx, gy };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number = 5
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: RenderContextState
): void {
  const { level, player, particles, floatingTexts, time } = state;
  const { biome } = level;

  ctx.save();

  // Background gradient sky/lagoon
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, biome.skyBg);
  bgGrad.addColorStop(1, '#081814');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient background glow behind island
  const glowGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.54,
    20,
    width * 0.5,
    height * 0.54,
    Math.max(width, height) * 0.55
  );
  glowGrad.addColorStop(0, 'rgba(52, 211, 153, 0.14)');
  glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, width, height);

  // Decaying camera shake
  if (state.shakeTimer > 0) {
    const mag = state.shakeIntensity * (state.shakeTimer / 0.25);
    const sx = (Math.random() * 2 - 1) * mag;
    const sy = (Math.random() * 2 - 1) * mag;
    ctx.translate(sx, sy);
  }

  const { tileSize, offsetX, offsetY } = computeBoardMetrics(width, height, level);
  const boardW = tileSize * level.cols;
  const boardH = tileSize * level.rows;

  // Island drop shadow frame
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  drawRoundedRect(ctx, offsetX - 8, offsetY + 10, boardW + 16, boardH + 14, 24);
  ctx.fill();

  // Outer island earthen rim
  ctx.fillStyle = biome.grassEdge;
  drawRoundedRect(ctx, offsetX - 6, offsetY - 4, boardW + 12, boardH + 12, 20);
  ctx.fill();

  // Draw tiles
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      const tile = level.tiles[y][x];
      const px = offsetX + x * tileSize;
      const py = offsetY + y * tileSize;

      if (tile === 'water') {
        ctx.fillStyle = biome.waterDeep;
        ctx.fillRect(px, py, tileSize + 0.5, tileSize + 0.5);

        // Animated shimmer wave
        const wave = Math.sin(time * 2.4 + x * 0.9 + y * 0.6);
        ctx.strokeStyle = biome.waterLight;
        ctx.globalAlpha = 0.28 + wave * 0.12;
        ctx.lineWidth = Math.max(2, tileSize * 0.05);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px + tileSize * 0.22, py + tileSize * (0.45 + wave * 0.06));
        ctx.quadraticCurveTo(
          px + tileSize * 0.5,
          py + tileSize * (0.35 - wave * 0.06),
          px + tileSize * 0.78,
          py + tileSize * (0.45 + wave * 0.06)
        );
        ctx.stroke();
        ctx.globalAlpha = 1;
        continue;
      }

      // Base grass tile (subtle checkerboard)
      const isAlt = (x + y) % 2 === 0;
      ctx.fillStyle = isAlt ? biome.grassMain : biome.grassAlt;
      ctx.fillRect(px, py, tileSize + 0.5, tileSize + 0.5);

      // Tiny meadow flower or grass blade accent on open grass
      if (tile === 'grass' && (x * 7 + y * 13) % 5 === 0) {
        const sway = Math.sin(time * 2 + x + y) * tileSize * 0.03;
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(px + tileSize * 0.72 + sway, py + tileSize * 0.28, tileSize * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }

      if (tile === 'path' || tile === 'goal') {
        ctx.fillStyle = biome.pathBorder;
        drawRoundedRect(
          ctx,
          px + tileSize * 0.08,
          py + tileSize * 0.1,
          tileSize * 0.84,
          tileSize * 0.84,
          tileSize * 0.22
        );
        ctx.fill();

        ctx.fillStyle = biome.pathMain;
        drawRoundedRect(
          ctx,
          px + tileSize * 0.1,
          py + tileSize * 0.08,
          tileSize * 0.8,
          tileSize * 0.78,
          tileSize * 0.2
        );
        ctx.fill();
      } else if (tile === 'stone') {
        // Water underneath stepping stone
        ctx.fillStyle = biome.waterDeep;
        ctx.fillRect(px, py, tileSize + 0.5, tileSize + 0.5);

        // Foam ring
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(
          px + tileSize * 0.5,
          py + tileSize * 0.54,
          tileSize * 0.39,
          tileSize * 0.34,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();

        // Stone shadow & top
        ctx.fillStyle = '#64748B';
        ctx.beginPath();
        ctx.ellipse(
          px + tileSize * 0.5,
          py + tileSize * 0.55,
          tileSize * 0.34,
          tileSize * 0.29,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.ellipse(
          px + tileSize * 0.5,
          py + tileSize * 0.49,
          tileSize * 0.33,
          tileSize * 0.27,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else if (tile === 'bridge') {
        ctx.fillStyle = biome.waterDeep;
        ctx.fillRect(px, py, tileSize + 0.5, tileSize + 0.5);

        // Wooden planks
        ctx.fillStyle = '#78350F';
        drawRoundedRect(
          ctx,
          px + tileSize * 0.04,
          py + tileSize * 0.16,
          tileSize * 0.92,
          tileSize * 0.72,
          6
        );
        ctx.fill();

        for (let p = 0; p < 3; p++) {
          ctx.fillStyle = p % 2 === 0 ? '#D97706' : '#B45309';
          drawRoundedRect(
            ctx,
            px + tileSize * (0.09 + p * 0.29),
            py + tileSize * 0.2,
            tileSize * 0.24,
            tileSize * 0.62,
            4
          );
          ctx.fill();
        }
      } else if (tile === 'bush') {
        // Cozy round hedge bush
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.ellipse(
          px + tileSize * 0.5,
          py + tileSize * 0.78,
          tileSize * 0.38,
          tileSize * 0.16,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = biome.bushMain;
        ctx.beginPath();
        ctx.arc(px + tileSize * 0.5, py + tileSize * 0.52, tileSize * 0.37, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = biome.bushHighlight;
        ctx.beginPath();
        ctx.arc(px + tileSize * 0.42, py + tileSize * 0.42, tileSize * 0.24, 0, Math.PI * 2);
        ctx.fill();

        // Tiny berry dot on some bushes
        if ((x + y) % 3 === 0) {
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.arc(px + tileSize * 0.6, py + tileSize * 0.56, tileSize * 0.06, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (tile === 'bounce') {
        const key = `${x},${y}`;
        const bounceAnim = state.bouncePadTimers[key] ?? 0;
        const squish = bounceAnim > 0 ? Math.sin(bounceAnim * 24) * 0.15 : 0;
        const scaleX = 1 + squish;
        const scaleY = 1 - squish;

        ctx.save();
        ctx.translate(px + tileSize * 0.5, py + tileSize * 0.72);
        ctx.scale(scaleX, scaleY);

        // Mushroom stem
        ctx.fillStyle = '#FEF3C7';
        drawRoundedRect(ctx, -tileSize * 0.15, -tileSize * 0.24, tileSize * 0.3, tileSize * 0.28, 6);
        ctx.fill();

        // Coral pink cap
        ctx.fillStyle = '#F43F5E';
        ctx.beginPath();
        ctx.ellipse(0, -tileSize * 0.28, tileSize * 0.36, tileSize * 0.22, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();

        // White spots
        ctx.fillStyle = '#FFFDF7';
        ctx.beginPath();
        ctx.arc(-tileSize * 0.14, -tileSize * 0.34, tileSize * 0.06, 0, Math.PI * 2);
        ctx.arc(tileSize * 0.12, -tileSize * 0.36, tileSize * 0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (tile === 'gate') {
        // Stone floor under gate
        ctx.fillStyle = biome.pathMain;
        drawRoundedRect(
          ctx,
          px + tileSize * 0.1,
          py + tileSize * 0.1,
          tileSize * 0.8,
          tileSize * 0.8,
          10
        );
        ctx.fill();

        // Wooden arch & golden lock
        ctx.fillStyle = '#78350F';
        drawRoundedRect(
          ctx,
          px + tileSize * 0.14,
          py + tileSize * 0.14,
          tileSize * 0.72,
          tileSize * 0.72,
          12
        );
        ctx.fill();

        ctx.fillStyle = '#B45309';
        drawRoundedRect(
          ctx,
          px + tileSize * 0.2,
          py + tileSize * 0.2,
          tileSize * 0.6,
          tileSize * 0.6,
          8
        );
        ctx.fill();

        const pulse = 1 + Math.sin(time * 4) * 0.07;
        ctx.save();
        ctx.translate(px + tileSize * 0.5, py + tileSize * 0.5);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#FBBF24';
        drawStar(ctx, 0, 0, tileSize * 0.22, tileSize * 0.1, 5);
        ctx.fill();
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (tile === 'chest') {
        const bob = Math.sin(time * 3 + x) * tileSize * 0.025;
        // Golden Puzzle Chest
        ctx.fillStyle = '#92400E';
        drawRoundedRect(
          ctx,
          px + tileSize * 0.2,
          py + tileSize * 0.3 + bob,
          tileSize * 0.6,
          tileSize * 0.48,
          8
        );
        ctx.fill();

        ctx.fillStyle = '#F59E0B';
        drawRoundedRect(
          ctx,
          px + tileSize * 0.2,
          py + tileSize * 0.28 + bob,
          tileSize * 0.6,
          tileSize * 0.2,
          6
        );
        ctx.fill();

        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(px + tileSize * 0.5, py + tileSize * 0.48 + bob, tileSize * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Moving Lily Pad platforms
  for (const plat of level.platforms) {
    const px = offsetX + plat.x * tileSize;
    const py = offsetY + plat.y * tileSize;
    const bob = Math.sin(time * 3.5) * 2;

    // Ripple
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(
      px + tileSize * 0.5,
      py + tileSize * 0.52 + bob,
      tileSize * 0.43,
      tileSize * 0.36,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();

    // Lily pad body
    ctx.fillStyle = '#15803D';
    ctx.beginPath();
    ctx.arc(px + tileSize * 0.5, py + tileSize * 0.53 + bob, tileSize * 0.37, 0.2, Math.PI * 2 - 0.2);
    ctx.lineTo(px + tileSize * 0.5, py + tileSize * 0.53 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.arc(px + tileSize * 0.5, py + tileSize * 0.49 + bob, tileSize * 0.35, 0.22, Math.PI * 2 - 0.22);
    ctx.lineTo(px + tileSize * 0.5, py + tileSize * 0.49 + bob);
    ctx.closePath();
    ctx.fill();

    // Tiny pink lotus flower
    ctx.fillStyle = '#F472B6';
    ctx.beginPath();
    ctx.arc(px + tileSize * 0.38, py + tileSize * 0.42 + bob, tileSize * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw Collectibles (Star-Berries)
  for (const item of level.collectibles) {
    if (item.collected) continue;
    const cx = offsetX + (item.x + 0.5) * tileSize;
    const cy =
      offsetY + (item.y + 0.48) * tileSize + Math.sin(time * 3.6 + item.bobPhase) * tileSize * 0.06;

    // Soft halo
    ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.beginPath();
    ctx.arc(cx, cy, tileSize * 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FBBF24';
    drawStar(ctx, cx, cy, tileSize * 0.23, tileSize * 0.11, 5);
    ctx.fill();

    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = Math.max(1.5, tileSize * 0.035);
    ctx.stroke();

    // Sparkle highlight
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(cx - tileSize * 0.06, cy - tileSize * 0.06, tileSize * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw Goal Nest & Baby Critter waiting to be rescued!
  {
    const gx = offsetX + (level.goalX + 0.5) * tileSize;
    const gy = offsetY + (level.goalY + 0.52) * tileSize;
    const bounce = Math.abs(Math.sin(time * 3.2)) * tileSize * 0.09;

    // Cozy leaf nest ring
    ctx.fillStyle = '#65A30D';
    ctx.beginPath();
    ctx.ellipse(gx, gy + tileSize * 0.18, tileSize * 0.38, tileSize * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#A3E635';
    ctx.beginPath();
    ctx.ellipse(gx, gy + tileSize * 0.15, tileSize * 0.31, tileSize * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Baby Critter character
    ctx.save();
    ctx.translate(gx, gy - bounce);

    // Ears
    ctx.fillStyle = level.critter.color;
    ctx.beginPath();
    ctx.arc(-tileSize * 0.16, -tileSize * 0.2, tileSize * 0.1, 0, Math.PI * 2);
    ctx.arc(tileSize * 0.16, -tileSize * 0.2, tileSize * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Body/head
    ctx.beginPath();
    ctx.arc(0, 0, tileSize * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Belly/face patch
    ctx.fillStyle = level.critter.accentColor;
    ctx.beginPath();
    ctx.ellipse(0, tileSize * 0.06, tileSize * 0.16, tileSize * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(-tileSize * 0.08, -tileSize * 0.03, tileSize * 0.036, 0, Math.PI * 2);
    ctx.arc(tileSize * 0.08, -tileSize * 0.03, tileSize * 0.036, 0, Math.PI * 2);
    ctx.fill();

    // Floating heart above critter
    const heartBob = Math.sin(time * 4) * tileSize * 0.04;
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(-tileSize * 0.045, -tileSize * 0.4 + heartBob, tileSize * 0.055, 0, Math.PI * 2);
    ctx.arc(tileSize * 0.045, -tileSize * 0.4 + heartBob, tileSize * 0.055, 0, Math.PI * 2);
    ctx.lineTo(0, -tileSize * 0.3 + heartBob);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // Draw Hazards (Sleepy Beetles & Tidepool Crabs) with Telegraph Next-Tile Cues
  for (const h of level.hazards) {
    const nextWp = h.waypoints[h.waypointIndex];
    const dirX = Math.sign(nextWp.x - h.x);
    const dirY = Math.sign(nextWp.y - h.y);

    // Windup telegraph on the target tile when enemy is about to step
    if (h.telegraphRatio > 0.35 && (dirX !== 0 || dirY !== 0)) {
      const tx = offsetX + (h.x + dirX + 0.5) * tileSize;
      const ty = offsetY + (h.y + dirY + 0.5) * tileSize;
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(tx, ty, tileSize * 0.24 * h.telegraphRatio, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const hx = offsetX + (h.renderX + 0.5) * tileSize;
    const hy = offsetY + (h.renderY + 0.52) * tileSize;
    const wobble = Math.sin(time * 9 + h.renderX * 3) * 0.08;

    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(wobble);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, tileSize * 0.22, tileSize * 0.26, tileSize * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    if (h.kind === 'beetle') {
      // Polka-dot Beetle
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(0, 0, tileSize * 0.26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(h.facingX * tileSize * 0.14, h.facingY * tileSize * 0.14, tileSize * 0.12, 0, Math.PI * 2);
      ctx.fill();

      // Polka dots
      ctx.fillStyle = '#FFF1F2';
      ctx.beginPath();
      ctx.arc(-tileSize * 0.09, -tileSize * 0.07, tileSize * 0.045, 0, Math.PI * 2);
      ctx.arc(tileSize * 0.07, tileSize * 0.06, tileSize * 0.045, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Tidepool Crab
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.ellipse(0, tileSize * 0.03, tileSize * 0.27, tileSize * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Little claws
      const snap = Math.abs(Math.sin(time * 6)) * tileSize * 0.04;
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(-tileSize * 0.26, -tileSize * 0.12 - snap, tileSize * 0.09, 0, Math.PI * 2);
      ctx.arc(tileSize * 0.26, -tileSize * 0.12 - snap, tileSize * 0.09, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-tileSize * 0.09, -tileSize * 0.1, tileSize * 0.055, 0, Math.PI * 2);
      ctx.arc(tileSize * 0.09, -tileSize * 0.1, tileSize * 0.055, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-tileSize * 0.09, -tileSize * 0.1, tileSize * 0.025, 0, Math.PI * 2);
      ctx.arc(tileSize * 0.09, -tileSize * 0.1, tileSize * 0.025, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Draw Player (Pip the Star-Sprout Explorer)
  {
    const blinkHide = player.invulnTimer > 0 && Math.floor(player.invulnTimer * 14) % 2 === 0;
    if (!blinkHide) {
      const px = offsetX + (player.renderX + 0.5) * tileSize;
      const arc = player.isHopping
        ? Math.sin(player.hopProgress * Math.PI) * tileSize * player.hopHeight
        : 0;
      const py = offsetY + (player.renderY + 0.54) * tileSize - arc;

      // Ground shadow shrinks as Pip hops higher
      const shadowScale = Math.max(0.55, 1 - arc / (tileSize * 0.8));
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.beginPath();
      ctx.ellipse(
        px,
        offsetY + (player.renderY + 0.74) * tileSize,
        tileSize * 0.27 * shadowScale,
        tileSize * 0.11 * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.save();
      ctx.translate(px, py);
      ctx.scale(player.squashX, player.squashY);

      // Little sprout leaf on head
      const leafSway = Math.sin(time * 5) * 0.15;
      ctx.save();
      ctx.translate(0, -tileSize * 0.34);
      ctx.rotate(leafSway);
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.ellipse(tileSize * 0.08, -tileSize * 0.06, tileSize * 0.11, tileSize * 0.06, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#15803D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, tileSize * 0.06);
      ctx.lineTo(0, -tileSize * 0.03);
      ctx.stroke();
      ctx.restore();

      // Rounded ears
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(-tileSize * 0.18, -tileSize * 0.22, tileSize * 0.11, 0, Math.PI * 2);
      ctx.arc(tileSize * 0.18, -tileSize * 0.22, tileSize * 0.11, 0, Math.PI * 2);
      ctx.fill();

      // Main warm amber body
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.arc(0, 0, tileSize * 0.28, 0, Math.PI * 2);
      ctx.fill();

      // Explorer teal scarf
      ctx.fillStyle = '#0EA5E9';
      drawRoundedRect(ctx, -tileSize * 0.22, tileSize * 0.12, tileSize * 0.44, tileSize * 0.11, 6);
      ctx.fill();

      // Cream face muzzle
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.ellipse(0, tileSize * 0.04, tileSize * 0.19, tileSize * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Blinking eyes looking slightly in facing direction
      const eyeOffsetX = player.facingX * tileSize * 0.03;
      const eyeOffsetY = player.facingY * tileSize * 0.02;
      const isBlinking = player.blinkTimer > 3.6;

      ctx.fillStyle = '#0F172A';
      if (isBlinking) {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#0F172A';
        ctx.beginPath();
        ctx.moveTo(-tileSize * 0.12 + eyeOffsetX, -tileSize * 0.04 + eyeOffsetY);
        ctx.lineTo(-tileSize * 0.04 + eyeOffsetX, -tileSize * 0.04 + eyeOffsetY);
        ctx.moveTo(tileSize * 0.04 + eyeOffsetX, -tileSize * 0.04 + eyeOffsetY);
        ctx.lineTo(tileSize * 0.12 + eyeOffsetX, -tileSize * 0.04 + eyeOffsetY);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-tileSize * 0.09 + eyeOffsetX, -tileSize * 0.05 + eyeOffsetY, tileSize * 0.045, 0, Math.PI * 2);
        ctx.arc(tileSize * 0.09 + eyeOffsetX, -tileSize * 0.05 + eyeOffsetY, tileSize * 0.045, 0, Math.PI * 2);
        ctx.fill();

        // Eye catchlights
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-tileSize * 0.105 + eyeOffsetX, -tileSize * 0.065 + eyeOffsetY, tileSize * 0.016, 0, Math.PI * 2);
        ctx.arc(tileSize * 0.075 + eyeOffsetX, -tileSize * 0.065 + eyeOffsetY, tileSize * 0.016, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rosy cheeks
      ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.beginPath();
      ctx.arc(-tileSize * 0.15, tileSize * 0.04, tileSize * 0.04, 0, Math.PI * 2);
      ctx.arc(tileSize * 0.15, tileSize * 0.04, tileSize * 0.04, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  // Render pooled particles
  for (const p of particles) {
    if (!p.active) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    if (p.kind === 'star') {
      drawStar(ctx, 0, 0, p.size, p.size * 0.45, 5);
      ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.fillRect(-p.size * 0.6, -p.size * 0.3, p.size * 1.2, p.size * 0.6);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Render floating score popups
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of floatingTexts) {
    if (!ft.active) continue;
    const alpha = Math.min(1, ft.life / 0.25);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${Math.max(15, Math.round(tileSize * 0.32))}px Outfit, sans-serif`;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // Subtle damage flash border
  if (state.flashTimer > 0) {
    ctx.fillStyle = `rgba(244, 63, 94, ${state.flashTimer * 0.9})`;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}
