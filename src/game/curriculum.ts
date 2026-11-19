import {
  AgeTier,
  CritterInfo,
  GatePuzzle,
  LearningTrack,
  PatternToken,
  PuzzleChoice,
  ShapeKind,
} from './types';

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

function buildMathPuzzle(
  id: string,
  tileX: number,
  tileY: number,
  isBonusChest: boolean,
  ageTier: AgeTier,
  seed: number
): GatePuzzle {
  const variant = Math.abs(seed) % 4;

  if (ageTier === 'sprout') {
    if (variant === 0) {
      const a = 2 + (seed % 4);
      const b = 1 + ((seed >> 2) % 4);
      const ans = a + b;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        [{ label: String(ans + 1) }, { label: String(Math.max(1, ans - 1)) }],
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: isBonusChest ? 'Golden Berry Sum' : 'Star Gate Count',
        prompt: `How many starberries are there in total? (${a} + ${b})`,
        visualAid: {
          kind: 'dots',
          leftDots: a,
          rightDots: b,
          operator: '+',
        },
        choices,
        correctIndex,
        hint: `Count every golden star on the left (${a}) and keep counting the ones on the right (${b})!`,
        funFact: 'Adding two groups together is one of the very first math superpowers!',
      };
    }
    if (variant === 1) {
      const total = 5 + (seed % 4);
      const take = 1 + ((seed >> 1) % 3);
      const ans = total - take;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        [{ label: String(ans + 2) }, { label: String(Math.max(1, ans - 1)) }],
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Take-Away Gate',
        prompt: `Pip had ${total} acorns and gave ${take} to a friend. How many are left?`,
        visualAid: {
          kind: 'equation',
          equationText: `${total} - ${take} = ?`,
        },
        choices,
        correctIndex,
        hint: `Start at ${total} and count backward ${take} steps!`,
        funFact: 'Subtraction helps us share fairly and see what remains.',
      };
    }
    if (variant === 2) {
      const start = 2 + (seed % 4);
      const ans = start + 3;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        [{ label: String(ans + 1) }, { label: String(ans - 2) }],
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Number Hop',
        prompt: `What comes next when you count by 1s: ${start}, ${start + 1}, ${start + 2}, ...?`,
        visualAid: {
          kind: 'equation',
          equationText: `${start}, ${start + 1}, ${start + 2}, ?`,
        },
        choices,
        correctIndex,
        hint: `Add just 1 more to ${start + 2}!`,
        funFact: 'Counting in order builds a number line in your mind.',
      };
    }
    const big = 7 + (seed % 6);
    const small = 2 + (seed % 4);
    const mid = small + 2;
    const { choices, correctIndex } = makeChoices(
      { label: String(big) },
      [{ label: String(small) }, { label: String(mid) }],
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Biggest Number',
      prompt: 'Tap the biggest number to open the wooden lock!',
      choices,
      correctIndex,
      hint: 'Which number comes farthest along when you count up from 1?',
      funFact: 'Comparing sizes is how owls spot the biggest moon in the sky!',
    };
  }

  if (ageTier === 'explorer') {
    if (variant === 0) {
      const a = 3 + (seed % 5);
      const b = 2 + ((seed >> 2) % 4);
      const ans = a * b;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        [{ label: String(ans + a) }, { label: String(a + b) }],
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
      const step = [2, 3, 5, 10][seed % 4];
      const start = step * (1 + (seed % 3));
      const ans = start + step * 3;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        [{ label: String(ans + step) }, { label: String(ans - 1) }],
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
      const a = 12 + (seed % 15);
      const b = 6 + ((seed >> 2) % 9);
      const ans = a + b;
      const { choices, correctIndex } = makeChoices(
        { label: String(ans) },
        [{ label: String(ans + 10) }, { label: String(ans - 2) }],
        seed
      );
      return {
        id,
        targetTileX: tileX,
        targetTileY: tileY,
        isBonusChest,
        category: 'math',
        title: 'Meadow Addition',
        prompt: `Solve the rune puzzle to unlock the path:`,
        visualAid: {
          kind: 'equation',
          equationText: `${a} + ${b} = ?`,
        },
        choices,
        correctIndex,
        hint: `Add the ones digits first, then add the tens!`,
        funFact: 'Breaking big numbers into tens and ones makes mental math breezy.',
      };
    }
    const whole = 20 + (seed % 12);
    const sub = 5 + ((seed >> 1) % 8);
    const ans = whole - sub;
    const { choices, correctIndex } = makeChoices(
      { label: String(ans) },
      [{ label: String(ans + 3) }, { label: String(whole + sub) }],
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Missing Acorn',
      prompt: `What number completes the balance?`,
      visualAid: {
        kind: 'equation',
        equationText: `${whole} - ${sub} = ?`,
      },
      choices,
      correctIndex,
      hint: `Count up from ${sub} until you reach ${whole}!`,
      funFact: 'Balancing equations works just like balancing a seesaw!',
    };
  }

  // Master (Ages 10+)
  if (variant === 0) {
    const a = 6 + (seed % 7);
    const b = 4 + ((seed >> 2) % 6);
    const ans = a * b;
    const { choices, correctIndex } = makeChoices(
      { label: String(ans) },
      [{ label: String(ans + a) }, { label: String(ans - b) }],
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Starlight Product',
      prompt: 'Unlock the Star Gate by finding the exact product:',
      visualAid: {
        kind: 'equation',
        equationText: `${a} × ${b} = ?`,
      },
      choices,
      correctIndex,
      hint: `Try breaking ${b} apart or doubling half of ${a} × ${b}!`,
      funFact: 'Ancient astronomers used multiplication tables to map planet orbits!',
    };
  }
  if (variant === 1) {
    const divisor = 3 + (seed % 6);
    const quotient = 4 + ((seed >> 1) % 7);
    const dividend = divisor * quotient;
    const { choices, correctIndex } = makeChoices(
      { label: String(quotient) },
      [{ label: String(quotient + 2) }, { label: String(Math.max(2, quotient - 1)) }],
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Fair Share Gate',
      prompt: `${dividend} starberries are shared equally among ${divisor} critters. How many each?`,
      visualAid: {
        kind: 'equation',
        equationText: `${dividend} ÷ ${divisor} = ?`,
      },
      choices,
      correctIndex,
      hint: `Ask yourself: ${divisor} times WHAT equals ${dividend}?`,
      funFact: 'Division and multiplication are opposite twin operations!',
    };
  }
  if (variant === 2) {
    const whole = [12, 16, 20, 24, 30, 36][seed % 6];
    const frac = seed % 2 === 0 ? '1/2' : '1/4';
    const ans = frac === '1/2' ? whole / 2 : whole / 4;
    const { choices, correctIndex } = makeChoices(
      { label: String(ans) },
      [{ label: String(ans + 2) }, { label: String(whole - ans) }],
      seed
    );
    return {
      id,
      targetTileX: tileX,
      targetTileY: tileY,
      isBonusChest,
      category: 'math',
      title: 'Fraction Key',
      prompt: `What is ${frac} of ${whole}?`,
      visualAid: {
        kind: 'equation',
        equationText: `${frac} of ${whole} = ?`,
      },
      choices,
      correctIndex,
      hint:
        frac === '1/2'
          ? `Split ${whole} into 2 equal halves!`
          : `Split ${whole} into 4 equal quarters (half of a half)!`,
      funFact: 'Fractions are used in music notes, recipes, and architecture!',
    };
  }
  const base = 2 + (seed % 3);
  const seq = [base, base * 2, base * 4, base * 8];
  const ans = base * 16;
  const { choices, correctIndex } = makeChoices(
    { label: String(ans) },
    [{ label: String(seq[3] + base * 4) }, { label: String(ans + base * 2) }],
    seed
  );
  return {
    id,
    targetTileX: tileX,
    targetTileY: tileY,
    isBonusChest,
    category: 'math',
    title: 'Doubling Sequence',
    prompt: `Spot the rule to find the next number in the sequence:`,
    visualAid: {
      kind: 'equation',
      equationText: `${seq.join(', ')}, ?`,
    },
    choices,
    correctIndex,
    hint: `Each number is multiplied by 2! What is ${seq[3]} × 2?`,
    funFact: 'Doubling sequences grow exponentially—just like computer memory powers of 2!',
  };
}

