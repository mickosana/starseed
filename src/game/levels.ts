import { CRITTER_ROSTER, generatePuzzle } from './curriculum';
import {
  AgeTier,
  BiomePalette,
  Collectible,
  GatePuzzle,
  Hazard,
  LearningTrack,
  LevelData,
  MovingPlatform,
  TileType,
} from './types';

export const BIOMES: BiomePalette[] = [
  {
    id: 'meadow',
    name: 'Sunny Meadow',
    skyBg: '#112E26',
    waterDeep: '#0D7490',
    waterLight: '#22D3EE',
    grassMain: '#4ADE80',
    grassAlt: '#22C55E',
    grassEdge: '#15803D',
    pathMain: '#FDE68A',
    pathBorder: '#D97706',
    bushMain: '#166534',
    bushHighlight: '#4ADE80',
    accent: '#F59E0B',
  },
  {
    id: 'brook',
    name: 'Whispering Brook',
    skyBg: '#0E2A38',
    waterDeep: '#0369A1',
    waterLight: '#38BDF8',
    grassMain: '#34D399',
    grassAlt: '#10B981',
    grassEdge: '#047857',
    pathMain: '#FEF3C7',
    pathBorder: '#B45309',
    bushMain: '#065F46',
    bushHighlight: '#6EE7B7',
    accent: '#38BDF8',
  },
  {
    id: 'twilight',
    name: 'Twilight Grove',
    skyBg: '#1C1B3A',
    waterDeep: '#1E40AF',
    waterLight: '#60A5FA',
    grassMain: '#2DD4BF',
    grassAlt: '#14B8A6',
    grassEdge: '#0F766E',
    pathMain: '#FDE68A',
    pathBorder: '#D97706',
    bushMain: '#115E59',
    bushHighlight: '#5EEAD4',
    accent: '#A78BFA',
  },
  {
    id: 'coral',
    name: 'Coral Lagoon',
    skyBg: '#19263B',
    waterDeep: '#0E7490',
    waterLight: '#2DD4BF',
    grassMain: '#86EFAC',
    grassAlt: '#4ADE80',
    grassEdge: '#16A34A',
    pathMain: '#FED7AA',
    pathBorder: '#EA580C',
    bushMain: '#15803D',
    bushHighlight: '#BEF264',
    accent: '#FB7185',
  },
];

const CHAR_MAP: Record<string, TileType> = {
  '.': 'grass',
  p: 'path',
  '~': 'water',
  s: 'stone',
  '=': 'bridge',
  '#': 'bush',
  '^': 'bounce',
  G: 'gate',
  C: 'chest',
  E: 'goal',
  S: 'path',
};

interface Blueprint {
  title: string;
  biomeIdx: number;
  rows: string[];
  hazards: Array<{ kind: 'beetle' | 'crab'; waypoints: Array<[number, number]>; speed: number }>;
  platforms?: Array<{ y: number; minX: number; maxX: number; startX: number; speed: number }>;
}

const HANDCRAFTED_BLUEPRINTS: Blueprint[] = [
  // Level 1: Gentle welcome — berries, 1 slow beetle, 1 Star Gate, Baby Clover Fox
  {
    title: 'Sunny Meadow',
    biomeIdx: 0,
    rows: [
      '###########',
      '#Spp..~..E#',
      '#..p..~ppG#',
      '#..pppp..p#',
      '#....#...p#',
      '#..C.#....#',
      '###########',
    ],
    hazards: [{ kind: 'beetle', waypoints: [[4, 3], [6, 3]], speed: 1.05 }],
  },
  // Level 2: Introduces Bouncy Mushroom & Stepping Stones
  {
    title: 'Whispering Brook',
    biomeIdx: 1,
    rows: [
      '###########',
      '#S.p~~s..E#',
      '#..p~~s.pG#',
      '#..p^~..pp#',
      '#....~~~p.#',
      '#..C..~pp.#',
      '###########',
    ],
    hazards: [{ kind: 'crab', waypoints: [[7, 4], [7, 5]], speed: 1.0 }],
  },
  // Level 3: Acorn Hollow — twin bridges & 2 patrolling critters
  {
    title: 'Acorn Hollow',
    biomeIdx: 0,
    rows: [
      '############',
      '#Spp.#..~pE#',
      '#..p.#..~pG#',
      '#..ppGppp..#',
      '#..#.#..~..#',
      '#C.p.s..s..#',
      '############',
    ],
    hazards: [
      { kind: 'beetle', waypoints: [[5, 2], [7, 2]], speed: 0.9 },
      { kind: 'beetle', waypoints: [[8, 4], [10, 4]], speed: 1.0 },
    ],
  },
  // Level 4: Tidepool Cove — Moving Lily Pad Platform across wide stream!
  {
    title: 'Tidepool Cove',
    biomeIdx: 3,
    rows: [
      '############',
      '#Spp~~~~~~E#',
      '#..p~~~~.pG#',
      '#..ppp^~..p#',
      '#..#~~~~..p#',
      '#C.p~~~~p..#',
      '############',
    ],
    platforms: [{ y: 2, minX: 4, maxX: 7, startX: 4, speed: 1.35 }],
    hazards: [{ kind: 'crab', waypoints: [[8, 3], [10, 3]], speed: 0.85 }],
  },
  // Level 5: Twilight Canopy — Double Gate + Mushroom Shortcut
  {
    title: 'Twilight Canopy',
    biomeIdx: 2,
    rows: [
      '############',
      '#S.p.#..~pE#',
      '#..pG#..~pG#',
      '#..p.#pp^p.#',
      '#..p.~~~..p#',
      '#C.pppsppp.#',
      '############',
    ],
    hazards: [
      { kind: 'beetle', waypoints: [[5, 3], [7, 3]], speed: 0.8 },
      { kind: 'crab', waypoints: [[3, 5], [5, 5]], speed: 0.85 },
    ],
  },
  // Level 6: Honey Ridge — Drifting Logs + Criss-cross Beetles
  {
    title: 'Berry Ridge',
    biomeIdx: 0,
    rows: [
      '#############',
      '#Spp..~~~..E#',
      '#..p..~~~.pG#',
      '#..pGpppppp.#',
      '#..#..~~~..p#',
      '#C.p..~~~.pp#',
      '#############',
    ],
    platforms: [{ y: 4, minX: 6, maxX: 8, startX: 6, speed: 1.45 }],
    hazards: [
      { kind: 'beetle', waypoints: [[5, 3], [9, 3]], speed: 0.72 },
      { kind: 'crab', waypoints: [[10, 4], [10, 5]], speed: 0.85 },
    ],
  },
];

