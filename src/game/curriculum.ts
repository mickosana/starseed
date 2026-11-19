import {
  AgeTier,
  CritterInfo,
  DifficultyProfile,
  GatePuzzle,
  LearningTrack,
  PatternToken,
  PuzzleChoice,
  ShapeKind,
} from './types';

export const DIFFICULTY_PROFILES: Record<AgeTier, DifficultyProfile> = {
  sprout: {
    tier: 'sprout',
    label: 'Sprout',
    ageLabel: 'Ages 4–6',
    badge: 'Sprout · Ages 4–6',
    vocabularyLevel: 'Early Sight Words & Visual Counting',
    summary: 'Short everyday words, visual star counting, and slower Read Aloud (-15 pts/wrong).',
    speechRate: 0.86,
    wrongAnswerPenalty: 15,
  },
  explorer: {
    tier: 'explorer',
    label: 'Explorer',
    ageLabel: 'Ages 7–9',
    badge: 'Explorer · Ages 7–9',
    vocabularyLevel: 'Grade 2–4 Vocabulary & Multi-Digit Math',
    summary: 'Compound words, times tables, skip-counting, and habitat science (-30 pts/wrong).',
    speechRate: 0.94,
    wrongAnswerPenalty: 30,
  },
  master: {
    tier: 'master',
    label: 'Master',
    ageLabel: 'Ages 10+',
    badge: 'Master · Ages 10+',
    vocabularyLevel: 'Academic Roots, Multi-Step Logic & Earth Science',
    summary: 'Greek/Latin roots, order of operations, algebra, fractions & ecosystems (-50 pts/wrong).',
    speechRate: 1.0,
    wrongAnswerPenalty: 50,
  },
  adult: {
    tier: 'adult',
    label: 'Adult',
    ageLabel: '18+ · Pro',
    badge: 'Adult · Pro Challenge',
    vocabularyLevel: 'Calculus, Algorithms, Rhetoric, GRE Vocab & Modern STEM',
    summary: 'Calculus, matrices, probability, algorithms, quantum & bio science, rhetoric (-75 pts/wrong).',
    speechRate: 1.05,
    wrongAnswerPenalty: 75,
  },
};

export const CRITTER_ROSTER: CritterInfo[] = [
  {
    id: 'clover-fox',
    name: 'Clover',
    species: 'Meadow Fox',
    color: '#F97316',
    accentColor: '#FFF7ED',
    habitat: 'Sunny Meadow',
    funFact: 'Foxes use their fluffy tails like warm blankets when they curl up to sleep!',
  },
  {
    id: 'ziggy-frog',
    name: 'Ziggy',
    species: 'Brook Frog',
    color: '#10B981',
    accentColor: '#D1FAE5',
    habitat: 'Whispering Brook',
    funFact: 'Frogs do not drink water with their mouths—they absorb it right through their skin!',
  },
  {
    id: 'pip-squirrel',
    name: 'Pip',
    species: 'Acorn Squirrel',
    color: '#B45309',
    accentColor: '#FEF3C7',
    habitat: 'Acorn Hollow',
    funFact: 'Squirrels plant thousands of new oak trees every year by forgetting where they hid acorns!',
  },
  {
    id: 'comet-turtle',
    name: 'Comet',
    species: 'Tidepool Turtle',
    color: '#0D9488',
    accentColor: '#CCFBF1',
    habitat: 'Tidepool Cove',
    funFact: 'A turtle shell is actually part of its skeleton, made of over 50 bones fused together!',
  },
  {
    id: 'luna-owl',
    name: 'Luna',
    species: 'Starlight Owl',
    color: '#6366F1',
    accentColor: '#E0E7FF',
    habitat: 'Twilight Canopy',
    funFact: 'Owls have special soft feathers that let them fly almost completely silently!',
  },
  {
    id: 'barnaby-bear',
    name: 'Barnaby',
    species: 'Honey Cub',
    color: '#92400E',
    accentColor: '#FDE68A',
    habitat: 'Berry Ridge',
    funFact: 'Bears have an amazing sense of smell—seven times stronger than a bloodhound!',
  },
  {
    id: 'sunny-hedgehog',
    name: 'Sunny',
    species: 'Garden Hedgehog',
    color: '#D97706',
    accentColor: '#FEF9C3',
    habitat: 'Mossy Stones',
    funFact: 'A baby hedgehog is born with soft quills that harden just like human fingernails!',
  },
  {
    id: 'coral-seahorse',
    name: 'Coral',
    species: 'Reef Seahorse',
    color: '#EC4899',
    accentColor: '#FCE7F3',
    habitat: 'Coral Lagoon',
    funFact: 'Seahorses can move each eye independently—looking forward and backward at the same time!',
  },
  {
    id: 'nimbus-whale',
    name: 'Nimbus',
    species: 'Cloud Beluga',
    color: '#38BDF8',
    accentColor: '#E0F2FE',
    habitat: 'Sky Lagoon',
    funFact: 'Beluga whales are nicknamed sea canaries because they sing whistles, clicks, and chirps!',
  },
  {
    id: 'maple-deer',
    name: 'Maple',
    species: 'Forest Fawn',
    color: '#EA580C',
    accentColor: '#FFEDD5',
    habitat: 'Starwood Grove',
    funFact: 'A newborn fawn has white spots that act like dappled sunlight to help it hide in ferns!',
  },
  {
    id: 'nova-firefly',
    name: 'Nova',
    species: 'Lantern Firefly',
    color: '#EAB308',
    accentColor: '#FEF08A',
    habitat: 'Firefly Glade',
    funFact: 'Fireflies make cold light with zero heat—almost 100% of their energy turns straight into glow!',
  },
  {
    id: 'bramble-badger',
    name: 'Bramble',
    species: 'Burrow Badger',
    color: '#475569',
    accentColor: '#F1F5F9',
    habitat: 'Crystal Cavern',
    funFact: 'Badgers dig cozy underground burrows called setts with multiple rooms and mossy beds!',
  },
];

function shuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = Math.abs(seed) + 1;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeChoices(correct: PuzzleChoice, distractors: PuzzleChoice[], seed: number): {
  choices: PuzzleChoice[];
  correctIndex: number;
} {
  const mixed = shuffle([
    { ...correct, _isCorrect: true },
    ...distractors.slice(0, 2).map((d) => ({ ...d, _isCorrect: false })),
  ], seed);
  const correctIndex = mixed.findIndex((item) => item._isCorrect);
  return {
    choices: mixed.map(({ label, subLabel, patternToken }) => ({ label, subLabel, patternToken })),
    correctIndex,
  };
}

function buildNumericDistractors(answer: number, candidates: number[]): PuzzleChoice[] {
  const seen = new Set<number>([answer]);
  const picked: number[] = [];
  for (const cand of candidates) {
    if (Number.isFinite(cand) && cand > 0 && !seen.has(cand)) {
      seen.add(cand);
      picked.push(cand);
      if (picked.length === 2) break;
    }
  }
  let offset = 1;
  while (picked.length < 2) {
    const up = answer + offset;
    const down = answer - offset;
    if (!seen.has(up)) {
      seen.add(up);
      picked.push(up);
    } else if (down > 0 && !seen.has(down)) {
      seen.add(down);
      picked.push(down);
    }
    offset++;
  }
  return picked.map((n) => ({ label: String(n) }));
}

const RECENT_PUZZLE_STORAGE_KEY = 'starseed_recent_puzzles_v1';
const MAX_RECENT_PUZZLES = 96;
let memoryRecentPrompts: string[] = [];

function loadRecentPrompts(): string[] {
  if (memoryRecentPrompts.length > 0) {
    return memoryRecentPrompts;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(RECENT_PUZZLE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          memoryRecentPrompts = parsed
            .filter((x): x is string => typeof x === 'string')
            .slice(-MAX_RECENT_PUZZLES);
        }
      }
    }
  } catch {
    // ignore storage errors on restricted TV WebViews
  }
  return memoryRecentPrompts;
}

function saveRecentPrompts(list: string[]): void {
  memoryRecentPrompts = list.slice(-MAX_RECENT_PUZZLES);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(RECENT_PUZZLE_STORAGE_KEY, JSON.stringify(memoryRecentPrompts));
    }
  } catch {
    // ignore storage errors
  }
}