interface WordEntry {
  word: string[];
  blankIdx: number;
  answer: string;
  wrong: [string, string];
  clue: string;
  hint: string;
}

const SPROUT_WORDS: WordEntry[] = [
  { word: ['S', 'U', 'N'], blankIdx: 0, answer: 'S', wrong: ['M', 'T'], clue: 'The bright yellow star that warms our sky!', hint: 'Starts with the /sss/ sound!' },
  { word: ['C', 'A', 'T'], blankIdx: 0, answer: 'C', wrong: ['B', 'P'], clue: 'A cozy pet that says meow and purrs.', hint: 'Rhymes with HAT and BAT!' },
  { word: ['F', 'O', 'X'], blankIdx: 1, answer: 'O', wrong: ['A', 'I'], clue: 'Clover is an orange forest ___!', hint: 'Makes the short /ah/ sound in the middle.' },
  { word: ['B', 'E', 'E'], blankIdx: 0, answer: 'B', wrong: ['D', 'G'], clue: 'A fuzzy yellow insect that makes honey!', hint: 'Starts with /buh/!' },
  { word: ['O', 'W', 'L'], blankIdx: 0, answer: 'O', wrong: ['E', 'U'], clue: 'A wise bird that hoots at night!', hint: 'Starts with the letter O!' },
  { word: ['S', 'T', 'A', 'R'], blankIdx: 2, answer: 'A', wrong: ['O', 'U'], clue: 'Twinkles high in the night sky.', hint: 'ST_R has the letter A inside.' },
];

