export type GameScreen =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_COMPLETE'
  | 'GAME_OVER';

export type AgeTier = 'sprout' | 'explorer' | 'master' | 'adult';
export type LearningTrack = 'mixed' | 'math' | 'words' | 'science';
export type ScenarioKind = 'forest' | 'city';
export type WeatherKind = 'clear' | 'misty' | 'rainy';

export type TileType =
  | 'grass'
  | 'path'
  | 'water'
  | 'stone'
  | 'bridge'
  | 'bush'
  | 'bounce'
  | 'gate'
  | 'chest'
  | 'goal';

export type BiomeId = 'meadow' | 'brook' | 'twilight' | 'coral';

export interface BiomePalette {
  id: BiomeId;
  name: string;
  skyBg: string;
  waterDeep: string;
  waterLight: string;
  grassMain: string;
  grassAlt: string;
  grassEdge: string;
  pathMain: string;
  pathBorder: string;
  bushMain: string;
  bushHighlight: string;
  accent: string;
}

export interface Collectible {
  id: string;
  x: number;
  y: number;
  kind: 'starberry' | 'heart' | 'acorn';
  label?: string;
  collected: boolean;
  bobPhase: number;
}

export interface MovingPlatform {
  id: string;
  y: number;
  x: number;
  minX: number;
  maxX: number;
  dir: 1 | -1;
  speed: number;
  pauseTimer: number;
}

export interface Hazard {
  id: string;
  kind: 'beetle' | 'crab';
  x: number;
  y: number;
  renderX: number;
  renderY: number;
  waypoints: Array<{ x: number; y: number }>;
  waypointIndex: number;
  stepTimer: number;
  stepInterval: number;
  telegraphRatio: number;
  facingX: number;
  facingY: number;
}

export type ShapeKind = 'circle' | 'triangle' | 'star' | 'hexagon' | 'diamond';

export interface PatternToken {
  shape: ShapeKind;
  color: string;
  label: string;
}

export interface PuzzleChoice {
  label: string;
  subLabel?: string;
  patternToken?: PatternToken;
}

export interface DifficultyProfile {
  tier: AgeTier;
  label: string;
  ageLabel: string;
  badge: string;
  vocabularyLevel: string;
  summary: string;
  speechRate: number;
  wrongAnswerPenalty: number;
}

export interface GatePuzzle {
  id: string;
  targetTileX: number;
  targetTileY: number;
  isBonusChest: boolean;
  category: 'math' | 'words' | 'science';
  difficultyTier?: AgeTier;
  difficultyBadge?: string;
  title: string;
  prompt: string;
  visualAid?: {
    kind: 'dots' | 'wordTiles' | 'pattern' | 'equation';
    leftDots?: number;
    rightDots?: number;
    operator?: '+' | '-' | '×' | '÷';
    letters?: string[];
    patternSequence?: PatternToken[];
    equationText?: string;
  };
  choices: PuzzleChoice[];
  correctIndex: number;
  hint: string;
  funFact: string;
}

export interface CritterInfo {
  id: string;
  name: string;
  species: string;
  color: string;
  accentColor: string;
  habitat: string;
  funFact: string;
}

export interface LevelData {
  levelNumber: number;
  title: string;
  biome: BiomePalette;
  cols: number;
  rows: number;
  tiles: TileType[][];
  startX: number;
  startY: number;
  goalX: number;
  goalY: number;
  critter: CritterInfo;
  collectibles: Collectible[];
  platforms: MovingPlatform[];
  hazards: Hazard[];
  puzzles: Record<string, GatePuzzle>;
}

export interface PlayerState {
  gridX: number;
  gridY: number;
  fromX: number;
  fromY: number;
  renderX: number;
  renderY: number;
  hopProgress: number;
  isHopping: boolean;
  hopHeight: number;
  facingX: number;
  facingY: number;
  squashX: number;
  squashY: number;
  invulnTimer: number;
  blinkTimer: number;
  dashCooldown: number;
  ridingPlatformId: string | null;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'star' | 'circle' | 'leaf' | 'confetti';
  rotation: number;
  vRot: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ProgressStats {
  unlockedCritters: string[];
  highScore: number;
  highestLevel: number;
  puzzlesSolved: number;
  starCoins: number;
}

export type DailyMissionKind =
  | 'collect_treats'
  | 'hop_obstacles'
  | 'mushroom_bounce'
  | 'solve_puzzles'
  | 'first_try_puzzle'
  | 'finish_island';

export interface DailyMission {
  id: string;
  kind: DailyMissionKind;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardSticker: boolean;
  claimed: boolean;
}

export interface DailyMissionState {
  dateKey: string;
  streakDays: number;
  lastCheckInDate: string | null;
  checkInClaimedToday: boolean;
  missions: DailyMission[];
  bonusChestClaimed: boolean;
}