function isWalkable(tile: TileType): boolean {
  return tile !== 'water' && tile !== 'bush';
}

function buildProceduralBlueprint(levelNum: number): Blueprint {
  const cols = 12;
  const rowsCount = 7;
  const grid: string[][] = Array.from({ length: rowsCount }, (_, r) =>
    Array.from({ length: cols }, (_, c) =>
      r === 0 || r === rowsCount - 1 || c === 0 || c === cols - 1 ? '#' : '.'
    )
  );

  let seed = levelNum * 7919 + 313;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Place water river column with bridge / stepping stone / moving platform
  const riverCol = 5 + (levelNum % 3);
  for (let r = 1; r < rowsCount - 1; r++) {
    grid[r][riverCol] = '~';
    if (riverCol + 1 < cols - 2 && rand() > 0.45) {
      grid[r][riverCol + 1] = '~';
    }
  }

  // Carve a guaranteed winding path from (1,1) to (cols-2, 1)
  let cx = 1;
  let cy = 1;
  grid[cy][cx] = 'S';
  const pathCells: Array<[number, number]> = [[cx, cy]];

  while (cx < cols - 2) {
    const moveRight = cx < cols - 2 && (rand() > 0.35 || cy === rowsCount - 2);
    if (moveRight) {
      cx++;
    } else {
      cy += rand() > 0.5 && cy < rowsCount - 2 ? 1 : cy > 1 ? -1 : 1;
    }
    if (grid[cy][cx] === '~') {
      grid[cy][cx] = rand() > 0.5 ? '=' : 's';
    } else if (grid[cy][cx] === '.' || grid[cy][cx] === '#') {
      grid[cy][cx] = 'p';
    }
    pathCells.push([cx, cy]);
  }
  while (cy > 1) {
    cy--;
    grid[cy][cx] = grid[cy][cx] === '~' ? '=' : 'p';
    pathCells.push([cx, cy]);
  }
  grid[1][cols - 2] = 'E';

  // Put Gate right before Goal
  if (cols - 3 > 1) {
    grid[1][cols - 3] = 'G';
  }

  // Add scattered bushes away from path
  for (let r = 2; r < rowsCount - 1; r++) {
    for (let c = 2; c < cols - 2; c++) {
      if (grid[r][c] === '.' && rand() < 0.18) {
        grid[r][c] = '#';
      }
    }
  }

  // Place Bonus Chest in bottom-left area
  grid[rowsCount - 2][2] = 'C';
  grid[rowsCount - 2][1] = 'p';
  grid[rowsCount - 3][1] = 'p';

  // Pick 2 patrol hazards on walkable rows that don't trap spawn
  const hazards: Blueprint['hazards'] = [];
  const hRow1 = 3;
  for (let c = 2; c < riverCol - 1; c++) {
    if (grid[hRow1][c] === '#') grid[hRow1][c] = '.';
  }
  hazards.push({
    kind: levelNum % 2 === 0 ? 'crab' : 'beetle',
    waypoints: [
      [2, hRow1],
      [Math.max(3, riverCol - 1), hRow1],
    ],
    speed: Math.max(0.55, 0.95 - levelNum * 0.03),
  });

  if (cols - 2 > riverCol + 2) {
    const hRow2 = 4;
    for (let c = riverCol + 2; c <= cols - 2; c++) {
      if (grid[hRow2][c] === '#' || grid[hRow2][c] === '~') grid[hRow2][c] = '.';
    }
    hazards.push({
      kind: 'beetle',
      waypoints: [
        [riverCol + 2, hRow2],
        [cols - 2, hRow2],
      ],
      speed: Math.max(0.58, 0.95 - levelNum * 0.025),
    });
  }

  const biomeIdx = (levelNum - 1) % BIOMES.length;
  return {
    title: `${BIOMES[biomeIdx].name} ${Math.ceil(levelNum / BIOMES.length)}`,
    biomeIdx,
    rows: grid.map((r) => r.join('')),
    hazards,
  };
}