const EXPLORER_WORDS: Array<{
  title: string;
  prompt: string;
  letters?: string[];
  answer: string;
  wrong: [string, string];
  hint: string;
  fact: string;
}> = [
  {
    title: 'Planet Spelling',
    prompt: 'Fill the missing letter to spell the world orbiting a star:',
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
];

const MASTER_WORDS: Array<{
  title: string;
  prompt: string;
  letters?: string[];
  answer: string;
  wrong: [string, string];
  hint: string;
  fact: string;
}> = [
  {
    title: 'Vocabulary Vault',
    prompt: 'Animals like owls and fireflies are NOCTURNAL. What does nocturnal mean?',
    answer: 'Active at night',
    wrong: ['Lives underwater', 'Sleeps all winter'],
    hint: '"Noct-" comes from the Latin word for night!',
    fact: 'Animals active during the day are called diurnal!',
  },
  {
    title: 'Prefix Power',
    prompt: 'Which prefix means "again" when added to WRITE or BUILD?',
    answer: 'RE-',
    wrong: ['UN-', 'DIS-'],
    hint: 'Think of REBUILD or REPLAY!',
    fact: 'Prefixes attach to the front of root words to shift their meaning!',
  },
  {
    title: 'Science Word',
    prompt: 'Complete the word for a group of stars forming a picture:',
    letters: ['G', 'A', 'L', 'A', '_', 'Y'],
    answer: 'X',
    wrong: ['S', 'Z'],
    hint: 'The Milky Way is our home GALA_Y!',
    fact: 'There are hundreds of billions of stars in our Milky Way galaxy!',
  },
  {
    title: 'Homophone Choice',
    prompt: 'Pick the right word: "The squirrels hid ___ acorns under the oak tree."',
    answer: 'THEIR',
    wrong: ['THERE', 'THEY’RE'],
    hint: 'Which spelling shows ownership (belonging to them)?',
    fact: 'Homophones sound identical but have different spellings and meanings!',
  },
];

function buildWordPuzzle(
  id: string,
  tileX: number,
  tileY: number,
  isBonusChest: boolean,
  ageTier: AgeTier,
  seed: number
): GatePuzzle {
  if (ageTier === 'sprout') {
    const item = SPROUT_WORDS[Math.abs(seed) % SPROUT_WORDS.length];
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
      funFact: 'Every word is a puzzle built from sounds and letters!',
    };
  }

  const pool = ageTier === 'explorer' ? EXPLORER_WORDS : MASTER_WORDS;
  const item = pool[Math.abs(seed) % pool.length];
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
      prompt: 'What do seeds need from the sky to start sprouting?',
      answer: 'Water & Sunlight',
      wrong: ['Snowflakes & Rocks', 'Loud Music'],
      hint: 'Think of rain showers and warm sunny mornings!',
      fact: 'Seeds hold a tiny baby plant curled up inside waiting for water!',
    },
    {
      title: 'Pond Habitat',
      prompt: 'Which animal loves hopping on lily pads in a pond?',
      answer: 'Frog',
      wrong: ['Camel', 'Polar Bear'],
      hint: 'It says ribbit and has strong webbed feet!',
      fact: 'Frogs can leap up to 20 times their own body length!',
    },
    {
      title: 'Night Sky',
      prompt: 'Which bright round object orbits around Earth and glows at night?',
      answer: 'The Moon',
      wrong: ['A Rainbow', 'A Volcano'],
      hint: 'Astronauts walked on its dusty craters!',
      fact: 'The Moon looks bright because it reflects sunlight like a giant mirror!',
    },
  ],
  explorer: [
    {
      title: 'Solar System',
      prompt: 'Which giant planet is famous for its sparkling icy rings?',
      answer: 'Saturn',
      wrong: ['Mars', 'Mercury'],
      hint: 'Its name starts with S and you can see its rings through a telescope!',
      fact: 'Saturn is so light for its size that it could float in a giant bathtub!',
    },
    {
      title: 'States of Matter',
      prompt: 'When frozen ice warms up in the sun, what does it turn into?',
      answer: 'Liquid water',
      wrong: ['Solid stone', 'Dry sand'],
      hint: 'Solid ice melts into something you can splash in!',
      fact: 'Water is special—it exists naturally on Earth as solid ice, liquid water, and invisible vapor!',
    },
    {
      title: 'Plant Science',
      prompt: 'Which part of a tree drinks water and nutrients from underground soil?',
      answer: 'Roots',
      wrong: ['Leaves', 'Petals'],
      hint: 'They grow hidden beneath the grass like underground straws!',
      fact: 'Deep tree roots also hold soil together so rain does not wash hills away!',
    },
  ],
  master: [
    {
      title: 'Photosynthesis',
      prompt: 'Leaves use sunlight, water, and carbon dioxide to make food and release...',
      answer: 'Oxygen',
      wrong: ['Nitrogen ice', 'Liquid iron'],
      hint: 'It is the fresh gas humans and critters breathe in!',
      fact: 'One large leafy tree can produce enough oxygen in a day for up to four people!',
    },
    {
      title: 'Earth’s Orbit',
      prompt: 'What causes the four seasons (Spring, Summer, Fall, Winter) on Earth?',
      answer: 'Earth’s tilted axis',
      wrong: ['The Moon blocking sun', 'Ocean waves'],
      hint: 'Our planet leans slightly sideways as it circles the Sun!',
      fact: 'Earth is tilted at about 23.5 degrees as it orbits the Sun once every 365 days!',
    },
    {
      title: 'Ecosystems',
      prompt: 'Why are bees essential for orchards and berry valleys?',
      answer: 'They pollinate flowers',
      wrong: ['They dig tree roots', 'They freeze raindrops'],
      hint: 'Carrying yellow pollen from blossom to blossom helps fruit grow!',
      fact: 'Over 75% of the world’s flowering plants depend on animal pollinators like bees and butterflies!',
    },
  ],
};