export function normalizePuzzleKey(prompt: string): string {
  return prompt.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function getPuzzleSignature(
  puzzle: Pick<GatePuzzle, 'prompt' | 'visualAid'>
): string {
  const parts = [puzzle.prompt];
  if (puzzle.visualAid?.equationText) parts.push(puzzle.visualAid.equationText);
  if (puzzle.visualAid?.letters) parts.push(puzzle.visualAid.letters.join(''));
  if (puzzle.visualAid?.patternSequence) {
    parts.push(puzzle.visualAid.patternSequence.map((t) => t.label).join(','));
  }
  return normalizePuzzleKey(parts.join(' | '));
}

export function isPuzzlePromptRecent(promptOrSig: string): boolean {
  const key = normalizePuzzleKey(promptOrSig);
  return loadRecentPrompts().includes(key);
}

export function markPuzzlePromptSeen(promptOrSig: string): void {
  const key = normalizePuzzleKey(promptOrSig);
  if (!key) return;
  const list = loadRecentPrompts().filter((existing) => existing !== key);
  list.push(key);
  saveRecentPrompts(list);
}

export function getRecentPuzzlePrompts(limit = 28): string[] {
  return loadRecentPrompts().slice(-limit);
}

export function clearRecentPuzzleHistory(): void {
  saveRecentPrompts([]);
}

function buildMathPuzzle(
  id: string,
  tileX: number,
  tileY: number,
  isBonusChest: boolean,
  ageTier: AgeTier,
  seed: number,
  levelNumber: number
): GatePuzzle {
  const s = Math.abs(seed);
  const levelBoost = Math.max(0, Math.min(6, levelNumber - 1));
  const variant = s % 8;

  if (ageTier === 'adult') {
    if (variant === 0) {
      // Calculus power-rule derivative at x0: f(x) = a*x^2 + b*x -> f'(x0) = 2*a*x0 + b
      const a = 2 + (s % 4);
      const b = 3 + ((s >> 2) % 6);
      const x0 = 2 + ((s >> 1) % 3);
      const ans = 2 * a * x0 + b;
      const valueAtX = a * x0 * x0 + b * x0;
      const missingPowerTwo = a * x0 + b;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [valueAtX, missingPowerTwo, ans + a]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Calculus Derivative',
        prompt: `Given f(x) = ${a}x² + ${b}x, evaluate the derivative f′(${x0}):`,
        visualAid: {
          kind: 'equation',
          equationText: `d/dx (${a}x² + ${b}x) at x = ${x0}`,
        },
        choices,
        correctIndex,
        hint: `Apply the power rule: f′(x) = ${2 * a}x + ${b}, then substitute x = ${x0}.`,
        funFact: 'The first derivative measures the instantaneous rate of change—from orbital velocity to financial sensitivity!',
      };
    }

    if (variant === 1) {
      // Definite integral ∫_0^b (2a*x + c) dx = a*b^2 + c*b
      const a = 1 + (s % 3);
      const b = 2 + ((s >> 1) % 4);
      const c = 1 + ((s >> 2) % 5);
      const ans = a * b * b + c * b;
      const derivativeVal = 2 * a * b + c;
      const noSquare = a * b + c * b;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [derivativeVal, noSquare, ans + b]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Definite Integral',
        prompt: `Compute the definite integral (area under the curve) from 0 to ${b}:`,
        visualAid: {
          kind: 'equation',
          equationText: `∫₀^${b} (${2 * a}x + ${c}) dx = ?`,
        },
        choices,
        correctIndex,
        hint: `An antiderivative is ${a === 1 ? '' : a}x² + ${c}x. Evaluate at x = ${b} minus x = 0.`,
        funFact: 'The Fundamental Theorem of Calculus links antiderivatives directly to accumulated area!',
      };
    }

    if (variant === 2) {
      // Logarithms: log_b(b^k) + log_b(b^m) = k + m
      const bases = [
        { val: 2, sub: '₂' },
        { val: 3, sub: '₃' },
        { val: 5, sub: '₅' },
      ];
      const base = bases[s % bases.length];
      const k = 2 + ((s >> 1) % 3);
      const m = 1 + ((s >> 2) % 3);
      const n1 = Math.pow(base.val, k);
      const n2 = Math.pow(base.val, m);
      const ans = k + m;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [k * m, Math.max(1, ans - 1), ans + 2]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Logarithm Sum',
        prompt: `Evaluate the sum of logarithms in base ${base.val}:`,
        visualAid: {
          kind: 'equation',
          equationText: `log${base.sub}(${n1}) + log${base.sub}(${n2}) = ?`,
        },
        choices,
        correctIndex,
        hint: `Ask what power of ${base.val} gives ${n1}, and what power gives ${n2}, then add those exponents.`,
        funFact: 'Logarithms turn multiplication into addition—a key trick behind slide rules and Shannon information entropy!',
      };
    }

    if (variant === 3) {
      // Combinatorics C(n, 2) or C(n, 3)
      const useTriples = s % 2 === 1;
      if (!useTriples) {
        const n = 6 + (s % 6);
        const ans = (n * (n - 1)) / 2;
        const permutations = n * (n - 1);
        const { choices, correctIndex } = makeChoices(
          { label: String(ans) },
          buildNumericDistractors(ans, [permutations, ans + n, Math.max(3, ans - n + 2)]),
          seed
        );
        return {
          id,
          targetTileX: tileX,
          targetTileY: tileY,
          isBonusChest,
          category: 'math',
          title: 'Combinatorics',
          prompt: `How many unique 2-person teams can be chosen from ${n} candidates (order ignores sequence)?`,
          visualAid: {
            kind: 'equation',
            equationText: `C(${n}, 2) = ?`,
          },
          choices,
          correctIndex,
          hint: `Compute n × (n − 1) ÷ 2 = (${n} × ${n - 1}) ÷ 2.`,
          funFact: 'Combinations count unordered subsets and appear across genetics, poker odds, and network graphs!',
        };
      }

      const n = 5 + (s % 4);
      const ans = (n * (n - 1) * (n - 2)) / 6;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [n * (n - 1), ans + n, Math.max(4, ans - 4)]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Subset Selection',
        prompt: `How many distinct 3-member committees can be formed from ${n} people?`,
        visualAid: {
          kind: 'equation',
          equationText: `C(${n}, 3) = ?`,
        },
        choices,
        correctIndex,
        hint: `Compute (${n} × ${n - 1} × ${n - 2}) ÷ 3! (which is ÷ 6).`,
        funFact: 'Pascal’s Triangle lists every binomial coefficient C(n, k) row by row!',
      };
    }

    if (variant === 4) {
      // 2x2 Matrix Determinant: det [[a, b], [c, d]] = ad - bc
      const a = 3 + (s % 5);
      const d = 2 + ((s >> 1) % 5);
      const b = 1 + ((s >> 2) % 4);
      const c = 2 + ((s >> 3) % 4);
      const ans = a * d - b * c;
      const wrongPlus = a * d + b * c;
      const wrongCross = a * b - c * d;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [wrongPlus, wrongCross, ans + 3]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Matrix Determinant',
        prompt: 'Compute the determinant of this 2×2 linear transformation matrix:',
        visualAid: {
          kind: 'equation',
          equationText: `det [[${a}, ${b}], [${c}, ${d}]] = ?`,
        },
        choices,
        correctIndex,
        hint: `Multiply main diagonal (${a} × ${d}) and subtract the anti-diagonal (${b} × ${c}).`,
        funFact: 'A nonzero matrix determinant means a linear system has a unique solution and an invertible transformation!',
      };
    }

    if (variant === 5) {
      // Modular Arithmetic: (a * b + c) mod m
      const m = [7, 9, 11, 13][s % 4];
      const a = 5 + ((s >> 1) % 7);
      const b = 4 + ((s >> 2) % 6);
      const c = 1 + ((s >> 3) % 5);
      const total = a * b + c;
      const ans = total % m;
      const d1 = (ans + 2) % m;
      const d2 = (ans + 3) % m;
      const d3 = (ans + m - 1) % m;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [d1, d2, d3]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Modular Arithmetic',
        prompt: `Find the remainder modulo ${m} of this expression:`,
        visualAid: {
          kind: 'equation',
          equationText: `(${a} × ${b} + ${c}) mod ${m} = ?`,
        },
        choices,
        correctIndex,
        hint: `First calculate ${a} × ${b} + ${c} = ${total}, then divide by ${m} to keep the remainder.`,
        funFact: 'Modular arithmetic underpins RSA encryption, TLS certificates, and hash tables!',
      };
    }

    if (variant === 6) {
      // Compound interest over 2 periods
      const principal = 200 * (1 + (s % 3)); // 200, 400, 600
      const rate = [10, 20, 50][(s >> 1) % 3];
      const factor = 1 + rate / 100;
      const ans = Math.round(principal * factor * factor);
      const simpleInterestTotal = Math.round(principal * (1 + (2 * rate) / 100));
      const onePeriod = Math.round(principal * factor);
      const { choices, correctIndex } = makeChoices(
        { label: `$${ans}` },
        [
          { label: `$${simpleInterestTotal}` },
          { label: `$${onePeriod}` },
        ],
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Compound Growth',
        prompt: `An asset worth $${principal} grows by ${rate}% per year, compounded annually for 2 years. Final value?`,
        visualAid: {
          kind: 'equation',
          equationText: `$${principal} × (1.${rate})² = ?`,
        },
        choices,
        correctIndex,
        hint: `Year 1 gives $${onePeriod}; apply another +${rate}% on $${onePeriod} (not simple interest!).`,
        funFact: 'Compounding creates exponential curvature because each period earns returns on prior gains!',
      };
    }

    // Variant 7: Infinite Geometric Series S = a / (1 - r)
    const useHalf = s % 2 === 0;
    const first = useHalf ? 6 + ((s >> 1) % 6) * 2 : [6, 12, 18, 24][(s >> 1) % 4];
    const ans = useHalf ? first * 2 : (first * 3) / 2;
    const ratioStr = useHalf ? '1/2' : '1/3';
    const partialGuess = useHalf ? first + first / 2 : first + first / 3;
    const { choices, correctIndex } = makeChoices(
      { label: String(ans) },
      buildNumericDistractors(ans, [partialGuess, ans + 4, Math.max(4, ans - 3)]),
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Infinite Geometric Series',
      prompt: `Find the converging sum of the infinite series with first term a = ${first} and ratio r = ${ratioStr}:`,
      visualAid: {
        kind: 'equation',
        equationText: `${first} + ${useHalf ? first / 2 : first / 3} + ... (r = ${ratioStr})`,
      },
      choices,
      correctIndex,
      hint: `Use S = a ÷ (1 − r) with a = ${first} and 1 − r = ${useHalf ? '1/2' : '2/3'}.`,
      funFact: 'When |r| < 1, infinitely many shrinking terms still converge to an exact finite sum!',
    };
  }

  if (ageTier === 'sprout') {
    const bump = Math.min(2, Math.floor(levelBoost / 2));

    if (variant === 0) {
      const a = 1 + (s % 4) + bump;
      const b = 1 + ((s >> 2) % 3);
      const ans = a + b;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [ans + 2, ans - 2, ans + 1]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: isBonusChest ? 'Star Berry Count' : 'Count the Stars',
        prompt: `Count all the stars! How many is ${a} + ${b}?`,
        visualAid: {
          kind: 'dots',
          leftDots: a,
          rightDots: b,
          operator: '+',
        },
        choices,
        correctIndex,
        hint: `Count ${a} gold stars, then count ${b} green stars!`,
        funFact: 'Counting two small groups together is how adding works!',
      };
    }

    if (variant === 1) {
      const total = 4 + (s % 4) + bump;
      const take = 1 + ((s >> 1) % 2);
      const ans = total - take;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [ans + 2, total + 1, ans - 1]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Take-Away Gate',
        prompt: `Pip had ${total} nuts. Pip gave ${take} away. How many are left?`,
        visualAid: {
          kind: 'equation',
          equationText: `${total} - ${take} = ?`,
        },
        choices,
        correctIndex,
        hint: `Start at ${total} and count back ${take}!`,
        funFact: 'Taking away helps us see what is left in the basket!',
      };
    }

    if (variant === 2) {
      const start = 1 + (s % 5) + bump;
      const ans = start + 3;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [ans + 2, start, ans + 1]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Number Hop',
        prompt: `What number comes next: ${start}, ${start + 1}, ${start + 2}, ...?`,
        visualAid: {
          kind: 'equation',
          equationText: `${start}, ${start + 1}, ${start + 2}, ?`,
        },
        choices,
        correctIndex,
        hint: `Add just 1 more after ${start + 2}!`,
        funFact: 'Numbers go up one step at a time, like hopping stones!',
      };
    }

    if (variant === 3) {
      const big = 7 + (s % 4) + bump;
      const small = 1 + (s % 3);
      const mid = small + 2;
      const { choices, correctIndex } = makeChoices(
        { label: String(big) },
        buildNumericDistractors(big, [small, mid]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Biggest Number',
        prompt: 'Pick the biggest number to open the gate!',
        choices,
        correctIndex,
        hint: 'Pick the number that is the most!',
        funFact: 'Owls love spotting the biggest moon and stars in the sky!',
      };
    }

    if (variant === 4) {
      const n = 1 + (s % 4) + Math.min(1, bump);
      const ans = n * 2;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [ans + 2, n + 1, ans - 1]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Twin Stars',
        prompt: `Look at both twin groups! How many stars are there in all?`,
        visualAid: {
          kind: 'dots',
          leftDots: n,
          rightDots: n,
          operator: '+',
        },
        choices,
        correctIndex,
        hint: `Count ${n} on the left and ${n} more on the right!`,
        funFact: 'Adding the same number twice is called a double!',
      };
    }

    if (variant === 5) {
      const each = 2 + (s % 4);
      const total = each * 2;
      const { choices, correctIndex } = makeChoices(
        { label: String(each) },
        buildNumericDistractors(each, [total, each + 2, each + 1]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Share Fairly',
        prompt: `Share ${total} berries between 2 pals. How many does each pal get?`,
        visualAid: {
          kind: 'equation',
          equationText: `${each} + ${each} = ${total}`,
        },
        choices,
        correctIndex,
        hint: `What twin number adds up to ${total}?`,
        funFact: 'Sharing equally means both friends smile with the same amount!',
      };
    }

    if (variant === 6) {
      const left = 2 + (s % 4) + Math.min(1, bump);
      const miss = 1 + ((s >> 2) % 4);
      const sum = left + miss;
      const { choices, correctIndex } = makeChoices(
        { label: String(miss) },
        buildNumericDistractors(miss, [sum, miss + 2, left]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Missing Star',
        prompt: `Pip needs ${sum} stars and already found ${left}. How many more?`,
        visualAid: {
          kind: 'equation',
          equationText: `${left} + ? = ${sum}`,
        },
        choices,
        correctIndex,
        hint: `Count up from ${left} to ${sum}!`,
        funFact: 'Finding missing pieces helps unlock secret forest chests!',
      };
    }

    // Variant 7: Counting pairs (ears/paws/wings)
    const critters = 2 + (s % 4);
    const ans = critters * 2;
    const { choices, correctIndex } = makeChoices(
      { label: String(ans) },
      buildNumericDistractors(ans, [critters + 2, ans + 2, ans - 1]),
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Count the Wings',
      prompt: `${critters} little owls each have 2 wings. How many wings in all?`,
      visualAid: {
        kind: 'equation',
        equationText: `${critters} pairs of 2 = ?`,
      },
      choices,
      correctIndex,
      hint: `Count by twos ${critters} times: 2, 4, 6...`,
      funFact: 'Counting in twos is a super fast trick called skip counting!',
    };
  }

  if (ageTier === 'explorer') {
    const scale = Math.min(3, Math.floor(levelBoost / 2));

    if (variant === 0) {
      const a = 3 + (s % 5) + scale;
      const b = 2 + ((s >> 2) % 4);
      const ans = a * b;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [ans + a, a + b, ans - b]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Berry Groups',
        prompt: `${a} bushes each grow ${b} starberries. How many starberries altogether?`,
        visualAid: {
          kind: 'equation',
          equationText: `${a} × ${b} = ?`,
        },
        choices,
        correctIndex,
        hint: `Add ${b} together ${a} times!`,
        funFact: 'Multiplication is a speedy shortcut for adding equal groups!',
      };
    }

    if (variant === 1) {
      const step = [2, 3, 4, 5, 10][s % 5];
      const start = step * (1 + (s % 3) + scale);
      const ans = start + step * 3;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [ans + step, ans - 1, ans - step]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Skip-Counting Bridge',
        prompt: `Follow the skip-count pattern: ${start}, ${start + step}, ${start + step * 2}, ?`,
        visualAid: {
          kind: 'equation',
          equationText: `${start}, ${start + step}, ${start + step * 2}, ?`,
        },
        choices,
        correctIndex,
        hint: `Each jump adds ${step} more! Add ${step} to ${start + step * 2}.`,
        funFact: 'Skip-counting helps musicians keep rhythm and coders build loops!',
      };
    }

    if (variant === 2) {
      const a = 14 + (s % 18) + levelBoost * 2;
      const b = 7 + ((s >> 2) % 11);
      const ans = a + b;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [ans + 10, ans - 2, ans + 1]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Meadow Addition',
        prompt: 'Solve the rune puzzle to unlock the path:',
        visualAid: {
          kind: 'equation',
          equationText: `${a} + ${b} = ?`,
        },
        choices,
        correctIndex,
        hint: 'Add the ones digits first, then combine the tens!',
        funFact: 'Breaking numbers into tens and ones makes mental math breezy.',
      };
    }

    if (variant === 3) {
      const partA = 8 + (s % 9) + scale;
      const missing = 5 + ((s >> 1) % 9);
      const whole = partA + missing;
      const { choices, correctIndex } = makeChoices(
        { label: String(missing) },
        buildNumericDistractors(missing, [missing + 2, whole + partA, missing - 1]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Missing Acorn',
        prompt: 'What missing number keeps the stone scale balanced?',
        visualAid: {
          kind: 'equation',
          equationText: `${partA} + ? = ${whole}`,
        },
        choices,
        correctIndex,
        hint: `Count up from ${partA} until you reach ${whole}!`,
        funFact: 'Balancing equations works just like balancing a seesaw!',
      };
    }

    if (variant === 4) {
      const friends = 3 + (s % 3);
      const each = 3 + ((s >> 1) % 5) + scale;
      const total = friends * each;
      const { choices, correctIndex } = makeChoices(
        { label: String(each) },
        buildNumericDistractors(each, [each + 2, total - friends, each - 1]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Forest Share',
        prompt: `${total} golden acorns are split evenly among ${friends} critters. How many each?`,
        visualAid: {
          kind: 'equation',
          equationText: `${total} ÷ ${friends} = ?`,
        },
        choices,
        correctIndex,
        hint: `Think: ${friends} times WHAT number equals ${total}?`,
        funFact: 'Division and multiplication are opposite partners!',
      };
    }

    if (variant === 5) {
      const firstMin = 15 + (s % 4) * 5;
      const secondMin = 20 + ((s >> 2) % 4) * 5;
      const ans = firstMin + secondMin;
      const { choices, correctIndex } = makeChoices(
        { label: `${ans} min` },
        [
          { label: `${ans + 10} min` },
          { label: `${Math.max(10, ans - 5)} min` },
        ],
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Trail Clock',
        prompt: `Clover explored the brook for ${firstMin} minutes and the meadow for ${secondMin} minutes. Total time?`,
        visualAid: {
          kind: 'equation',
          equationText: `${firstMin} + ${secondMin} min = ?`,
        },
        choices,
        correctIndex,
        hint: `Add ${firstMin} minutes and ${secondMin} minutes together!`,
        funFact: 'There are 60 minutes in one full hour!',
      };
    }

    if (variant === 6) {
      const side = 4 + (s % 6) + scale;
      const shape = s % 2 === 0 ? 'square' : 'equilateral triangle';
      const sides = shape === 'square' ? 4 : 3;
      const ans = side * sides;
      const { choices, correctIndex } = makeChoices(
        { label: `${ans} m` },
        [
          { label: `${side + sides} m` },
          { label: `${ans + side} m` },
        ],
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Shape Trail Fence',
        prompt: `A glowing ${shape} clearing has sides of ${side} m each. Total distance all the way around?`,
        visualAid: {
          kind: 'equation',
          equationText: `${sides} × ${side} m = ?`,
        },
        choices,
        correctIndex,
        hint: `Multiply ${sides} equal sides by ${side} meters!`,
        funFact: 'Walking all the way around any flat shape measures its perimeter!',
      };
    }

    // Variant 7: Two-digit subtraction on the trail
    const startBerries = 42 + (s % 25) + levelBoost * 2;
    const eaten = 13 + ((s >> 2) % 12);
    const left = startBerries - eaten;
    const { choices, correctIndex } = makeChoices(
      { label: String(left) },
      buildNumericDistractors(left, [left + 10, startBerries + eaten, left - 2]),
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Basket Check',
      prompt: `Rangers packed ${startBerries} berries and shared ${eaten} at camp. How many remain?`,
      visualAid: {
        kind: 'equation',
        equationText: `${startBerries} - ${eaten} = ?`,
      },
      choices,
      correctIndex,
      hint: `Subtract the tens first, then subtract the ones from ${startBerries}!`,
      funFact: 'Checking your answer by adding back is a great mathematician habit!',
    };
  }

  // Master (Ages 10+) — multi-step logic, algebra, fractions/percentages, geometry, sequences & tight distractors
  const masterBoost = Math.min(4, Math.floor(levelBoost / 2));

  if (variant === 0) {
    // Order of operations: a × b + c (classic misconception distractor: a × (b + c))
    const a = 4 + (s % 5) + masterBoost;
    const b = 3 + ((s >> 2) % 5);
    const c = 5 + ((s >> 1) % 7);
    const ans = a * b + c;
    const misconception = a * (b + c);
    const { choices, correctIndex } = makeChoices(
      { label: String(ans) },
      buildNumericDistractors(ans, [misconception, ans + b, ans - c]),
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Order of Operations',
      prompt: 'Remember which operation goes first! Evaluate the expression:',
      visualAid: {
        kind: 'equation',
        equationText: `${a} × ${b} + ${c} = ?`,
      },
      choices,
      correctIndex,
      hint: `Multiply ${a} × ${b} first, then add ${c}!`,
      funFact: 'Mathematicians worldwide use Order of Operations so every equation has one true answer!',
    };
  }

  if (variant === 1) {
    // Two-step algebra: factor × ? + addend = target
    const factor = 3 + (s % 5);
    const unknown = 4 + ((s >> 1) % 6) + Math.min(2, masterBoost);
    const addend = 4 + ((s >> 2) % 6);
    const target = factor * unknown + addend;
    const { choices, correctIndex } = makeChoices(
      { label: String(unknown) },
      buildNumericDistractors(unknown, [unknown + 2, unknown - 1, unknown + factor]),
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Algebra Vault',
      prompt: 'Solve for the hidden star value (?) in this two-step equation:',
      visualAid: {
        kind: 'equation',
        equationText: `${factor} × ? + ${addend} = ${target}`,
      },
      choices,
      correctIndex,
      hint: `First subtract ${addend} from ${target}, then divide by ${factor}!`,
      funFact: 'Working backward step by step is the core strategy of algebra!',
    };
  }

  if (variant === 2) {
    // Fractions & percentages
    const whole = [24, 32, 40, 48, 60, 80][s % 6];
    const mode = (s >> 1) % 3;
    const label = mode === 0 ? '3/4' : mode === 1 ? '25%' : '75%';
    const ans = mode === 1 ? whole / 4 : (whole * 3) / 4;
    const { choices, correctIndex } = makeChoices(
      { label: String(ans) },
      buildNumericDistractors(ans, [whole / 2, whole - ans, ans + 4]),
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Fraction & Percent Key',
      prompt: `Calculate ${label} of ${whole} to unlock the ancient rune:`,
      visualAid: {
        kind: 'equation',
        equationText: `${label} of ${whole} = ?`,
      },
      choices,
      correctIndex,
      hint: `Find one quarter (${whole} ÷ 4 = ${whole / 4}) first!`,
      funFact: 'Percentages literally mean "out of 100"—75% equals 75/100, or 3/4!',
    };
  }

  if (variant === 3) {
    // Geometry perimeter vs area
    const w = 6 + (s % 5) + masterBoost;
    const h = 4 + ((s >> 2) % 4);
    const askPerimeter = s % 2 === 0;
    const ans = askPerimeter ? 2 * (w + h) : w * h;
    const otherMetric = askPerimeter ? w * h : 2 * (w + h);
    const { choices, correctIndex } = makeChoices(
      { label: askPerimeter ? `${ans} m` : `${ans} sq m` },
      [
        { label: askPerimeter ? `${w + h} m` : `${otherMetric} sq m` },
        { label: askPerimeter ? `${otherMetric} m` : `${ans + w} sq m` },
      ],
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: askPerimeter ? 'Garden Perimeter' : 'Meadow Area',
      prompt: askPerimeter
        ? `A rectangular berry patch is ${w} m long and ${h} m wide. What fence length (perimeter) surrounds it?`
        : `A rectangular moss garden measures ${w} m by ${h} m. What is its total area?`,
      visualAid: {
        kind: 'equation',
        equationText: askPerimeter ? `P = 2×(${w} + ${h})` : `A = ${w} × ${h}`,
      },
      choices,
      correctIndex,
      hint: askPerimeter
        ? `Add all 4 sides: ${w} + ${h} + ${w} + ${h}!`
        : `Multiply length (${w}) by width (${h})!`,
      funFact: 'Architects measure both area (inside space) and perimeter (outer border) for every park!',
    };
  }

  if (variant === 4) {
    // Growing-difference sequence (+2, +3, +4, +5) or doubling
    const start = 2 + (s % 4) + masterBoost;
    if (s % 2 === 0) {
      const seq = [start, start + 2, start + 5, start + 9, start + 14];
      const ans = start + 20;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        buildNumericDistractors(ans, [ans - 1, ans + 2, seq[4] + 4]),
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Growing Pattern Sequence',
        prompt: 'Analyze the increasing step pattern to predict the next term:',
        visualAid: {
          kind: 'equation',
          equationText: `${seq.join(', ')}, ?`,
        },
        choices,
        correctIndex,
        hint: 'Look at the gaps between numbers: +2, +3, +4, +5... what gap comes next?',
        funFact: 'Sequences with steadily growing steps produce triangular numbers!',
      };
    }

    const base = 2 + (s % 3);
    const seq = [base, base * 2, base * 4, base * 8];
    const ans = base * 16;
    const { choices, correctIndex } = makeChoices(
      { label: String(ans) },
      buildNumericDistractors(ans, [seq[3] + base * 4, ans + base * 2, ans - base]),
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Exponential Sequence',
      prompt: 'Identify the multiplier rule to find the next number:',
      visualAid: {
        kind: 'equation',
        equationText: `${seq.join(', ')}, ?`,
      },
      choices,
      correctIndex,
      hint: `Each term doubles! Multiply ${seq[3]} by 2.`,
      funFact: 'Exponential doubling powers computer memory and branching river networks!',
    };
  }

  if (variant === 5) {
    // Multi-digit rate / ratio word problem
    const rate = 4 + (s % 5) + Math.min(2, masterBoost);
    const hours = 3 + ((s >> 1) % 4);
    const bonus = 3 + ((s >> 2) % 5);
    const ans = rate * hours + bonus;
    const { choices, correctIndex } = makeChoices(
      { label: `${ans} km` },
      [
        { label: `${rate * hours} km` },
        { label: `${ans + rate} km` },
      ],
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Trail Distance Ratio',
      prompt: `A ranger hikes ${rate} km per hour for ${hours} hours, then walks ${bonus} km more to camp. Total distance?`,
      visualAid: {
        kind: 'equation',
        equationText: `(${rate} × ${hours}) + ${bonus} = ?`,
      },
      choices,
      correctIndex,
      hint: `Multiply ${rate} × ${hours} first, then add ${bonus} km!`,
      funFact: 'Distance equals speed multiplied by time!',
    };
  }

  if (variant === 6) {
    // Powers & roots bridge
    const base = 4 + (s % 8);
    const add = 3 + ((s >> 2) % 6);
    const ans = base * base + add;
    const { choices, correctIndex } = makeChoices(
      { label: String(ans) },
      buildNumericDistractors(ans, [base * 2 + add, ans + base, ans - 2]),
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Square Rune Bridge',
      prompt: 'Evaluate the squared term before adding:',
      visualAid: {
        kind: 'equation',
        equationText: `${base}² + ${add} = ?`,
      },
      choices,
      correctIndex,
      hint: `${base}² means ${base} × ${base}, NOT ${base} × 2!`,
      funFact: 'Square numbers literally form neat grids with equal rows and columns!',
    };
  }

  // Variant 7: Proportional scaling ratio
  const bags = 3 + (s % 4);
  const acorns = 12 + ((s >> 1) % 5) * 3;
  const targetBags = bags + 2 + ((s >> 2) % 3);
  const perBag = Math.round(acorns / bags);
  const adjustedTotal = perBag * bags;
  const ans = perBag * targetBags;
  const { choices, correctIndex } = makeChoices(
    { label: String(ans) },
    buildNumericDistractors(ans, [adjustedTotal + targetBags, ans + perBag, ans - perBag]),
    seed
  );
  return {
    id,
    targetTileX: tileX,
    targetTileY: tileY,
    isBonusChest,
    category: 'math',
    title: 'Proportion Lanterns',
    prompt: `If ${bags} satchels hold ${adjustedTotal} golden acorns evenly, how many fill ${targetBags} satchels?`,
    visualAid: {
      kind: 'equation',
      equationText: `${adjustedTotal} ÷ ${bags} × ${targetBags} = ?`,
    },
    choices,
    correctIndex,
    hint: `Find how many acorns fit in ONE satchel (${adjustedTotal} ÷ ${bags}), then multiply by ${targetBags}!`,
    funFact: 'Unit rates let scientists scale recipes, maps, and spacecraft fuel cleanly!',
  };
}

