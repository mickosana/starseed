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
    summary: 'Short everyday words, visual star counting, and slower Read Aloud.',
    speechRate: 0.86,
  },
  explorer: {
    tier: 'explorer',
    label: 'Explorer',
    ageLabel: 'Ages 7–9',
    badge: 'Explorer · Ages 7–9',
    vocabularyLevel: 'Grade 2–4 Vocabulary & Multi-Digit Math',
    summary: 'Compound words, times tables, skip-counting, and habitat science.',
    speechRate: 0.94,
  },
  master: {
    tier: 'master',
    label: 'Master',
    ageLabel: 'Ages 10+',
    badge: 'Master · Ages 10+',
    vocabularyLevel: 'Academic Roots, Multi-Step Logic & Earth Science',
    summary: 'Greek/Latin roots, order of operations, algebra, fractions & ecosystems.',
    speechRate: 1.0,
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
  const variant = s % 6;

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

    const each = 2 + (s % 3);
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

    const firstMin = 15 + (s % 3) * 5;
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

  // Variant 5: Multi-digit rate / ratio word problem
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
  {
    title: 'Rhyme Time',
    prompt: 'Which word rhymes with CAT?',
    answer: 'HAT',
    wrong: ['SUN', 'BUG'],
    hint: 'They both end with "-AT"!',
    fact: 'Rhyming words sound alike at the end!',
  },
  {
    title: 'Opposite Word',
    prompt: 'What is the opposite of HOT?',
    answer: 'COLD',
    wrong: ['RED', 'BIG'],
    hint: 'Ice cream and snow feel very ___!',
    fact: 'Hot and cold are opposites!',
  },
  {
    title: 'Opposite Way',
    prompt: 'What is the opposite of UP?',
    answer: 'DOWN',
    wrong: ['FAST', 'TALL'],
    hint: 'When a leaf falls from a tree, it goes ___!',
    fact: 'Knowing opposites helps us describe the world!',
  },
  {
    title: 'Rhyme Bridge',
    prompt: 'Which word rhymes with BUG?',
    answer: 'HUG',
    wrong: ['FOX', 'TOP'],
    hint: 'Listen for the "-UG" sound!',
    fact: 'Songs and poems love "-UG" rhymes like bug and hug!',
  },
];

const EXPLORER_WORDS: WordQuestionEntry[] = [
  {
    title: 'Planet Spelling',
    prompt: 'Pick the missing letter to spell a world orbiting a star:',
    letters: ['P', 'L', 'A', '_', 'E', 'T'],
    answer: 'N',
    wrong: ['R', 'M'],
    hint: 'Say PLA-NET slowly—hear the N in the middle!',
    fact: 'Earth is the third planet from the Sun!',
  },
  {
    title: 'Compound Word',
    prompt: 'Put SUN + FLOWER together. Which is a real compound word?',
    answer: 'SUNFLOWER',
    wrong: ['SUNWATER', 'FLOWERMOON'],
    hint: 'A tall yellow flower that turns to face the sun!',
    fact: 'Young sunflowers actually track the Sun across the sky each day!',
  },
  {
    title: 'Rhyme Bridge',
    prompt: 'Which word rhymes with BRIGHT and LIGHT?',
    answer: 'NIGHT',
    wrong: ['CLOUD', 'GREEN'],
    hint: 'Listen for the "-ight" ending sound!',
    fact: 'Rhyming words help poets and songwriters create catchy melodies!',
  },
  {
    title: 'Opposite Meaning',
    prompt: 'What is the opposite (antonym) of ANCIENT?',
    answer: 'MODERN',
    wrong: ['HEAVY', 'QUIET'],
    hint: 'Ancient means very old; its opposite means brand new or current.',
    fact: 'Antonyms are word pairs with opposite meanings, like hot and cold!',
  },
  {
    title: 'Forest Spelling',
    prompt: 'Pick the missing vowel for a green plant growing in woods:',
    letters: ['F', '_', 'R', 'N'],
    answer: 'E',
    wrong: ['O', 'U'],
    hint: 'It rhymes with TURN, spelled F - E - R - N!',
    fact: 'Ferns have lived on Earth for over 300 million years—since before dinosaurs!',
  },
  {
    title: 'Synonym Match',
    prompt: 'Which word is a synonym (similar meaning) for BRAVE?',
    answer: 'COURAGEOUS',
    wrong: ['SLEEPY', 'TINY'],
    hint: 'Think of a hero stepping into an unknown forest!',
    fact: 'Synonyms give writers colorful ways to express similar ideas!',
  },
  {
    title: 'Tricky Plural',
    prompt: 'One LEAF fell on the trail. What is the plural for many?',
    answer: 'LEAVES',
    wrong: ['LEAFS', 'LEAFES'],
    hint: 'Words ending in "-f" often change to "-ves"!',
    fact: 'Wolf → wolves and shelf → shelves follow that same spelling pattern!',
  },
  {
    title: 'Compound Trail',
    prompt: 'Combine RAIN + BOW into one colorful sky word:',
    answer: 'RAINBOW',
    wrong: ['BOWCLOUD', 'RAINSNOW'],
    hint: 'Sunlight shining through raindrops creates an arc in the sky!',
    fact: 'A rainbow actually has seven blended color bands: red through violet!',
  },
  {
    title: 'Prefix Power',
    prompt: 'Add a prefix to LOCK so it means "open the lock again":',
    answer: 'UNLOCK',
    wrong: ['PRELOCK', 'MISLOCK'],
    hint: 'Think of "un-" as reversing an action, like untie or unwrap!',
    fact: 'Adding "un-" flips a verb or adjective to its opposite!',
  },
];