function buildScienceOrPatternPuzzle(
  id: string,
  tileX: number,
  tileY: number,
  isBonusChest: boolean,
  ageTier: AgeTier,
  seed: number
): GatePuzzle {
  // Alternate between visual shape+color pattern sequences and science facts
  if (Math.abs(seed) % 2 === 0) {
    const tokens = shuffle(PATTERN_TOKENS, seed);
    const a = tokens[0];
    const b = tokens[1];
    const c = tokens[2];
    let seq: PatternToken[];
    let answerToken: PatternToken;
    let hintText: string;

    if (ageTier === 'sprout') {
      seq = [a, b, a, b, a];
      answerToken = b;
      hintText = `Look at the back-and-forth rhythm: ${a.label}, ${b.label}, ${a.label}, ${b.label}...`;
    } else if (ageTier === 'explorer') {
      seq = [a, b, c, a, b];
      answerToken = c;
      hintText = `The pattern repeats in threes: ${a.label}, ${b.label}, ${c.label}!`;
    } else {
      seq = [a, a, b, c, a, a, b];
      answerToken = c;
      hintText = `Notice the 4-beat rhythm: two ${a.label}s, one ${b.label}, then one ${c.label}!`;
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
      prompt: 'Which shape & color completes the glowing pattern?',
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
  const item = bank[Math.abs(seed) % bank.length];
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
  seed: number
): GatePuzzle {
  let chosen: 'math' | 'words' | 'science';
  if (track === 'mixed') {
    const order: Array<'math' | 'words' | 'science'> = ['math', 'words', 'science'];
    chosen = order[Math.abs(seed) % 3];
  } else {
    chosen = track;
  }

  if (chosen === 'math') {
    return buildMathPuzzle(id, tileX, tileY, isBonusChest, ageTier, seed);
  }
  if (chosen === 'words') {
    return buildWordPuzzle(id, tileX, tileY, isBonusChest, ageTier, seed);
  }
  return buildScienceOrPatternPuzzle(id, tileX, tileY, isBonusChest, ageTier, seed);
}

export function isShapeKind(value: string): value is ShapeKind {
  return ['circle', 'triangle', 'star', 'hexagon', 'diamond'].includes(value);
}