interface WordTileEntry {
  word: string[];
  blankIdx: number;
  answer: string;
  wrong: [string, string];
  clue: string;
  hint: string;
  fact: string;
}

const SPROUT_LETTER_WORDS: WordTileEntry[] = [
  { word: ['S', 'U', 'N'], blankIdx: 0, answer: 'S', wrong: ['M', 'T'], clue: 'The yellow star up in our daytime sky!', hint: 'Starts with the /sss/ sound!', fact: 'The Sun keeps Earth cozy and warm!' },
  { word: ['C', 'A', 'T'], blankIdx: 0, answer: 'C', wrong: ['B', 'P'], clue: 'A furry pet that says meow!', hint: 'Rhymes with HAT!', fact: 'Cats use their whiskers to feel tight spaces!' },
  { word: ['F', 'O', 'X'], blankIdx: 1, answer: 'O', wrong: ['A', 'I'], clue: 'Clover is an orange ___!', hint: 'Has the letter O in the middle!', fact: 'Foxes have super sharp ears!' },
  { word: ['B', 'E', 'E'], blankIdx: 0, answer: 'B', wrong: ['D', 'G'], clue: 'A buzzing bug that makes sweet honey!', hint: 'Starts with the /buh/ sound!', fact: 'Bees dance to show friends where flowers grow!' },
  { word: ['O', 'W', 'L'], blankIdx: 0, answer: 'O', wrong: ['E', 'U'], clue: 'A night bird that says hoot-hoot!', hint: 'Starts with the letter O!', fact: 'Owls can turn their heads almost all the way around!' },
  { word: ['D', 'O', 'G'], blankIdx: 0, answer: 'D', wrong: ['L', 'P'], clue: 'A playful puppy that says woof!', hint: 'Starts with /duh/!', fact: 'Dogs wag their tails when they feel happy!' },
  { word: ['B', 'U', 'G'], blankIdx: 2, answer: 'G', wrong: ['T', 'N'], clue: 'A tiny crawling critter on a leaf!', hint: 'Ends with the /guh/ sound!', fact: 'Ladybugs help gardens by eating tiny leaf pests!' },
  { word: ['H', 'A', 'T'], blankIdx: 1, answer: 'A', wrong: ['O', 'U'], clue: 'You wear this on your head!', hint: 'H - A - T!', fact: 'Sun hats shade your eyes on bright summer trails!' },
  { word: ['F', 'R', 'O', 'G'], blankIdx: 3, answer: 'G', wrong: ['B', 'K'], clue: 'A green hopper by the pond!', hint: 'FRO_ ends with G!', fact: 'Frogs push off with strong back legs to leap far!' },
  { word: ['S', 'T', 'A', 'R'], blankIdx: 2, answer: 'A', wrong: ['O', 'E'], clue: 'It twinkles in the dark night sky!', hint: 'ST_R has an A inside!', fact: 'Stars look tiny because they are very far away!' },
  { word: ['T', 'R', 'E', 'E'], blankIdx: 0, answer: 'T', wrong: ['M', 'S'], clue: 'A tall leafy plant with a wooden trunk!', hint: 'Starts with the /tuh/ sound!', fact: 'Old oak trees give homes to squirrels and owls!' },
  { word: ['L', 'E', 'A', 'F'], blankIdx: 0, answer: 'L', wrong: ['R', 'P'], clue: 'Green part that grows on a tree branch!', hint: 'Starts with /lll/!', fact: 'Leaves catch bright sunlight to feed the tree!' },
  { word: ['M', 'O', 'O', 'N'], blankIdx: 0, answer: 'M', wrong: ['N', 'B'], clue: 'It glows softly in the dark night sky!', hint: 'Starts with /mmm/!', fact: 'The Moon changes shape in a gentle cycle each month!' },
  { word: ['B', 'I', 'R', 'D'], blankIdx: 0, answer: 'B', wrong: ['T', 'K'], clue: 'A feathered friend that sings and flies!', hint: 'Starts with /buh/!', fact: 'Birds have hollow bones that keep them light for flying!' },
  { word: ['D', 'U', 'C', 'K'], blankIdx: 1, answer: 'U', wrong: ['A', 'O'], clue: 'A pond swimmer that says quack-quack!', hint: 'D - U - C - K!', fact: 'Duck feathers have natural oil that keeps water right off!' },
  { word: ['F', 'I', 'S', 'H'], blankIdx: 0, answer: 'F', wrong: ['S', 'M'], clue: 'A scaly swimmer with fins under water!', hint: 'Starts with /fff/!', fact: 'Fish breathe underwater through tiny gills!' },
  { word: ['B', 'E', 'A', 'R'], blankIdx: 0, answer: 'B', wrong: ['P', 'W'], clue: 'A big furry woodland pal who loves berries!', hint: 'Starts with /buh/!', fact: 'Bears take long cozy naps during snowy winters!' },
  { word: ['D', 'E', 'E', 'R'], blankIdx: 0, answer: 'D', wrong: ['G', 'L'], clue: 'A gentle forest runner with white-spotted fawns!', hint: 'Starts with /duh/!', fact: 'Deer can leap gracefully high over fallen logs!' },
  { word: ['R', 'A', 'I', 'N'], blankIdx: 0, answer: 'R', wrong: ['B', 'T'], clue: 'Drops falling from gray clouds to water flowers!', hint: 'Starts with /rrr/!', fact: 'Plants drink cool rainwater through their roots!' },
  { word: ['S', 'E', 'E', 'D'], blankIdx: 0, answer: 'S', wrong: ['P', 'H'], clue: 'Put this tiny brown speck in soil to grow a flower!', hint: 'Starts with /sss/!', fact: 'Acorns are actually tree seeds for giant oak trees!' },
  { word: ['N', 'E', 'S', 'T'], blankIdx: 0, answer: 'N', wrong: ['M', 'B'], clue: 'A cozy twig bowl where baby birds hatch!', hint: 'Starts with /nnn/!', fact: 'Birds weave soft moss and twigs together without glue!' },
  { word: ['P', 'O', 'N', 'D'], blankIdx: 1, answer: 'O', wrong: ['A', 'I'], clue: 'A calm pool of water where frogs hop!', hint: 'P - O - N - D!', fact: 'Dragonflies and turtles love sunny woodland ponds!' },
  { word: ['A', 'N', 'T'], blankIdx: 0, answer: 'A', wrong: ['E', 'O'], clue: 'A tiny strong bug marching on the forest floor!', hint: 'Starts with /aaa/!', fact: 'Ants can lift crumbs fifty times heavier than their body!' },
  { word: ['C', 'U', 'B'], blankIdx: 2, answer: 'B', wrong: ['T', 'P'], clue: 'A cute baby fox or baby bear!', hint: 'CU_ ends with /buh/!', fact: 'Baby cubs play-wrestle to build strong paws!' },
  { word: ['L', 'O', 'G'], blankIdx: 1, answer: 'O', wrong: ['I', 'E'], clue: 'A fallen mossy tree trunk to jump over!', hint: 'Rhymes with FROG and DOG!', fact: 'Beetles and moss turn old fallen logs into rich forest soil!' },
  { word: ['W', 'I', 'N', 'D'], blankIdx: 0, answer: 'W', wrong: ['L', 'F'], clue: 'Moving air that makes tree leaves dance!', hint: 'Starts with /wuh/!', fact: 'Wind carries dandelion seeds gently across meadows!' },
  { word: ['N', 'U', 'T'], blankIdx: 1, answer: 'U', wrong: ['A', 'E'], clue: 'Pip the squirrel’s crunchy woodland treat!', hint: 'N - U - T!', fact: 'Squirrels bury nuts underground to save snacks for winter!' },
  { word: ['M', 'A', 'P'], blankIdx: 2, answer: 'P', wrong: ['D', 'G'], clue: 'A drawing that shows which forest trail to take!', hint: 'MA_ ends with /puh/!', fact: 'Pip carries a rolled-up trail map in a tiny backpack!' },
];