const MASTER_WORDS: WordQuestionEntry[] = [
  {
    title: 'Academic Vocabulary',
    prompt: 'Owls and fireflies are NOCTURNAL. What does nocturnal mean?',
    answer: 'Active at night',
    wrong: ['Lives underwater', 'Migrates south'],
    hint: '"Noct-" comes from the Latin root meaning night!',
    fact: 'Animals active during daylight hours are called diurnal!',
  },
  {
    title: 'Prefix Nuance',
    prompt: 'Which prefix means "again" or "back" when added to CONSTRUCT or PLAY?',
    answer: 'RE-',
    wrong: ['UN-', 'DIS-'],
    hint: 'Think of RECONSTRUCT or REPLAY!',
    fact: 'Prefixes attach to the front of base words to shift their meaning!',
  },
  {
    title: 'Astronomy Spelling',
    prompt: 'Complete the word for a vast system of billions of stars:',
    letters: ['G', 'A', 'L', 'A', '_', 'Y'],
    answer: 'X',
    wrong: ['S', 'Z'],
    hint: 'The Milky Way is our home GALA_Y!',
    fact: 'Astronomers estimate there are trillions of galaxies in the observable universe!',
  },
  {
    title: 'Homophone Mastery',
    prompt: 'Choose the exact spelling: "The squirrels hid ___ acorns beneath the oak roots."',
    answer: 'THEIR',
    wrong: ['THERE', 'THEY’RE'],
    hint: 'Which spelling shows possession (belonging to them)?',
    fact: 'Homophones sound identical in speech yet carry distinct spellings and grammar roles!',
  },
  {
    title: 'Greek & Latin Roots',
    prompt: 'Knowing that "AQUA" means water, what is an AQUATIC ecosystem?',
    answer: 'A water habitat',
    wrong: ['A desert canyon', 'An icy mountaintop'],
    hint: 'Think of aquarium, aqueduct, and aquamarine!',
    fact: 'Over 60% of English academic and science terms come from Latin or Greek roots!',
  },
  {
    title: 'Context Clues',
    prompt: 'Lantern fireflies emit a LUMINOUS glow across the twilight marsh. What does luminous mean?',
    answer: 'Glowing brightly',
    wrong: ['Completely silent', 'Rough and spiky'],
    hint: 'Think of illuminate or lumen (light)!',
    fact: 'Bioluminescent creatures produce light through gentle chemical reactions!',
  },
  {
    title: 'Greek Root BIO-',
    prompt: 'In biology and biome, what does the Greek root "BIO-" signify?',
    answer: 'Life',
    wrong: ['Stone', 'Speed'],
    hint: 'Think of biography (story of a life) or biosphere!',
    fact: 'Earth’s biosphere includes every zone where living organisms thrive!',
  },
  {
    title: 'Figurative Idiom',
    prompt: 'If a rare comet appears "once in a blue moon", how often does it happen?',
    answer: 'Very rarely',
    wrong: ['Every single night', 'Only underwater'],
    hint: 'A second full moon inside one calendar month does not happen often!',
    fact: 'Idioms carry figurative meanings beyond the literal definitions of each word!',
  },
  {
    title: 'Suffix Logic',
    prompt: 'What does adding "-LESS" to FEAR or CLOUD mean?',
    answer: 'Without',
    wrong: ['Full of', 'Before'],
    hint: 'Cloudless sky = a sky ___ clouds!',
    fact: 'Suffixes like "-less" and "-ful" often turn nouns into descriptive adjectives!',
  },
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

  const pool = ageTier === 'explorer' ? EXPLORER_WORDS : MASTER_WORDS;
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
    {
      title: 'Plant Helper',
      prompt: 'What do little seeds need to grow into tall plants?',
      answer: 'Water & Sun',
      wrong: ['Rocks & Snow', 'Loud Bells'],
      hint: 'Think of rain drops and warm sun!',
      fact: 'Every seed holds a tiny baby plant waiting for water!',
    },
    {
      title: 'Pond Pal',
      prompt: 'Which animal hops on green lily pads in a pond?',
      answer: 'Frog',
      wrong: ['Camel', 'Polar Bear'],
      hint: 'It says ribbit and has webbed feet!',
      fact: 'Frogs can leap twenty times farther than their own body!',
    },
    {
      title: 'Night Sky',
      prompt: 'What bright round circle glows high in the night sky?',
      answer: 'The Moon',
      wrong: ['A Pine Cone', 'A Mud Puddle'],
      hint: 'Astronauts visited its dusty craters!',
      fact: 'The Moon shines at night because it reflects sunlight!',
    },
    {
      title: 'Cozy Home',
      prompt: 'Where does a bird build a safe nest for its eggs?',
      answer: 'In tree branches',
      wrong: ['Deep underwater', 'Inside lava'],
      hint: 'Look high up in leafy trees!',
      fact: 'Birds weave twigs, moss, and soft grass into cozy bowls!',
    },
    {
      title: 'Five Senses',
      prompt: 'Which body part do foxes use to hear tiny footsteps?',
      answer: 'Ears',
      wrong: ['Tail', 'Paws'],
      hint: 'Foxes have big pointy ___ on top of their heads!',
      fact: 'A fox can hear a mouse moving softly under snow!',
    },
    {
      title: 'Rainy Sky',
      prompt: 'Where do raindrops fall from before watering the forest?',
      answer: 'Clouds',
      wrong: ['Acorn shells', 'Tree roots'],
      hint: 'Look up at fluffy gray puffs in the sky!',
      fact: 'Clouds are made of millions of tiny water droplets!',
    },
  ],
  explorer: [
    {
      title: 'Solar System',
      prompt: 'Which giant planet is famous for its sparkling icy rings?',
      answer: 'Saturn',
      wrong: ['Mars', 'Mercury'],
      hint: 'Its name starts with S and you can spot its rings with a telescope!',
      fact: 'Saturn is mostly gas and is lighter than water for its size!',
    },
    {
      title: 'States of Matter',
      prompt: 'When frozen ice warms up in the sun, what does it turn into?',
      answer: 'Liquid water',
      wrong: ['Solid stone', 'Dry sand'],
      hint: 'Solid ice melts into something you can splash in!',
      fact: 'Water appears naturally on Earth as solid ice, liquid water, and gas vapor!',
    },
    {
      title: 'Plant Science',
      prompt: 'Which part of a tree drinks water and nutrients from underground soil?',
      answer: 'Roots',
      wrong: ['Leaves', 'Petals'],
      hint: 'They spread beneath the grass like underground straws!',
      fact: 'Deep tree roots anchor trunks against wind and hold soil in place!',
    },
    {
      title: 'Magnetic Pull',
      prompt: 'Which material is attracted strongly to a compass magnet?',
      answer: 'Iron nail',
      wrong: ['Wooden twig', 'Rubber leaf'],
      hint: 'Earth’s core and compass needles both rely on this metal!',
      fact: 'Migrating birds can actually sense Earth’s magnetic field to navigate!',
    },
    {
      title: 'Cloud Cycle',
      prompt: 'When warm sunlight turns puddle water into rising invisible gas, that is called...',
      answer: 'Evaporation',
      wrong: ['Hibernation', 'Freezing'],
      hint: 'The water "escapes" upward as vapor into the sky!',
      fact: 'Evaporation, condensation, and rain keep Earth’s rivers flowing!',
    },
    {
      title: 'Forest Adaptation',
      prompt: 'Why do brown speckled fawns stay motionless in dappled fern shadows?',
      answer: 'Camouflage',
      wrong: ['Photosynthesis', 'Magnetism'],
      hint: 'Their spots blend into sunlight patterns so predators walk right past!',
      fact: 'Chameleons, owls, and fawns all use camouflage to hide in plain sight!',
    },
  ],
  master: [
    {
      title: 'Photosynthesis',
      prompt: 'Green leaves absorb sunlight, water, and carbon dioxide to synthesize sugar and release...',
      answer: 'Oxygen',
      wrong: ['Liquid nitrogen', 'Argon vapor'],
      hint: 'It is the essential gas critters and humans breathe in!',
      fact: 'One mature leafy tree produces enough oxygen daily for up to four people!',
    },
    {
      title: 'Earth’s Axial Tilt',
      prompt: 'What primary factor causes Earth’s four seasons as it orbits the Sun?',
      answer: 'Earth’s 23.5° tilted axis',
      wrong: ['Lunar eclipse shadows', 'Ocean tide cycles'],
      hint: 'As Earth circles the Sun, one hemisphere leans toward sunlight more directly!',
      fact: 'When the Northern Hemisphere leans toward the Sun in June, the Southern Hemisphere experiences winter!',
    },
    {
      title: 'Food Web Pollinators',
      prompt: 'Why do orchards and meadow ecosystems depend heavily on bees and butterflies?',
      answer: 'They transfer pollen',
      wrong: ['They decompose granite', 'They generate ozone'],
      hint: 'Moving pollen between blossoms allows flowers to form seeds and fruit!',
      fact: 'Over 75% of flowering plant species rely on animal pollinators!',
    },
    {
      title: 'Gravity & Orbits',
      prompt: 'Which invisible force keeps the Moon orbiting Earth instead of flying into deep space?',
      answer: 'Gravity',
      wrong: ['Friction', 'Static electricity'],
      hint: 'Every object with mass pulls other objects toward itself!',
      fact: 'The Moon’s gravitational pull also creates twice-daily ocean tides on Earth!',
    },
    {
      title: 'Light Refraction',
      prompt: 'Why does sunlight split into rainbow colors inside mist or a glass prism?',
      answer: 'Wavelengths bend differently',
      wrong: ['Water freezes light', 'Air erases blue light'],
      hint: 'Violet bends more sharply than red when light slows down in water!',
      fact: 'Refraction causes a drinking straw in water to look slightly bent at the surface!',
    },
    {
      title: 'Condensation',
      prompt: 'When cool night air turns invisible water vapor into morning dew on grass blades, what occurred?',
      answer: 'Condensation',
      wrong: ['Erosion', 'Combustion'],
      hint: 'Gas cools back down into tiny liquid droplets!',
      fact: 'Condensation is also how droplets form on the outside of an ice-cold glass!',
    },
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

  // Alternate between visual shape+color pattern sequences and science facts
  if (s % 2 === 0) {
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
          : ageTier === 'master'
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

export function generatePuzzle(
  id: string,
  tileX: number,
  tileY: number,
  isBonusChest: boolean,
  ageTier: AgeTier,
  track: LearningTrack,
  seed: number,
  levelNumber = 1
): GatePuzzle {
  let chosen: 'math' | 'words' | 'science';
  if (track === 'mixed') {
    const order: Array<'math' | 'words' | 'science'> = ['math', 'words', 'science'];
    chosen = order[Math.abs(seed) % 3];
  } else {
    chosen = track;
  }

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

export function isShapeKind(value: string): value is ShapeKind {
  return ['circle', 'triangle', 'star', 'hexagon', 'diamond'].includes(value);
}