export function buildLevel(
  levelNumber: number,
  ageTier: AgeTier,
  track: LearningTrack
): LevelData {
  const blueprint =
    levelNumber <= HANDCRAFTED_BLUEPRINTS.length
      ? HANDCRAFTED_BLUEPRINTS[levelNumber - 1]
      : buildProceduralBlueprint(levelNumber);

  const biome = BIOMES[blueprint.biomeIdx % BIOMES.length];
  const rows = blueprint.rows.length;
  const cols = blueprint.rows[0].length;

  let startX = 1;
  let startY = 1;
  let goalX = cols - 2;
  let goalY = 1;

  const tiles: TileType[][] = [];
  const puzzles: Record<string, GatePuzzle> = {};
  const collectibles: Collectible[] = [];
  let puzzleCounter = 0;

  for (let y = 0; y < rows; y++) {
    const rowTiles: TileType[] = [];
    for (let x = 0; x < cols; x++) {
      const ch = blueprint.rows[y][x];
      if (ch === 'S') {
        startX = x;
        startY = y;
      } else if (ch === 'E') {
        goalX = x;
        goalY = y;
      }
      const tile = CHAR_MAP[ch] ?? 'grass';
      rowTiles.push(tile);

      if (tile === 'gate' || tile === 'chest') {
        puzzleCounter++;
        const key = `${x},${y}`;
        puzzles[key] = generatePuzzle(
          `puzzle-${levelNumber}-${puzzleCounter}`,
          x,
          y,
          tile === 'chest',
          ageTier,
          track,
          levelNumber * 97 + puzzleCounter * 31 + x * 7 + y * 13,
          levelNumber
        );
      }
    }
    tiles.push(rowTiles);
  }

  // Place Star-Berries along reachable open tiles (BFS from start)
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [[startX, startY]];
  visited.add(`${startX},${startY}`);
  const openSpots: Array<[number, number]> = [];

  const platforms: MovingPlatform[] = (blueprint.platforms ?? []).map((p, idx) => ({
    id: `plat-${levelNumber}-${idx}`,
    y: p.y,
    x: p.startX,
    minX: p.minX,
    maxX: p.maxX,
    dir: 1,
    speed: p.speed,
    pauseTimer: 0,
  }));

  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    const tile = tiles[cy][cx];
    if (
      (tile === 'grass' || tile === 'path' || tile === 'stone' || tile === 'bridge') &&
      !(cx === startX && cy === startY) &&
      !(cx === goalX && cy === goalY)
    ) {
      openSpots.push([cx, cy]);
    }

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      const nextTile = tiles[ny][nx];
      const hasPlatform = platforms.some((p) => p.y === ny && nx >= p.minX && nx <= p.maxX);
      if (isWalkable(nextTile) || hasPlatform) {
        visited.add(key);
        queue.push([nx, ny]);
      }
    }
  }

  // Pick 5–7 evenly spaced Star-Berries + 1 optional Heart if level >= 3
  const berryCount = Math.min(6, Math.max(4, Math.floor(openSpots.length / 4)));
  const stride = Math.max(1, Math.floor(openSpots.length / berryCount));
  for (let i = 0; i < openSpots.length && collectibles.length < berryCount; i += stride) {
    const [bx, by] = openSpots[i];
    collectibles.push({
      id: `berry-${levelNumber}-${bx}-${by}`,
      x: bx,
      y: by,
      kind: 'starberry',
      collected: false,
      bobPhase: (bx * 0.7 + by * 1.1) % (Math.PI * 2),
    });
  }

  const hazards: Hazard[] = blueprint.hazards.map((h, idx) => {
    const [wx, wy] = h.waypoints[0];
    const [nx, ny] = h.waypoints[1] ?? [wx, wy];
    return {
      id: `hazard-${levelNumber}-${idx}`,
      kind: h.kind,
      x: wx,
      y: wy,
      renderX: wx,
      renderY: wy,
      waypoints: h.waypoints.map(([x, y]) => ({ x, y })),
      waypointIndex: 1 % h.waypoints.length,
      stepTimer: 0,
      stepInterval: h.speed,
      telegraphRatio: 0,
      facingX: Math.sign(nx - wx),
      facingY: Math.sign(ny - wy),
    };
  });

  const critter = CRITTER_ROSTER[(levelNumber - 1) % CRITTER_ROSTER.length];

  return {
    levelNumber,
    title: blueprint.title,
    biome,
    cols,
    rows,
    tiles,
    startX,
    startY,
    goalX,
    goalY,
    critter,
    collectibles,
    platforms,
    hazards,
    puzzles,
  };
}