interface WordQuestionEntry {
  title: string;
  prompt: string;
  letters?: string[];
  answer: string;
  wrong: [string, string];
  hint: string;
  fact: string;
}

const SPROUT_SIMPLE_VOCAB: WordQuestionEntry[] = [
  { title: 'Rhyme Time', prompt: 'Which word rhymes with CAT?', answer: 'HAT', wrong: ['SUN', 'BUG'], hint: 'They both end with "-AT"!', fact: 'Rhyming words sound alike at the end!' },
  { title: 'Opposite Word', prompt: 'What is the opposite of HOT?', answer: 'COLD', wrong: ['RED', 'BIG'], hint: 'Ice cream and snow feel very ___!', fact: 'Hot and cold are opposites!' },
  { title: 'Opposite Way', prompt: 'What is the opposite of UP?', answer: 'DOWN', wrong: ['FAST', 'TALL'], hint: 'When a leaf falls from a tree, it goes ___!', fact: 'Knowing opposites helps us describe the world!' },
  { title: 'Rhyme Bridge', prompt: 'Which word rhymes with BUG?', answer: 'HUG', wrong: ['FOX', 'TOP'], hint: 'Listen for the "-UG" sound!', fact: 'Songs and poems love "-UG" rhymes like bug and hug!' },
  { title: 'Size Opposites', prompt: 'What is the opposite of BIG?', answer: 'SMALL', wrong: ['LOUD', 'GREEN'], hint: 'An ant is tiny and ___!', fact: 'Bears are big, while tiny ladybugs are small!' },
  { title: 'Rhyme Pond', prompt: 'Which word rhymes with FROG?', answer: 'LOG', wrong: ['STAR', 'BEE'], hint: 'They both end with "-OG"!', fact: 'Frogs love resting on warm logs by the water!' },
  { title: 'Time Opposite', prompt: 'What is the opposite of DAY?', answer: 'NIGHT', wrong: ['WARM', 'BLUE'], hint: 'That is when the stars and moon shine!', fact: 'Owls wake up at night while robins sing in the day!' },
  { title: 'Speed Opposite', prompt: 'What is the opposite of FAST?', answer: 'SLOW', wrong: ['TALL', 'PINK'], hint: 'Turtles walk steady and ___!', fact: 'Rabbits hop fast while garden snails glide slow!' },
  { title: 'Rhyme Sky', prompt: 'Which word rhymes with SUN?', answer: 'FUN', wrong: ['TREE', 'OWL'], hint: 'Listen for the "-UN" sound!', fact: 'Playing in sunny meadows is lots of fun!' },
  { title: 'Sound Opposite', prompt: 'What is the opposite of LOUD?', answer: 'QUIET', wrong: ['SHINY', 'ROUND'], hint: 'TiP-toe gently without making a peep!', fact: 'Owls fly through trees with super quiet wings!' },
  { title: 'Color Match', prompt: 'What color are healthy summer tree leaves?', answer: 'GREEN', wrong: ['PURPLE', 'SILVER'], hint: 'Think of mossy grass and ferns!', fact: 'Leaves look green because they catch sunlight for food!' },
  { title: 'Rhyme Star', prompt: 'Which word rhymes with STAR?', answer: 'FAR', wrong: ['POND', 'NEST'], hint: 'They both end with "-AR"!', fact: 'Twinkling stars are super far away in space!' },
  { title: 'Animal Sound', prompt: 'Which woodland animal says "HOOT-HOOT"?', answer: 'OWL', wrong: ['FROG', 'DEER'], hint: 'It perches high in leafy branches at night!', fact: 'Owls hoot to say hello to other owls in the trees!' },
  { title: 'Feelings Word', prompt: 'What is the opposite of SAD?', answer: 'HAPPY', wrong: ['SLEEPY', 'COLD'], hint: 'You smile wide when you feel this way!', fact: 'Helping a lost critter makes everybody feel happy!' },
  { title: 'Rhyme Bear', prompt: 'Which word rhymes with TREE?', answer: 'BEE', wrong: ['MOON', 'ROCK'], hint: 'Listen for the "-EE" sound!', fact: 'Buzzing bees visit blooming apple trees!' },
  { title: 'Water Opposite', prompt: 'What is the opposite of WET?', answer: 'DRY', wrong: ['SOFT', 'BLUE'], hint: 'A sunny towel feels warm and ___!', fact: 'Rain makes grass wet, and warm sunshine dries it!' },
  { title: 'Action Word', prompt: 'What do frogs and bunnies do best to move?', answer: 'HOP', wrong: ['SING', 'BAKE'], hint: 'Boing, boing over the stones!', fact: 'Kangaroos, bunnies, and frogs all use strong legs to hop!' },
  { title: 'Rhyme Owl', prompt: 'Which word rhymes with FOX?', answer: 'BOX', wrong: ['LEAF', 'BIRD'], hint: 'They both end with "-OX"!', fact: 'Playful rhymes help kids learn new words faster!' },
  { title: 'Weather Match', prompt: 'Which fluffy white shape floats high in the sky?', answer: 'CLOUD', wrong: ['ACORN', 'BOOT'], hint: 'Raindrops tumble down from it!', fact: 'Clouds look soft like cotton, yet hold tons of water!' },
  { title: 'Opposite Height', prompt: 'What is the opposite of TALL?', answer: 'SHORT', wrong: ['BRIGHT', 'SWEET'], hint: 'A tiny mushroom is ___ next to a pine tree!', fact: 'Giant redwoods grow tall while clover stays short!' },
];

const EXPLORER_WORDS: WordQuestionEntry[] = [
  { title: 'Planet Spelling', prompt: 'Pick the missing letter to spell a world orbiting a star:', letters: ['P', 'L', 'A', '_', 'E', 'T'], answer: 'N', wrong: ['R', 'M'], hint: 'Say PLA-NET slowly—hear the N in the middle!', fact: 'Earth is the third planet from the Sun!' },
  { title: 'Compound Word', prompt: 'Put SUN + FLOWER together. Which is a real compound word?', answer: 'SUNFLOWER', wrong: ['SUNWATER', 'FLOWERMOON'], hint: 'A tall yellow flower that turns to face the sun!', fact: 'Young sunflowers actually track the Sun across the sky each day!' },
  { title: 'Rhyme Bridge', prompt: 'Which word rhymes with BRIGHT and LIGHT?', answer: 'NIGHT', wrong: ['CLOUD', 'GREEN'], hint: 'Listen for the "-ight" ending sound!', fact: 'Rhyming words help poets and songwriters create catchy melodies!' },
  { title: 'Opposite Meaning', prompt: 'What is the opposite (antonym) of ANCIENT?', answer: 'MODERN', wrong: ['HEAVY', 'QUIET'], hint: 'Ancient means very old; its opposite means brand new or current.', fact: 'Antonyms are word pairs with opposite meanings, like hot and cold!' },
  { title: 'Forest Spelling', prompt: 'Pick the missing vowel for a green plant growing in woods:', letters: ['F', '_', 'R', 'N'], answer: 'E', wrong: ['O', 'U'], hint: 'It rhymes with TURN, spelled F - E - R - N!', fact: 'Ferns have lived on Earth for over 300 million years—since before dinosaurs!' },
  { title: 'Synonym Match', prompt: 'Which word is a synonym (similar meaning) for BRAVE?', answer: 'COURAGEOUS', wrong: ['SLEEPY', 'TINY'], hint: 'Think of a hero stepping into an unknown forest!', fact: 'Synonyms give writers colorful ways to express similar ideas!' },
  { title: 'Tricky Plural', prompt: 'One LEAF fell on the trail. What is the plural for many?', answer: 'LEAVES', wrong: ['LEAFS', 'LEAFES'], hint: 'Words ending in "-f" often change to "-ves"!', fact: 'Wolf → wolves and shelf → shelves follow that same spelling pattern!' },
  { title: 'Compound Trail', prompt: 'Combine RAIN + BOW into one colorful sky word:', answer: 'RAINBOW', wrong: ['BOWCLOUD', 'RAINSNOW'], hint: 'Sunlight shining through raindrops creates an arc in the sky!', fact: 'A rainbow actually has seven blended color bands: red through violet!' },
  { title: 'Prefix Power', prompt: 'Add a prefix to LOCK so it means "open the lock again":', answer: 'UNLOCK', wrong: ['PRELOCK', 'MISLOCK'], hint: 'Think of "un-" as reversing an action, like untie or unwrap!', fact: 'Adding "un-" flips a verb or adjective to its opposite!' },
  { title: 'Stream Spelling', prompt: 'Choose the missing vowel in this rushing brook word:', letters: ['S', 'T', 'R', '_', 'A', 'M'], answer: 'E', wrong: ['O', 'U'], hint: 'Think of "ea" making a long E sound, as in DREAM!', fact: 'Mountain streams join together to form wide flowing rivers!' },
  { title: 'Compound Bug', prompt: 'Combine DRAGON + FLY into a shimmering pond insect:', answer: 'DRAGONFLY', wrong: ['FLYDRAGON', 'BEEFLY'], hint: 'It hovers over reeds like a tiny helicopter!', fact: 'Dragonflies can fly forward, backward, and even upside down!' },
  { title: 'Synonym Treasure', prompt: 'Which word means almost the same as ENORMOUS?', answer: 'GIGANTIC', wrong: ['FRAGILE', 'NARROW'], hint: 'Think of a giant towering redwood tree!', fact: 'Coast redwood trees grow taller than a 30-story building!' },
  { title: 'Suffix Helper', prompt: 'Adding "-FUL" to CARE makes CAREFUL. What does "-FUL" mean?', answer: 'Full of', wrong: ['Without', 'Half of'], hint: 'Think of cheerful or helpful!', fact: 'Careful means taking full care so nobody trips!' },
  { title: 'Antonym Bridge', prompt: 'What is an antonym (opposite) for GENEROUS?', answer: 'SELFISH', wrong: ['KINDLY', 'CHEERFUL'], hint: 'Generous means eager to share; its opposite keeps everything!', fact: 'Learning antonyms sharpens reading comprehension quickly!' },
  { title: 'Silent Letter', prompt: 'Which letter is silent in the word KNIGHT?', answer: 'K', wrong: ['N', 'T'], hint: 'Look at the very first letter—we say "nite"!', fact: 'Centuries ago, people actually pronounced the K sound in knee and knight!' },
  { title: 'Compound Glow', prompt: 'Put FIRE + FLY together to name a glowing summer beetle:', answer: 'FIREFLY', wrong: ['STARBUG', 'GLOWANT'], hint: 'They blink soft yellow lights across meadows at dusk!', fact: 'Every firefly species flashes its own unique blinking pattern!' },
  { title: 'Plural Foxes', prompt: 'One FOX trotted past. What is the plural for two or more?', answer: 'FOXES', wrong: ['FOXS', 'FOXIES'], hint: 'Words ending in X add "-ES"!', fact: 'Words ending in s, x, z, ch, or sh add "-es" in the plural!' },
  { title: 'Homophone Pair', prompt: 'Choose the correct word: "The wind ___ through the pine branches."', answer: 'BLEW', wrong: ['BLUE', 'BLOO'], hint: 'One is a sky color; the other is the past tense of BLOW!', fact: 'Words that sound the same but have different spellings are homophones!' },
  { title: 'Action Verb', prompt: 'In "Clover leaped swiftly over the log," which word is the verb?', answer: 'LEAPED', wrong: ['LOG', 'SWIFTLY'], hint: 'A verb is the action word telling what Clover did!', fact: 'Strong verbs like dashed, bounded, and soared make stories vivid!' },
  { title: 'Describing Word', prompt: 'In "A mossy bridge crossed the brook," which word is an adjective?', answer: 'MOSSY', wrong: ['BRIDGE', 'CROSSED'], hint: 'An adjective describes a noun like "bridge"!', fact: 'Adjectives tell color, size, texture, or how many!' },
  { title: 'Prefix RE-', prompt: 'If you REVISIT a grove, what are you doing?', answer: 'Visiting again', wrong: ['Never visiting', 'Leaving quickly'], hint: 'Think of replay or rewrite!', fact: 'The prefix "re-" means doing something one more time!' },
  { title: 'Compass Word', prompt: 'Which missing letter completes the word for mossy stone directions?', letters: ['N', 'O', '_', 'T', 'H'], answer: 'R', wrong: ['S', 'L'], hint: 'Opposite of South on every trail compass!', fact: 'Moss often thrives on the cooler shaded sides of tree trunks!' },
  { title: 'Context Clue', prompt: 'Barnaby felt FAMISHED after hiking six steep miles. What does famished mean?', answer: 'Very hungry', wrong: ['Very sleepy', 'Freezing cold'], hint: 'Hiking all day builds up a giant appetite!', fact: 'Good readers use surrounding sentence clues to unlock new vocabulary!' },
  { title: 'Compound Boot', prompt: 'Put WATER + FALL together to name cascading cliff water:', answer: 'WATERFALL', wrong: ['FALLRAIN', 'RIVERDROP'], hint: 'Water tumbles down over mossy rocks!', fact: 'Waterfalls mist the air nearby, helping ferns and moss thrive!' },
  { title: 'Irregular Plural', prompt: 'One MOUSE nibbled a berry. What is the plural for many?', answer: 'MICE', wrong: ['MOUSES', 'MOUSIES'], hint: 'Some animals change their middle vowel instead of adding -S!', fact: 'Goose → geese and tooth → teeth are also irregular plurals!' },
  { title: 'Prefix PRE-', prompt: 'What does PREVIEW mean?', answer: 'Look ahead early', wrong: ['Forget later', 'Hide behind'], hint: 'Pre- means before, like preheat an oven!', fact: 'Prefixes at the start of words give instant clues to meaning!' },
];

const MASTER_WORDS: WordQuestionEntry[] = [
  { title: 'Academic Vocabulary', prompt: 'Owls and fireflies are NOCTURNAL. What does nocturnal mean?', answer: 'Active at night', wrong: ['Lives underwater', 'Migrates south'], hint: '"Noct-" comes from the Latin root meaning night!', fact: 'Animals active during daylight hours are called diurnal!' },
  { title: 'Prefix Nuance', prompt: 'Which prefix means "again" or "back" when added to CONSTRUCT or PLAY?', answer: 'RE-', wrong: ['UN-', 'DIS-'], hint: 'Think of RECONSTRUCT or REPLAY!', fact: 'Prefixes attach to the front of base words to shift their meaning!' },
  { title: 'Astronomy Spelling', prompt: 'Complete the word for a vast system of billions of stars:', letters: ['G', 'A', 'L', 'A', '_', 'Y'], answer: 'X', wrong: ['S', 'Z'], hint: 'The Milky Way is our home GALA_Y!', fact: 'Astronomers estimate there are trillions of galaxies in the observable universe!' },
  { title: 'Homophone Mastery', prompt: 'Choose the exact spelling: "The squirrels hid ___ acorns beneath the oak roots."', answer: 'THEIR', wrong: ['THERE', 'THEY’RE'], hint: 'Which spelling shows possession (belonging to them)?', fact: 'Homophones sound identical in speech yet carry distinct spellings and grammar roles!' },
  { title: 'Greek & Latin Roots', prompt: 'Knowing that "AQUA" means water, what is an AQUATIC ecosystem?', answer: 'A water habitat', wrong: ['A desert canyon', 'An icy mountaintop'], hint: 'Think of aquarium, aqueduct, and aquamarine!', fact: 'Over 60% of English academic and science terms come from Latin or Greek roots!' },
  { title: 'Context Clues', prompt: 'Lantern fireflies emit a LUMINOUS glow across the twilight marsh. What does luminous mean?', answer: 'Glowing brightly', wrong: ['Completely silent', 'Rough and spiky'], hint: 'Think of illuminate or lumen (light)!', fact: 'Bioluminescent creatures produce light through gentle chemical reactions!' },
  { title: 'Greek Root BIO-', prompt: 'In biology and biome, what does the Greek root "BIO-" signify?', answer: 'Life', wrong: ['Stone', 'Speed'], hint: 'Think of biography (story of a life) or biosphere!', fact: 'Earth’s biosphere includes every zone where living organisms thrive!' },
  { title: 'Figurative Idiom', prompt: 'If a rare comet appears "once in a blue moon", how often does it happen?', answer: 'Very rarely', wrong: ['Every single night', 'Only underwater'], hint: 'A second full moon inside one calendar month does not happen often!', fact: 'Idioms carry figurative meanings beyond the literal definitions of each word!' },
  { title: 'Suffix Logic', prompt: 'What does adding "-LESS" to FEAR or CLOUD mean?', answer: 'Without', wrong: ['Full of', 'Before'], hint: 'Cloudless sky = a sky ___ clouds!', fact: 'Suffixes like "-less" and "-ful" often turn nouns into descriptive adjectives!' },
  { title: 'Greek Root CHRON-', prompt: 'In chronological and chronicle, what does "CHRON-" mean?', answer: 'Time', wrong: ['Color', 'Rock'], hint: 'Events in chronological order follow the timeline from earliest to latest!', fact: 'Marine chronometers helped historic sailors navigate across oceans!' },
  { title: 'Greek Root GEO-', prompt: 'What does the root "GEO-" mean in geography and geology?', answer: 'Earth', wrong: ['Heat', 'Sound'], hint: 'Geology is the scientific study of Earth’s rocks and crust!', fact: 'Geothermal energy taps natural heat stored deep beneath Earth’s crust!' },
  { title: 'Greek Root THERM-', prompt: 'In thermometer and thermal spring, what does "THERM-" refer to?', answer: 'Heat', wrong: ['Light', 'Gravity'], hint: 'A thermos keeps cocoa warm by trapping thermal energy!', fact: 'Desert reptiles sunbathe on boulders to regulate their body heat!' },
  { title: 'Context Vocabulary', prompt: 'After heavy rains, the mossy trail became SERENE and tranquil. What does serene mean?', answer: 'Calm and peaceful', wrong: ['Stormy and loud', 'Steep and rocky'], hint: 'Both tranquil and peaceful point right to the tone!', fact: 'Quiet forest glades reduce stress hormones in both humans and wildlife!' },
  { title: 'Literary Device', prompt: 'Which figure of speech compares two things WITHOUT using "like" or "as"?', answer: 'Metaphor', wrong: ['Simile', 'Alliteration'], hint: '"The canopy was an emerald cathedral" is an example!', fact: 'Writers weave metaphors to paint vivid imagery in a reader’s imagination!' },
  { title: 'Precision Spelling', prompt: 'Select the missing consonant in a shelter protecting plants from frost:', letters: ['C', 'A', '_', 'O', 'P', 'Y'], answer: 'N', wrong: ['M', 'R'], hint: 'The sunlit leafy roof high above a rainforest floor!', fact: 'Rainforest canopies harbor more than half of the world’s terrestrial species!' },
  { title: 'Greek Root TELE-', prompt: 'In telescope and telegraph, what does "TELE-" mean?', answer: 'Far away', wrong: ['Underground', 'Circular'], hint: 'A telescope lets astronomers inspect stars light-years away!', fact: 'Galileo improved early refracting telescopes in 1609 to spot Jupiter’s moons!' },
  { title: 'Greek Root PHOTO-', prompt: 'What does "PHOTO-" mean in photograph and photosynthesis?', answer: 'Light', wrong: ['Leaf', 'Motion'], hint: 'Plants require sunlight to drive photosynthesis!', fact: 'A camera’s sensor literally paints images from captured photons of light!' },
  { title: 'Synonym Precision', prompt: 'Which word is the closest synonym to RESILIENT?', answer: 'Adaptable & tough', wrong: ['Delicate & brittle', 'Reluctant & timid'], hint: 'Wildflowers that rebound after storms are resilient!', fact: 'Diverse ecosystems stay far more resilient against droughts and blights!' },
  { title: 'Homophone Accuracy', prompt: 'Pick the correct word: "The rangers checked ___ compasses before crossing the ridge."', answer: 'THEIR', wrong: ['THERE', 'THEY’RE'], hint: 'Does it mean "belonging to the rangers"?', fact: 'Possessive pronouns like their, its, and whose never take an apostrophe!' },
  { title: 'Latin Root TERR-', prompt: 'Knowing "TERRA" means land, what is a TERRARIUM?', answer: 'A glass land garden', wrong: ['A deep ocean trench', 'A weather balloon'], hint: 'Compare terrarium (land) to aquarium (water)!', fact: 'Sealed moss terrariums recycle their own water vapor indefinitely!' },
  { title: 'Idiom Nuance', prompt: 'What does "weather the storm" figuratively mean?', answer: 'Endure a tough time', wrong: ['Predict tomorrow’s rain', 'Open an umbrella'], hint: 'Ancient oaks bend in gales and stay standing afterward!', fact: 'Many English idioms originated from sailing and forestry!' },
  { title: 'Grammar Distinction', prompt: 'Choose the right word: "Calm forest streams ___ hikers with gentle sound."', answer: 'SOOTHE', wrong: ['SOOTH', 'SOOTHED'], hint: 'Present-tense plural verb with an E at the end!', fact: 'Reading sentences aloud helps catch missing silent-E endings!' },
  { title: 'Greek Root HYDRO-', prompt: 'What does "HYDRO-" refer to in hydrology and hydroelectric dam?', answer: 'Water', wrong: ['Air', 'Magnet'], hint: 'Hydrogen literally means "water-former"!', fact: 'Hydroelectric turbines generate clean electricity from flowing river elevation!' },
  { title: 'Analogy Logic', prompt: 'ACORN is to OAK TREE as SEEDLING is to...', answer: 'SAPLING', wrong: ['BOULDER', 'FEATHER'], hint: 'Think of the young life stage growing into a tree!', fact: 'Analogies compare parallel relationships between word pairs!' },
  { title: 'Prefix ANTI-', prompt: 'What does the Greek prefix "ANTI-" signify?', answer: 'Opposite or against', wrong: ['Inside or beneath', 'Double or twin'], hint: 'Think of antifreeze or Antarctica (opposite the Arctic)!', fact: 'Knowing roots helps you decode unfamiliar science terms on sight!' },
  { title: 'Root ASTR-', prompt: 'In astronomy, asterisk, and astronaut, what does "ASTR-" mean?', answer: 'Star', wrong: ['Cloud', 'River'], hint: 'Look at the little star symbol (*) called an asterisk!', fact: 'Ancient navigators mapped constellations to steer ships across open seas!' },
];

const ADULT_WORDS: WordQuestionEntry[] = [
  { title: 'Logical Fallacy', prompt: 'Distorting an opponent’s argument into an easier caricature to attack is a...', answer: 'Straw man fallacy', wrong: ['Socratic irony', 'Modus ponens'], hint: 'Think of knocking down a dummy made of straw instead of the real argument!', fact: 'Spotting straw man arguments helps keep debates grounded in what was actually claimed!' },
  { title: 'GRE Vocabulary', prompt: 'Something fleeting that lasts only a brief moment is described as...', answer: 'Ephemeral', wrong: ['Ubiquitous', 'Perennial'], hint: 'Mayflies and twilight rainbows are classic examples—short-lived!', fact: 'Ephemeral derives from Greek "ephemeros", meaning lasting only a day!' },
  { title: 'Cognitive Bias', prompt: 'Continuing a failing project solely because of past time or money already spent is the...', answer: 'Sunk cost fallacy', wrong: ['Halo effect', 'Dunning-Kruger effect'], hint: 'Rational decisions weigh future costs and benefits, not unrecoverable past spend!', fact: 'Behavioral economists show framing unrecoverable losses separately reduces sunk cost traps!' },
  { title: 'Rhetorical Device', prompt: 'Reversing grammatical structure across two clauses ("Ask not what your country...") is...', answer: 'Chiasmus', wrong: ['Oxymoron', 'Euphemism'], hint: 'Named after the Greek letter Chi (X) because the concepts cross over in AB:BA order!', fact: 'Chiasmus creates memorable symmetry in speeches, essays, and aphorisms!' },
  { title: 'Precision Lexicon', prompt: 'A speech or writing style that uses very few words yet packs clear meaning is...', answer: 'Laconic', wrong: ['Verbose', 'Loquacious'], hint: 'Named after Sparta’s region (Laconia), famous for ultra-brief replies!', fact: 'When warned "If I invade, I will raze your city," Spartans famously sent back one word: "If."' },
  { title: 'Causal Reasoning', prompt: 'Assuming Event A caused Event B merely because A happened before B commits...', answer: 'Post hoc fallacy', wrong: ['Circular tautology', 'Ad populum'], hint: 'Short for Latin "post hoc ergo propter hoc" ("after this, therefore because of this")!', fact: 'Establishing causality requires ruling out coincidence and confounding variables!' },
  { title: 'Academic Nuance', prompt: 'Intentionally using vague or ambiguous language to avoid committing to a stance is...', answer: 'Equivocation', wrong: ['Exhortation', 'Elucidation'], hint: 'Notice the root "equi-" (equal) + "voc-" (voice)—leaning two ways at once!', fact: 'Clear technical writing avoids equivocation by defining key terms consistently!' },
  { title: 'GRE Precision', prompt: 'Praising someone insincerely or flattering authority purely for personal gain describes a...', answer: 'Sycophant', wrong: ['Iconoclast', 'Stoic'], hint: 'The opposite of an independent critic—excessively obsequious!', fact: 'Originally an ancient Greek legal term for an opportunistic informant!' },
  { title: 'Rhetoric & Understatement', prompt: 'Affirming a positive point by negating its opposite ("not unremarkable") is...', answer: 'Litotes', wrong: ['Hyperbole', 'Anaphora'], hint: 'Deliberate understatement used for ironic or subtle emphasis!', fact: 'Saying "no small feat" or "not bad at all" are everyday examples of litotes!' },
  { title: 'Scholarly Antonym', prompt: 'Which word is the sharpest antonym of CACOPHONY (harsh, jarring noise)?', answer: 'Euphony', wrong: ['Discord', 'Dissonance'], hint: 'Greek "eu-" means good/pleasant + "phon-" means sound!', fact: 'Poets balance euphony and cacophony to match sound texture to mood!' },
  { title: 'Argument Logic', prompt: 'Framing two extremes as the only options when nuanced middle paths exist is a...', answer: 'False dilemma', wrong: ['Inductive proof', 'Steel-manning'], hint: 'Also known as black-and-white or either/or thinking!', fact: 'Steel-manning is the opposite habit—addressing the strongest version of an opposing view!' },
  { title: 'Epistemology Root', prompt: 'In philosophy, what does EMPIRICAL evidence strictly rely upon?', answer: 'Observation & data', wrong: ['Pure intuition alone', 'Mythic authority'], hint: 'Science tests hypotheses against measurable sensory experiment!', fact: 'Rationalism and empiricism joined forces to shape the modern scientific method!' },
  { title: 'Vocabulary Nuance', prompt: 'Present everywhere simultaneously, like smartphones or Wi-Fi signals, means...', answer: 'Ubiquitous', wrong: ['Esoteric', 'Clandestine'], hint: 'From Latin "ubique", meaning everywhere!', fact: 'Esoteric is nearly the opposite—understood by only a small specialized circle!' },
  { title: 'Logical Relevance', prompt: 'Attacking a speaker’s personal character rather than addressing their claim is an...', answer: 'Ad hominem', wrong: ['A priori proof', 'Syllogism'], hint: 'Latin for "to the person" rather than to the argument!', fact: 'Evaluating arguments independently of their author helps reduce bias in peer review!' },
  { title: 'Cognitive Bias II', prompt: 'Favoring evidence that reinforces existing beliefs while discounting counterevidence is...', answer: 'Confirmation bias', wrong: ['Availability heuristic', 'Regression fallacy'], hint: 'People naturally seek confirmation over falsification unless trained to test!', fact: 'Pre-registering research hypotheses helps scientists curb confirmation bias!' },
  { title: 'Latin Distinction', prompt: 'In academic writing, when should you write "e.g." rather than "i.e."?', answer: 'To give examples', wrong: ['To mean "in other words"', 'To cite an ending page'], hint: 'E.g. = exempli gratia ("for sake of example"); i.e. = id est ("that is")!', fact: 'A quick mnemonic: "e.g." sounds like "example given", while "i.e." means "in essence"!' },
  { title: 'GRE Word Study', prompt: 'Reforming or stubbornly refusing to change one’s mind despite evidence is...', answer: 'Intransigent', wrong: ['Amenable', 'Pliable'], hint: 'Think of unwilling to compromise or meet halfway!', fact: 'Root "transigere" means to come to an agreement; "in-" negates it!' },
  { title: 'Etymology Precision', prompt: 'What does the prefix "PAN-" signify in panacea, pandemic, and panorama?', answer: 'All or every', wrong: ['Half or partial', 'Hidden beneath'], hint: 'A panorama reveals the entire surrounding view!', fact: 'Panacea literally comes from Greek roots meaning a cure for all ills!' },
  { title: 'Rhetorical Structure', prompt: 'Repeating the exact same opening phrase across consecutive clauses ("We shall fight...") is...', answer: 'Anaphora', wrong: ['Metonymy', 'Zeugma'], hint: 'Anaphora builds cadence and momentum at the start of successive sentences!', fact: 'Winston Churchill and Dr. Martin Luther King Jr. famously used anaphora for rhythmic impact!' },
  { title: 'Semantic Precision', prompt: 'Using "enervate" accurately means to...', answer: 'Weaken or drain energy', wrong: ['Electrify or excite', 'Preserve indefinitely'], hint: 'Watch out! Despite looking like "energy", it means taking strength AWAY!', fact: 'Latin "ex-" (out of) + "nervus" (sinew/strength) explains why enervate means to sap vigor!' },
  { title: 'Deductive Form', prompt: '"All A are B; X is A; therefore X is B" illustrates a classic...', answer: 'Deductive syllogism', wrong: ['Anecdotal leap', 'Equivocation'], hint: 'Aristotle formalized this three-part logical inference structure!', fact: 'In valid deduction, true premises strictly guarantee a true conclusion!' },
  { title: 'Precision Usage', prompt: 'Choose the grammatically accurate sentence using AFFECT vs. EFFECT:', answer: 'Sleep affects focus', wrong: ['Sleep effects focus', 'Focus has an affect'], hint: 'AFFECT is usually the Action verb; EFFECT is usually the End result noun!', fact: 'A helpful exception: "to effect change" formally means to bring change about!' },
  { title: 'Statistical Literacy', prompt: 'Misinterpreting an unlikely streak of independent coin flips as "due" to balance out is...', answer: 'Gambler’s fallacy', wrong: ['Base-rate mastery', 'Bayes’ update'], hint: 'Coins have no memory—each fair flip stays 50/50!', fact: 'Independent random events never owe compensation for earlier streaks!' },
  { title: 'Literary Tone', prompt: 'A biting, cynical disbelief in human sincerity or noble motives is called...', answer: 'Sardonicism', wrong: ['Ebullience', 'Panegyric'], hint: 'Closely allied with grim, mocking irony—not glowing praise (panegyric)!', fact: 'Ancient Greeks linked "sardonic" to a bitter Sardinian herb!' },
];

function buildWordPuzzle(
  id: string,
  tileX: number,
  tileY: number,
  isBonusChest: boolean,
  ageTier: AgeTier,
  seed: number,
  levelNumber: number
): GatePuzzle {
  const idxSeed = Math.abs(seed) + Math.max(0, levelNumber - 1);

  if (ageTier === 'sprout') {
    // 2 out of 3 Sprout word gates use letter tiles; 1 out of 3 uses simple rhyme/opposite vocab
    if (idxSeed % 3 === 2) {
      const vocab = SPROUT_SIMPLE_VOCAB[idxSeed % SPROUT_SIMPLE_VOCAB.length];
      const { choices, correctIndex } = makeChoices(
        { label: vocab.answer },
        [{ label: vocab.wrong[0] }, { label: vocab.wrong[1] }],
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'words',
        title: vocab.title,
        prompt: vocab.prompt,
        choices,
        correctIndex,
        hint: vocab.hint,
        funFact: vocab.fact,
      };
    }

    const item = SPROUT_LETTER_WORDS[idxSeed % SPROUT_LETTER_WORDS.length];
    const letters = item.word.map((ch, idx) => (idx === item.blankIdx ? '_' : ch));
    const { choices, correctIndex } = makeChoices(
      { label: item.answer },
      [{ label: item.wrong[0] }, { label: item.wrong[1] }],
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'words',
      title: isBonusChest ? 'Letter Chest' : 'Word Woods Gate',
      prompt: item.clue,
      visualAid: {
        kind: 'wordTiles',
        letters,
      },
      choices,
      correctIndex,
      hint: item.hint,
      funFact: item.fact,
    };
  }

  const pool =
    ageTier === 'explorer'
      ? EXPLORER_WORDS
      : ageTier === 'master'
        ? MASTER_WORDS
        : ADULT_WORDS;
  const item = pool[idxSeed % pool.length];
  const { choices, correctIndex } = makeChoices(
    { label: item.answer },
    [{ label: item.wrong[0] }, { label: item.wrong[1] }],
    seed
  );

  return {
    id,
    targetTileX: tileX,
    targetTileY: tileY,
    isBonusChest,
    category: 'words',
    title: item.title,
    prompt: item.prompt,
    visualAid: item.letters
      ? {
          kind: 'wordTiles',
          letters: item.letters,
        }
      : undefined,
    choices,
    correctIndex,
    hint: item.hint,
    funFact: item.fact,
  };
}

const PATTERN_TOKENS: PatternToken[] = [
  { shape: 'star', color: '#F59E0B', label: 'Gold Star' },
  { shape: 'circle', color: '#10B981', label: 'Mint Circle' },
  { shape: 'triangle', color: '#3B82F6', label: 'Sky Triangle' },
  { shape: 'diamond', color: '#EC4899', label: 'Berry Diamond' },
  { shape: 'hexagon', color: '#8B5CF6', label: 'Plum Hexagon' },
];

const SCIENCE_BANK: Record<
  AgeTier,
  Array<{
    title: string;
    prompt: string;
    answer: string;
    wrong: [string, string];
    hint: string;
    fact: string;
  }>
> = {
  sprout: [
    { title: 'Plant Helper', prompt: 'What do little seeds need to grow into tall plants?', answer: 'Water & Sun', wrong: ['Rocks & Snow', 'Loud Bells'], hint: 'Think of rain drops and warm sun!', fact: 'Every seed holds a tiny baby plant waiting for water!' },
    { title: 'Pond Pal', prompt: 'Which animal hops on green lily pads in a pond?', answer: 'Frog', wrong: ['Camel', 'Polar Bear'], hint: 'It says ribbit and has webbed feet!', fact: 'Frogs can leap twenty times farther than their own body!' },
    { title: 'Night Sky', prompt: 'What bright round circle glows high in the night sky?', answer: 'The Moon', wrong: ['A Pine Cone', 'A Mud Puddle'], hint: 'Astronauts visited its dusty craters!', fact: 'The Moon shines at night because it reflects sunlight!' },
    { title: 'Cozy Home', prompt: 'Where does a bird build a safe nest for its eggs?', answer: 'In tree branches', wrong: ['Deep underwater', 'Inside lava'], hint: 'Look high up in leafy trees!', fact: 'Birds weave twigs, moss, and soft grass into cozy bowls!' },
    { title: 'Five Senses', prompt: 'Which body part do foxes use to hear tiny footsteps?', answer: 'Ears', wrong: ['Tail', 'Paws'], hint: 'Foxes have big pointy ___ on top of their heads!', fact: 'A fox can hear a mouse moving softly under snow!' },
    { title: 'Rainy Sky', prompt: 'Where do raindrops fall from before watering the forest?', answer: 'Clouds', wrong: ['Acorn shells', 'Tree roots'], hint: 'Look up at fluffy gray puffs in the sky!', fact: 'Clouds are made of millions of tiny water droplets!' },
    { title: 'Butterfly Wing', prompt: 'What crawling critter turns into a colorful butterfly?', answer: 'Caterpillar', wrong: ['Tadpole', 'Kitten'], hint: 'It munches green leaves before resting in a cozy chrysalis!', fact: 'Butterflies taste sweet flowers right through their tiny feet!' },
    { title: 'Warm Coat', prompt: 'What covers a sheep or bunny to keep it cozy in chilly air?', answer: 'Soft fur or wool', wrong: ['Shiny pebbles', 'Pine needles'], hint: 'Petting a bunny feels super soft!', fact: 'Winter fur coats grow thicker when days turn frosty!' },
    { title: 'Sweet Honey', prompt: 'Which buzzing bug visits bright flowers to make honey?', answer: 'Honeybee', wrong: ['Spider', 'Turtle'], hint: 'Black and yellow stripes with tiny wings!', fact: 'Bees carry golden pollen dust from blossom to blossom!' },
    { title: 'Autumn Leaves', prompt: 'In which cool season do maple leaves turn red and gold and fall?', answer: 'Autumn (Fall)', wrong: ['Summer', 'Spring'], hint: 'Pumpkins and acorns appear during this season!', fact: 'Trees drop leaves to save energy for snowy winter days!' },
    { title: 'Five Senses Nose', prompt: 'Which sense helps a bear find sweet ripe berries far away?', answer: 'Smell', wrong: ['Tasting rocks', 'Counting stars'], hint: 'Bears sniff the breeze with their wet nose!', fact: 'A bear can smell yummy berries from miles down the trail!' },
    { title: 'Snowy Water', prompt: 'What happens to an ice cube if you leave it in warm sunshine?', answer: 'It melts into water', wrong: ['It turns into wood', 'It bounces away'], hint: 'Ice is just frozen water!', fact: 'Warm sunlight turns chilly ice right back into splashing water!' },
    { title: 'Ocean Giant', prompt: 'Which huge friendly mammal sings songs deep in the ocean?', answer: 'Whale', wrong: ['Robin', 'Squirrel'], hint: 'It spouts air at the ocean surface like Nimbus!', fact: 'The blue whale is the biggest animal ever known on Earth!' },
    { title: 'Pond Baby', prompt: 'What wiggly water swimmer grows legs and becomes a frog?', answer: 'Tadpole', wrong: ['Chick', 'Acorn'], hint: 'It swims with a tail before hopping out onto lily pads!', fact: 'Tadpoles breathe with gills underwater before growing lungs!' },
    { title: 'Tree Trunk', prompt: 'What rough brown coat wraps around the outside of a tree trunk?', answer: 'Bark', wrong: ['Feathers', 'Scales'], hint: 'It protects the tree like sturdy armor!', fact: 'Woodpeckers tap gently on tree bark looking for hidden bugs!' },
    { title: 'Daytime Star', prompt: 'What giant yellow star keeps our forest bright and warm each day?', answer: 'The Sun', wrong: ['Jupiter', 'The North Wind'], hint: 'Always wear sunglasses instead of staring straight at it!', fact: 'Sunlight takes only about eight minutes to zip from the Sun to Earth!' },
    { title: 'Acorn Secret', prompt: 'If you plant an acorn in soft forest soil, what can it grow into?', answer: 'An oak tree', wrong: ['A river stone', 'A butterfly'], hint: 'Squirrels bury them all around oak woods!', fact: 'A mighty oak tree starts from one acorn smaller than your thumb!' },
    { title: 'Nocturnal Sound', prompt: 'When do fireflies and starry owls come out to glow and explore?', answer: 'At night', wrong: ['At noon lunch', 'Inside snowstorms'], hint: 'Their lantern lights shine best in the dark!', fact: 'Fireflies glow without getting hot—they make cool magic light!' },
    { title: 'Root Job', prompt: 'Which hidden part of a tree holds it steady under the ground?', answer: 'Roots', wrong: ['Petals', 'Acorns'], hint: 'They spread deep beneath the soft mossy soil!', fact: 'Roots drink rainwater from the soil like hidden straws!' },
    { title: 'Turtle Home', prompt: 'What hard dome protects Comet the turtle from bumps and rain?', answer: 'Its shell', wrong: ['A wool hat', 'A maple leaf'], hint: 'Turtles carry this cozy shield everywhere they go!', fact: 'A turtle cannot climb out of its shell—it is joined to its ribs!' },
    { title: 'Rainbow Maker', prompt: 'What two things make a rainbow shine across the sky?', answer: 'Rain and sunlight', wrong: ['Mud and wind', 'Rocks and fog'], hint: 'Look up when sunshine peeks through raindrops!', fact: 'White sunlight actually holds red, orange, yellow, green, blue, and violet!' },
    { title: 'Spider Web', prompt: 'What silky thread do garden spiders spin between branches?', answer: 'A web', wrong: ['A paper kite', 'A mud brick'], hint: 'Morning dew makes it sparkle like silver!', fact: 'Spider silk is super thin yet stronger than steel of the same thickness!' },
  ],
  explorer: [
    { title: 'Solar System', prompt: 'Which giant planet is famous for its sparkling icy rings?', answer: 'Saturn', wrong: ['Mars', 'Mercury'], hint: 'Its name starts with S and you can spot its rings with a telescope!', fact: 'Saturn is mostly gas and is lighter than water for its size!' },
    { title: 'States of Matter', prompt: 'When frozen ice warms up in the sun, what does it turn into?', answer: 'Liquid water', wrong: ['Solid stone', 'Dry sand'], hint: 'Solid ice melts into something you can splash in!', fact: 'Water appears naturally on Earth as solid ice, liquid water, and gas vapor!' },
    { title: 'Plant Science', prompt: 'Which part of a tree drinks water and nutrients from underground soil?', answer: 'Roots', wrong: ['Leaves', 'Petals'], hint: 'They spread beneath the grass like underground straws!', fact: 'Deep tree roots anchor trunks against wind and hold soil in place!' },
    { title: 'Magnetic Pull', prompt: 'Which material is attracted strongly to a compass magnet?', answer: 'Iron nail', wrong: ['Wooden twig', 'Rubber leaf'], hint: 'Earth’s core and compass needles both rely on this metal!', fact: 'Migrating birds can actually sense Earth’s magnetic field to navigate!' },
    { title: 'Cloud Cycle', prompt: 'When warm sunlight turns puddle water into rising invisible gas, that is called...', answer: 'Evaporation', wrong: ['Hibernation', 'Freezing'], hint: 'The water "escapes" upward as vapor into the sky!', fact: 'Evaporation, condensation, and rain keep Earth’s rivers flowing!' },
    { title: 'Forest Adaptation', prompt: 'Why do brown speckled fawns stay motionless in dappled fern shadows?', answer: 'Camouflage', wrong: ['Photosynthesis', 'Magnetism'], hint: 'Their spots blend into sunlight patterns so predators walk right past!', fact: 'Chameleons, owls, and fawns all use camouflage to hide in plain sight!' },
    { title: 'Red Planet', prompt: 'Why does Mars glow rusty red in the night sky?', answer: 'Iron dust on its surface', wrong: ['Red ocean waves', 'Giant lava waterfalls'], hint: 'Think of rusty iron nails turning reddish-orange!', fact: 'Mars has the tallest volcano in the solar system—Olympus Mons!' },
    { title: 'Decomposer Team', prompt: 'How do mushrooms and beetles help fallen forest logs?', answer: 'Recycle them into soil', wrong: ['Turn them to granite', 'Freeze them solid'], hint: 'Nature’s cleanup crew returns nutrients to young trees!', fact: 'Without decomposers, forests would pile up with dead leaves and branches!' },
    { title: 'Friction Stop', prompt: 'Why do rubber hiking boots grip slippery stones better than smooth ice skates?', answer: 'More friction', wrong: ['Extra gravity', 'Stronger magnetism'], hint: 'Rough textures rub together to slow sliding down!', fact: 'Friction keeps bicycle tires and sneakers from slipping on trails!' },
    { title: 'Hibernation Nap', prompt: 'Why do black bears and chipmunks sleep deeply through snowy winters?', answer: 'To save energy', wrong: ['To grow wings', 'Because rivers boil'], hint: 'Food like berries and bugs is scarce under deep snow!', fact: 'A hibernating groundhog’s heartbeat slows from 80 beats to 5 beats a minute!' },
    { title: 'Pollination Helpers', prompt: 'What powdery yellow dust do bees carry from one flower to another?', answer: 'Pollen', wrong: ['Chalk dust', 'Sea salt'], hint: 'Without it, apple blossoms cannot grow into apples!', fact: 'Bats, hummingbirds, and butterflies are helpful pollinators too!' },
    { title: 'Sound Vibrations', prompt: 'What creates every sound—from frog ribbits to guitar strings?', answer: 'Vibrations', wrong: ['Static shadows', 'Pure darkness'], hint: 'Touch your throat softly while humming to feel it!', fact: 'Sound travels faster through solid wood or water than through open air!' },
    { title: 'Shadow Length', prompt: 'When are outdoor shadows the SHORTEST on a sunny day?', answer: 'Around noon', wrong: ['At sunrise', 'Just before sunset'], hint: 'Think of when the Sun shines high overhead!', fact: 'Ancient sundials told time cleanly by tracking shadow angles!' },
    { title: 'Earth Orbit', prompt: 'How long does it take Earth to complete ONE full trip around the Sun?', answer: 'One year (365 days)', wrong: ['One 24-hour day', 'One single week'], hint: 'Spinning on its axis takes a day; circling the Sun takes all 4 seasons!', fact: 'Earth zooms around the Sun at roughly 30 kilometers every second!' },
    { title: 'Herbivore Diet', prompt: 'Deer, rabbits, and tortoises eat only plants. What are they called?', answer: 'Herbivores', wrong: ['Carnivores', 'Magnetivores'], hint: 'Think of "herb", meaning green plant!', fact: 'Herbivores have flat back teeth made for grinding leaves and twigs!' },
    { title: 'Seed Dispersal', prompt: 'Why do dandelion fluff seeds look like tiny white umbrellas?', answer: 'To glide on wind', wrong: ['To dig deep tunnels', 'To attract lightning'], hint: 'Blowing on a dandelion sends dozens sailing across meadows!', fact: 'Other seeds travel by sticking to fuzzy fox fur or floating down streams!' },
    { title: 'Amphibian Life', prompt: 'Frogs and salamanders live both in water and on land. What animal group are they?', answer: 'Amphibians', wrong: ['Reptiles', 'Crustaceans'], hint: '"Amphi-" means both sides or both worlds!', fact: 'Healthy frogs are great signs of clean streams and wetlands!' },
    { title: 'Cloud Types', prompt: 'Which towering dark clouds bring summer thunder and heavy rain?', answer: 'Cumulonimbus', wrong: ['Cirrus wisps', 'Morning frost'], hint: '"Nimbus" is Latin for rainstorm cloud!', fact: 'Puffy fair-weather cotton clouds are called cumulus!' },
    { title: 'Tree Rings', prompt: 'How can forest scientists tell the age of a fallen oak trunk?', answer: 'Count growth rings', wrong: ['Count its roots', 'Weigh its bark'], hint: 'Each wide circle inside the wood marks one growing year!', fact: 'Wide rings tell scientists that year had plenty of warm sunshine and rain!' },
    { title: 'Gravity Pull', prompt: 'Why does a tossed acorn always curve back down toward the ground?', answer: 'Earth’s gravity pulls it', wrong: ['Air pressure pushes up', 'Clouds magnetize seeds'], hint: 'This invisible force keeps oceans and trees anchored to Earth!', fact: 'Gravity on the Moon is six times weaker, letting astronauts bounce high!' },
    { title: 'Nocturnal Vision', prompt: 'Why do owls have huge forward-facing eyes?', answer: 'To gather faint night light', wrong: ['To breathe underwater', 'To smell ripe acorns'], hint: 'Wider pupils catch tiny starlight glints through dark branches!', fact: 'Owls cannot roll their eyes sideways—that is why they turn their heads!' },
    { title: 'Wetland Filter', prompt: 'How do marsh reeds and moss beds help forest rivers?', answer: 'Filter muddy water clean', wrong: ['Freeze rivers in July', 'Stop rain clouds'], hint: 'Roots trap silt and absorb extra runoff gently!', fact: 'Wetlands also act like giant natural sponges that prevent floods!' },
  ],
  master: [
    { title: 'Photosynthesis', prompt: 'Green leaves absorb sunlight, water, and carbon dioxide to synthesize sugar and release...', answer: 'Oxygen', wrong: ['Liquid nitrogen', 'Argon vapor'], hint: 'It is the essential gas critters and humans breathe in!', fact: 'One mature leafy tree produces enough oxygen daily for up to four people!' },
    { title: 'Earth’s Axial Tilt', prompt: 'What primary factor causes Earth’s four seasons as it orbits the Sun?', answer: 'Earth’s 23.5° tilted axis', wrong: ['Lunar eclipse shadows', 'Ocean tide cycles'], hint: 'As Earth circles the Sun, one hemisphere leans toward sunlight more directly!', fact: 'When the Northern Hemisphere leans toward the Sun in June, the Southern Hemisphere experiences winter!' },
    { title: 'Food Web Pollinators', prompt: 'Why do orchards and meadow ecosystems depend heavily on bees and butterflies?', answer: 'They transfer pollen', wrong: ['They decompose granite', 'They generate ozone'], hint: 'Moving pollen between blossoms allows flowers to form seeds and fruit!', fact: 'Over 75% of flowering plant species rely on animal pollinators!' },
    { title: 'Gravity & Orbits', prompt: 'Which invisible force keeps the Moon orbiting Earth instead of flying into deep space?', answer: 'Gravity', wrong: ['Friction', 'Static electricity'], hint: 'Every object with mass pulls other objects toward itself!', fact: 'The Moon’s gravitational pull also creates twice-daily ocean tides on Earth!' },
    { title: 'Light Refraction', prompt: 'Why does sunlight split into rainbow colors inside mist or a glass prism?', answer: 'Wavelengths bend differently', wrong: ['Water freezes light', 'Air erases blue light'], hint: 'Violet bends more sharply than red when light slows down in water!', fact: 'Refraction causes a drinking straw in water to look slightly bent at the surface!' },
    { title: 'Condensation', prompt: 'When cool night air turns invisible water vapor into morning dew on grass blades, what occurred?', answer: 'Condensation', wrong: ['Erosion', 'Combustion'], hint: 'Gas cools back down into tiny liquid droplets!', fact: 'Condensation is also how droplets form on the outside of an ice-cold glass!' },
    { title: 'Chlorophyll Role', prompt: 'Which green pigment inside plant chloroplasts captures sunlight energy?', answer: 'Chlorophyll', wrong: ['Hemoglobin', 'Keratin'], hint: 'It reflects green wavelengths back to our eyes!', fact: 'In autumn, trees break down chlorophyll, revealing hidden yellow and orange pigments!' },
    { title: 'Rock Cycle', prompt: 'Deep heat and crushing pressure transform limestone into marble. What rock type is marble?', answer: 'Metamorphic', wrong: ['Sedimentary', 'Obsidian mist'], hint: '"Metamorph-" means changed in form!', fact: 'Igneous, sedimentary, and metamorphic rocks continuously recycle over millions of years!' },
    { title: 'Soil Nitrogen', prompt: 'Why do clover plants enrich poor meadow soil naturally?', answer: 'Root bacteria fix nitrogen', wrong: ['Leaves mine copper ore', 'Stems evaporate granite'], hint: 'Nitrogen is an essential fertilizer nutrient for new shoots!', fact: 'Legumes like clover form cozy partnerships with helpful soil bacteria!' },
    { title: 'Kinetic Energy', prompt: 'When a boulder begins rolling downhill, stored potential energy converts mainly into...', answer: 'Kinetic energy', wrong: ['Nuclear fusion', 'Lunar inertia'], hint: 'Kinetic comes from the Greek word for motion!', fact: 'Hydroelectric dams convert falling water’s kinetic energy into clean electricity!' },
    { title: 'Symbiosis Partnership', prompt: 'Lichens on bark combine a fungus (shelter) and algae (food). What relationship is this?', answer: 'Mutualism', wrong: ['Parasitism', 'Erosion'], hint: 'Both organisms mutually benefit together!', fact: 'Lichens can survive extreme Arctic cold and high alpine cliffs!' },
    { title: 'Atmosphere Shield', prompt: 'Which thin stratospheric gas layer shields Earth’s forests from harmful UV rays?', answer: 'Ozone layer', wrong: ['Argon mist', 'Granite crust'], hint: 'Made of three oxygen atoms bonded together (O₃)!', fact: 'International cooperation helped protect Earth’s ozone layer for future generations!' },
    { title: 'Erosion Forces', prompt: 'Over millennia, flowing rivers carve deep canyons through solid bedrock via...', answer: 'Erosion & weathering', wrong: ['Photosynthesis', 'Magnetization'], hint: 'Moving water and grit gradually wear down stone!', fact: 'Tree roots weave through riverbanks to slow soil erosion dramatically!' },
    { title: 'Cell Powerhouse', prompt: 'Which organelle inside plant and animal cells releases usable energy from sugars?', answer: 'Mitochondria', wrong: ['Ribosome shell', 'Vacuole sap'], hint: 'Often nicknamed the powerhouse of the cell!', fact: 'Active muscle cells pack thousands of mitochondria to power running and jumping!' },
    { title: 'Speed of Light vs Sound', prompt: 'Why do hikers see a distant lightning flash before hearing its thunder rumble?', answer: 'Light travels far faster', wrong: ['Thunder starts later', 'Clouds block light first'], hint: 'Light zips at ~300,000 km/s while sound moves ~343 m/s!', fact: 'Counting 3 seconds between flash and thunder means lightning was roughly 1 km away!' },
    { title: 'Bioluminescence', prompt: 'Fireflies and deep-sea jellyfish create light without heat via chemical reactions called...', answer: 'Bioluminescence', wrong: ['Sublimation', 'Distillation'], hint: '"Bio-" (life) + "lumen" (light)!', fact: 'Almost zero energy is wasted as heat during firefly bioluminescence!' },
    { title: 'Renewable Energy', prompt: 'Which energy source relies on sunlight hitting silicon solar panels without burning fuel?', answer: 'Solar photovoltaic power', wrong: ['Coal combustion', 'Diesel turbines'], hint: 'Photo- (light) + volt (electricity)!', fact: 'Solar panels work cleanly even in crisp mountain daylight!' },
    { title: 'Keystone Species', prompt: 'Why are beavers called a "keystone species" in woodland ecosystems?', answer: 'Dams create wetland habitats', wrong: ['They hibernate 10 years', 'They pollinate pine cones'], hint: 'Removing one keystone shifts an entire arch—and dozens of pond species!', fact: 'Beaver ponds filter runoff, store drought water, and shelter frogs, trout, and herons!' },
    { title: 'Circuit Conductors', prompt: 'Why are copper wires wrapped inside plastic insulation in electronics?', answer: 'Copper conducts, plastic insulates', wrong: ['Plastic magnetizes copper', 'Copper evaporates sparks'], hint: 'Metals let electrons flow freely while rubber/plastic keeps hands safe!', fact: 'Silver and copper are among the very best everyday electrical conductors!' },
    { title: 'Lunar Phases', prompt: 'Why does the Moon appear as a thin crescent one week and a bright circle later?', answer: 'We see shifting sunlit angles', wrong: ['Clouds erase half the Moon', 'Moon shrinks physically'], hint: 'Half the Moon is always lit by the Sun as it orbits Earth!', fact: 'A full lunar phase cycle takes about 29.5 days!' },
    { title: 'Food Pyramid Energy', prompt: 'Why are there far more blades of meadow grass than foxes or owls in a valley?', answer: 'Energy drops up each level', wrong: ['Foxes dislike sunlight', 'Grass eats carnivores'], hint: 'Only ~10% of energy passes cleanly to each higher consumer level!', fact: 'Producers like plants and algae capture sunlight to support the entire food web!' },
    { title: 'Air Pressure & Wind', prompt: 'What primarily causes forest breezes and global winds to blow across Earth?', answer: 'Uneven solar heating of air', wrong: ['Ocean whales swimming', 'Trees waving branches'], hint: 'Warm air rises (low pressure) and cooler air rushes in to fill the space!', fact: 'Coastal sea breezes flip direction cleanly between warm afternoons and cool nights!' },
  ],
  adult: [
    { title: 'Thermodynamics II', prompt: 'The Second Law of Thermodynamics states that in an isolated system, total entropy...', answer: 'Never decreases', wrong: ['Always drops to zero', 'Remains strictly constant'], hint: 'Heat flows spontaneously from hot to cold, increasing disorder over time.', fact: 'Boltzmann’s equation S = k ln W ties thermodynamic entropy to microscopic state counts!' },
    { title: 'Quantum Limits', prompt: 'Heisenberg’s Uncertainty Principle places a fundamental limit on simultaneously knowing a particle’s...', answer: 'Position & momentum', wrong: ['Mass & electric charge', 'Spin sign & baryon number'], hint: 'Think of Δx · Δp ≥ ħ / 2—not instrument flaws, but wave-packet duality!', fact: 'Tightly localizing a wave packet automatically widens its spread of spatial wavelengths!' },
    { title: 'Algorithm Complexity', prompt: 'What is the worst-case time complexity of Binary Search on a sorted array of n items?', answer: 'O(log n)', wrong: ['O(n²)', 'O(n log n)'], hint: 'Each comparison halves the remaining search space cleanly!', fact: 'Halving lets binary search locate 1 item among 1 billion sorted entries in ~30 steps!' },
    { title: 'Gene Editing Tech', prompt: 'In CRISPR-Cas9 gene editing, what directs the Cas9 enzyme to cut a specific DNA locus?', answer: 'A guide RNA sequence', wrong: ['A magnetic lipid bead', 'Random viral capsid spikes'], hint: 'Base-pairing complementarity guides Cas9 cleanly to its target!', fact: 'CRISPR evolved naturally as an adaptive bacterial immune defense against phages!' },
    { title: 'Game Theory', prompt: 'A state where no player can gain by unilaterally changing their own strategy is a...', answer: 'Nash equilibrium', wrong: ['Pareto frontier', 'Zero-sum minimax'], hint: 'Named after mathematician John Nash—mutual best responses!', fact: 'In the Prisoner’s Dilemma, the Nash equilibrium can still yield worse mutual outcomes than cooperation!' },
    { title: 'Information Theory', prompt: 'Claude Shannon defined entropy as a measure of a message’s average...', answer: 'Information unpredictability', wrong: ['Physical cable resistance', 'Clock frequency drift'], hint: 'Higher surprise = more bits needed to encode outcomes cleanly!', fact: 'Lossless compression algorithms like ZIP approach Shannon’s entropy bound!' },
    { title: 'Public-Key Crypto', prompt: 'In asymmetric cryptography, encrypting a message specifically so ONLY Bob can read it uses...', answer: 'Bob’s public key', wrong: ['Alice’s private key', 'Bob’s private key'], hint: 'Anyone can lock a padlock with Bob’s public key; only Bob’s private key unlocks it!', fact: 'Signing works in reverse—using your private key so anyone with your public key can verify authenticity!' },
    { title: 'Cell Energetics', prompt: 'Inside mitochondria, ATP synthase spins to make ATP powered directly by a...', answer: 'Proton H⁺ gradient', wrong: ['Sodium-potassium spike', 'Direct DNA hydrolysis'], hint: 'Chemiosmosis harvests protons pumped across the inner membrane!', fact: 'Your body recycles roughly its own weight in ATP molecules every single day!' },
    { title: 'Cosmology Redshift', prompt: 'Astronomers infer distant galaxies are receding faster the farther away they are due to...', answer: 'Cosmological redshift', wrong: ['Compton scattering dust', 'Solar wind drag'], hint: 'Expanding space stretches emitted photon wavelengths toward red!', fact: 'Edwin Hubble’s 1929 observations provided landmark evidence for an expanding universe!' },
    { title: 'Molecular Biology', prompt: 'According to biology’s Central Dogma, genetic information typically flows...', answer: 'DNA → mRNA → Protein', wrong: ['Protein → RNA → DNA', 'Lipid → DNA → Ribosome'], hint: 'Transcription copies DNA to mRNA, then ribosomes translate mRNA into polypeptides!', fact: 'Retroviruses use reverse transcriptase to convert RNA back into DNA!' },
    { title: 'Bayes’ Theorem', prompt: 'Bayes’ theorem mathematically updates the probability of a hypothesis using...', answer: 'Prior odds & new evidence', wrong: ['Mean without variance', 'Arbitrary null p-values'], hint: 'Posterior probability combines prior likelihood with observed evidence ratios!', fact: 'Bayesian inference powers medical diagnostics, spam filters, and autonomous sensor fusion!' },
    { title: 'Fluid Dynamics', prompt: 'Bernoulli’s principle explains why faster-moving inviscid fluid exerts...', answer: 'Lower static pressure', wrong: ['Higher static pressure', 'Zero kinetic energy'], hint: 'Energy conservation along a streamline trades pressure head for speed!', fact: 'Venturi carburetors and pressure-drop flow meters leverage Bernoulli’s trade-off cleanly!' },
    { title: 'Signal Processing', prompt: 'Decomposing a complex time-domain waveform into its constituent frequencies uses a...', answer: 'Fourier transform', wrong: ['Markov chain', 'Monte Carlo walk'], hint: 'Named after Joseph Fourier—turns time signals into frequency spectra!', fact: 'Every MP3 file, MRI scan, and Wi-Fi orthogonal subcarrier relies on Fast Fourier Transforms (FFT)!' },
    { title: 'Macroeconomics', prompt: 'Choosing Project A means forgoing the next-best alternative B. That forgone value is...', answer: 'Opportunity cost', wrong: ['Marginal utility', 'Deadweight tariff'], hint: 'Every resource allocation carries the hidden cost of its best unchosen path!', fact: 'Evaluating opportunity cost prevents comparing decisions solely against doing nothing!' },
    { title: 'Relativistic Physics', prompt: 'As an object accelerates close to light speed relative to an observer, its clock appears to...', answer: 'Run slower (dilate)', wrong: ['Run twice as fast', 'Reverse entropy'], hint: 'GPS satellites must correct both special and general relativistic time shifts daily!', fact: 'Without relativistic corrections, GPS positioning would drift by kilometers each day!' },
    { title: 'Machine Learning', prompt: 'When a model memorizes training noise and fails badly on unseen test data, it suffers from...', answer: 'Overfitting', wrong: ['Under-biasing', 'Gradient clipping'], hint: 'High variance fits random noise instead of generalizable patterns!', fact: 'Regularization, dropout, and cross-validation combat overfitting in modern neural nets!' },
    { title: 'Quantum Photons', prompt: 'Einstein explained the photoelectric effect by proving light delivers energy in discrete...', answer: 'Quanta (photons)', wrong: ['Continuous ether waves', 'Magnetic monopoles'], hint: 'Below a threshold frequency, even intense red light cannot eject electrons!', fact: 'This 1905 discovery earned Albert Einstein the 1921 Nobel Prize in Physics!' },
    { title: 'Neuroscience', prompt: 'Synapses strengthening through repeated firing ("neurons that fire together, wire together") is...', answer: 'Long-term potentiation', wrong: ['Myelin degradation', 'Refractory inhibition'], hint: 'LTP is a cellular mechanism behind learning and memory consolidation!', fact: 'Spaced repetition triggers stronger synaptic remodeling than single-night cramming!' },
    { title: 'Geophysics', prompt: 'Why do Earth’s strongest earthquakes and deep ocean trenches cluster along subduction zones?', answer: 'Dense oceanic plates sink', wrong: ['Tidal moons crack bedrock', 'Mantle freezes inward'], hint: 'One tectonic plate plunges beneath a lighter continental or oceanic plate!', fact: 'The Pacific Ring of Fire accounts for roughly 80% of the world’s largest earthquakes!' },
    { title: 'Epigenetics', prompt: 'How do cells with identical DNA differentiate stably into liver, skin, or neuron cells?', answer: 'Heritable gene regulation', wrong: ['Deleting unused genes', 'Mutating coding exons'], hint: 'Chemical tags (methylation, histones) switch genes on or off without rewriting DNA!', fact: 'Epigenetic marks dynamically tune gene expression across tissues and lifespans!' },
    { title: 'Microeconomics', prompt: 'When marginal cost equals marginal revenue (MC = MR), a competitive firm achieves...', answer: 'Profit maximization', wrong: ['Zero fixed overhead', 'Maximum unit volume'], hint: 'Producing past MC > MR loses money on each extra unit!', fact: 'Economists think "at the margin"—comparing the next single unit’s extra gain vs. cost!' },
    { title: 'Atmospheric Physics', prompt: 'What deflects large-scale hurricanes counterclockwise in the Northern Hemisphere?', answer: 'Coriolis effect', wrong: ['Solar wind pressure', 'Geothermal vents'], hint: 'Caused by Earth rotating faster near the equator than toward the poles!', fact: 'Hurricanes rarely form within 5° of the equator because the Coriolis force nears zero there!' },
    { title: 'Superconductors', prompt: 'Expelling magnetic field lines from inside a cooled superconductor is known as the...', answer: 'Meissner effect', wrong: ['Doppler shift', 'Rayleigh scattering'], hint: 'It enables stable magnetic levitation above a superconducting disc!', fact: 'Zero electrical resistance plus Meissner flux expulsion powers MRI magnets and maglev prototypes!' },
    { title: 'Computational Complexity', prompt: 'Problems verifiable quickly in polynomial time but not known to be quickly solvable belong to...', answer: 'Class NP', wrong: ['O(1) constant class', 'Halting decidable'], hint: 'Think Sudoku: hard to solve from scratch, effortless to check once filled!', fact: 'Whether P = NP remains one of mathematics’ unsolved $1 million Millennium Prize problems!' },
  ],
};

function buildScienceOrPatternPuzzle(
  id: string,
  tileX: number,
  tileY: number,
  isBonusChest: boolean,
  ageTier: AgeTier,
  seed: number,
  levelNumber: number
): GatePuzzle {
  const s = Math.abs(seed) + Math.max(0, levelNumber - 1);

  // Blend visual shape+color pattern sequences (25%) with rich science questions (75%)
  if (s % 4 === 0) {
    const tokens = shuffle(PATTERN_TOKENS, seed);
    const a = tokens[0];
    const b = tokens[1];
    const c = tokens[2];
    const d = tokens[3];
    let seq: PatternToken[];
    let answerToken: PatternToken;
    let hintText: string;

    if (ageTier === 'sprout') {
      seq = [a, b, a, b, a];
      answerToken = b;
      hintText = `Look at the back-and-forth beat: ${a.label}, ${b.label}, ${a.label}, ${b.label}...`;
    } else if (ageTier === 'explorer') {
      if ((s >> 1) % 2 === 0) {
        seq = [a, b, c, a, b];
        answerToken = c;
        hintText = `The pattern repeats in threes: ${a.label}, ${b.label}, ${c.label}!`;
      } else {
        seq = [a, b, b, a, b];
        answerToken = b;
        hintText = `Notice the 1-then-2 rhythm: ${a.label}, ${b.label}, ${b.label}!`;
      }
    } else {
      if ((s >> 1) % 2 === 0) {
        seq = [a, a, b, c, a, a, b];
        answerToken = c;
        hintText = `Notice the 4-beat block: two ${a.label}s, one ${b.label}, then one ${c.label}!`;
      } else {
        seq = [a, b, c, d, a, b];
        answerToken = c;
        hintText = `Four distinct runes cycle in order: ${a.label}, ${b.label}, ${c.label}, ${d.label}!`;
      }
    }

    const distractors = tokens
      .filter((t) => t.shape !== answerToken.shape)
      .slice(0, 2)
      .map((t) => ({ label: t.label, patternToken: t }));

    const { choices, correctIndex } = makeChoices(
      { label: answerToken.label, patternToken: answerToken },
      distractors,
      seed + 7
    );

    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'science',
      title: 'Pattern Lock',
      prompt:
        ageTier === 'sprout'
          ? 'What shape comes next in the line?'
          : ageTier === 'master' || ageTier === 'adult'
            ? 'Decode the multi-rune cycle to predict the missing symbol:'
            : 'Which shape & color completes the glowing pattern?',
      visualAid: {
        kind: 'pattern',
        patternSequence: seq,
      },
      choices,
      correctIndex,
      hint: hintText,
      funFact: 'Recognizing patterns is the secret heart of math, music, and nature!',
    };
  }

  const bank = SCIENCE_BANK[ageTier];
  const item = bank[s % bank.length];
  const { choices, correctIndex } = makeChoices(
    { label: item.answer },
    [{ label: item.wrong[0] }, { label: item.wrong[1] }],
    seed
  );

  return {
    id,
    targetTileX: tileX,
    targetTileY: tileY,
    isBonusChest,
    category: 'science',
    title: item.title,
    prompt: item.prompt,
    choices,
    correctIndex,
    hint: item.hint,
    funFact: item.fact,
  };
}

function buildSingleCandidatePuzzle(
  id: string,
  tileX: number,
  tileY: number,
  isBonusChest: boolean,
  ageTier: AgeTier,
  chosen: 'math' | 'words' | 'science',
  seed: number,
  levelNumber: number
): GatePuzzle {
  const puzzle =
    chosen === 'math'
      ? buildMathPuzzle(id, tileX, tileY, isBonusChest, ageTier, seed, levelNumber)
      : chosen === 'words'
        ? buildWordPuzzle(id, tileX, tileY, isBonusChest, ageTier, seed, levelNumber)
        : buildScienceOrPatternPuzzle(id, tileX, tileY, isBonusChest, ageTier, seed, levelNumber);

  const profile = DIFFICULTY_PROFILES[ageTier];
  return {
    ...puzzle,
    difficultyTier: ageTier,
    difficultyBadge: profile.badge,
  };
}

export function generatePuzzle(
  id: string,
  tileX: number,
  tileY: number,
  isBonusChest: boolean,
  ageTier: AgeTier,
  track: LearningTrack,
  seed: number,
  levelNumber = 1,
  preferredCategory?: 'math' | 'words' | 'science'
): GatePuzzle {
  const chosen: 'math' | 'words' | 'science' =
    track !== 'mixed'
      ? track
      : preferredCategory ??
        (['math', 'words', 'science'] as const)[Math.abs(seed) % 3];

  // Try linear prime-stepped candidate seeds so recent questions never repeat back-to-back
  let fallback: GatePuzzle | null = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const candidateSeed = Math.abs(seed) + attempt * 7919;
    const candidate = buildSingleCandidatePuzzle(
      id,
      tileX,
      tileY,
      isBonusChest,
      ageTier,
      chosen,
      candidateSeed,
      levelNumber
    );
    if (!fallback) fallback = candidate;
    const sig = getPuzzleSignature(candidate);
    if (!isPuzzlePromptRecent(sig)) {
      markPuzzlePromptSeen(sig);
      return candidate;
    }
  }

  // If the entire category deck rotated through recently, trim older half and use the freshest candidate
  const history = loadRecentPrompts();
  if (history.length > 12) {
    saveRecentPrompts(history.slice(Math.floor(history.length / 2)));
  }
  const finalPuzzle = fallback!;
  markPuzzlePromptSeen(getPuzzleSignature(finalPuzzle));
  return finalPuzzle;
}

export function isShapeKind(value: string): value is ShapeKind {
  return ['circle', 'triangle', 'star', 'hexagon', 'diamond'].includes(value);
}
