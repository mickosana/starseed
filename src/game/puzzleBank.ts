import {
  DIFFICULTY_PROFILES,
  generatePuzzle,
  getPuzzleSignature,
  getRecentPuzzlePrompts,
  isPuzzlePromptRecent,
  markPuzzlePromptSeen,
  normalizePuzzleKey,
} from './curriculum';
import { AgeTier, GatePuzzle, LearningTrack, PuzzleChoice } from './types';

interface AiRawPuzzle {
  category: 'math' | 'words' | 'science';
  title: string;
  prompt: string;
  equationText?: string;
  correctAnswer: string;
  wrongAnswers: [string, string];
  hint: string;
  funFact: string;
}

type AiBankMap = Record<string, AiRawPuzzle[]>;

const AI_BANK_STORAGE_KEY = 'starseed_ai_puzzles_v1';
const MAX_STORED_PER_KEY = 32;
const COOLDOWN_MS = 10 * 60 * 1000;

let memoryAiBank: AiBankMap | null = null;
let aiUnavailableUntil = 0;
const inFlightKeys = new Set<string>();

function loadAiBank(): AiBankMap {
  if (memoryAiBank) return memoryAiBank;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(AI_BANK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          memoryAiBank = parsed as AiBankMap;
          return memoryAiBank;
        }
      }
    }
  } catch {
    // ignore storage limits
  }
  memoryAiBank = {};
  return memoryAiBank;
}

function saveAiBank(bank: AiBankMap): void {
  memoryAiBank = bank;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(AI_BANK_STORAGE_KEY, JSON.stringify(bank));
    }
  } catch {
    // ignore storage limits
  }
}

function canCallApi(): boolean {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  const proto = window.location?.protocol ?? '';
  // Skip relative /api calls on packaged Capacitor Android/TV origins where no backend is running
  return proto === 'http:' || proto === 'https:';
}

function getBucketKey(ageTier: AgeTier, track: LearningTrack): string {
  return `${ageTier}:${track}`;
}

export function getCachedAiCount(ageTier: AgeTier, track: LearningTrack): number {
  const bank = loadAiBank();
  const bucket = bank[getBucketKey(ageTier, track)] ?? [];
  return bucket.filter((item) => !isPuzzlePromptRecent(item.prompt)).length;
}

/**
 * Quietly asks the backend (/api/puzzles) to top up fresh Gemini-generated questions
 * whenever the cached AI queue drops low. Never blocks gameplay or surfaces errors offline.
 */
export async function prefetchAiPuzzleBank(
  ageTier: AgeTier,
  track: LearningTrack,
  levelNumber: number
): Promise<void> {
  if (!canCallApi()) return;
  if (Date.now() < aiUnavailableUntil) return;

  const key = getBucketKey(ageTier, track);
  if (inFlightKeys.has(key)) return;
  if (getCachedAiCount(ageTier, track) >= 8) return;

  inFlightKeys.add(key);
  try {
    const bank = loadAiBank();
    const existingPrompts = (bank[key] ?? []).map((p) => p.prompt);
    const avoidPrompts = Array.from(
      new Set([...getRecentPuzzlePrompts(20), ...existingPrompts.slice(-10)])
    ).slice(0, 28);

    const res = await fetch('/api/puzzles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ageTier,
        track,
        levelNumber,
        count: 8,
        avoidPrompts,
      }),
    });

    if (!res.ok) {
      if (res.status === 429 || res.status === 503) {
        aiUnavailableUntil = Date.now() + COOLDOWN_MS;
      }
      return;
    }

    const data = (await res.json()) as { puzzles?: unknown[] };
    if (!Array.isArray(data?.puzzles)) return;

    const current = [...(loadAiBank()[key] ?? [])];
    const seenKeys = new Set(current.map((p) => normalizePuzzleKey(p.prompt)));

    for (const raw of data.puzzles) {
      if (!raw || typeof raw !== 'object') continue;
      const r = raw as Record<string, unknown>;
      const cat =
        r.category === 'math' || r.category === 'words' || r.category === 'science'
          ? r.category
          : track === 'mixed'
            ? 'science'
            : track;
      const title = typeof r.title === 'string' ? r.title.trim() : '';
      const prompt = typeof r.prompt === 'string' ? r.prompt.trim() : '';
      const answer = typeof r.correctAnswer === 'string' ? r.correctAnswer.trim() : '';
      const wrongs = Array.isArray(r.wrongAnswers)
        ? r.wrongAnswers.filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
        : [];
      const hint = typeof r.hint === 'string' ? r.hint.trim() : '';
      const funFact = typeof r.funFact === 'string' ? r.funFact.trim() : '';
      const eq = typeof r.equationText === 'string' ? r.equationText.trim() : undefined;

      if (!title || !prompt || !answer || wrongs.length < 2 || !hint || !funFact) continue;
      const pKey = normalizePuzzleKey(prompt);
      if (seenKeys.has(pKey) || isPuzzlePromptRecent(prompt)) continue;

      seenKeys.add(pKey);
      current.push({
        category: cat,
        title,
        prompt,
        equationText: eq || undefined,
        correctAnswer: answer,
        wrongAnswers: [wrongs[0].trim(), wrongs[1].trim()],
        hint,
        funFact,
      });
    }

    const updatedBank = {
      ...loadAiBank(),
      [key]: current.slice(-MAX_STORED_PER_KEY),
    };
    saveAiBank(updatedBank);
  } catch {
    aiUnavailableUntil = Date.now() + 2 * 60 * 1000;
  } finally {
    inFlightKeys.delete(key);
  }
}

function popAiPuzzle(
  ageTier: AgeTier,
  track: LearningTrack,
  preferredCategory?: 'math' | 'words' | 'science'
): AiRawPuzzle | null {
  const bank = loadAiBank();
  const keysToTry =
    track === 'mixed'
      ? [getBucketKey(ageTier, 'mixed'), ...(preferredCategory ? [getBucketKey(ageTier, preferredCategory)] : [])]
      : [getBucketKey(ageTier, track), getBucketKey(ageTier, 'mixed')];

  for (const key of keysToTry) {
    const bucket = bank[key];
    if (!Array.isArray(bucket) || bucket.length === 0) continue;

    const matchIdx = bucket.findIndex((item) => {
      const sig = getPuzzleSignature({
        prompt: item.prompt,
        visualAid: item.equationText
          ? { kind: 'equation', equationText: item.equationText }
          : undefined,
      });
      if (isPuzzlePromptRecent(sig) || isPuzzlePromptRecent(item.prompt)) return false;
      if (track !== 'mixed') return item.category === track;
      if (preferredCategory) return item.category === preferredCategory;
      return true;
    });

    if (matchIdx >= 0) {
      const [picked] = bucket.splice(matchIdx, 1);
      saveAiBank({ ...bank, [key]: bucket });
      return picked;
    }
  }
  return null;
}

function materializeAiPuzzle(
  raw: AiRawPuzzle,
  id: string,
  isBonusChest: boolean,
  ageTier: AgeTier,
  seed: number
): GatePuzzle {
  const items: Array<{ choice: PuzzleChoice; isCorrect: boolean }> = [
    { choice: { label: raw.correctAnswer }, isCorrect: true },
    { choice: { label: raw.wrongAnswers[0] }, isCorrect: false },
    { choice: { label: raw.wrongAnswers[1] }, isCorrect: false },
  ];

  // Deterministic Fisher-Yates from run seed
  let s = Math.abs(seed) + 17;
  for (let i = items.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }

  const correctIndex = items.findIndex((entry) => entry.isCorrect);
  const profile = DIFFICULTY_PROFILES[ageTier];
  const visualAid = raw.equationText
    ? {
        kind: 'equation' as const,
        equationText: raw.equationText,
      }
    : undefined;
  markPuzzlePromptSeen(getPuzzleSignature({ prompt: raw.prompt, visualAid }));

  return {
    id,
    targetTileX: 0,
    targetTileY: 0,
    isBonusChest,
    category: raw.category,
    difficultyTier: ageTier,
    difficultyBadge: profile.badge,
    title: raw.title,
    prompt: raw.prompt,
    visualAid,
    choices: items.map((entry) => entry.choice),
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
    hint: raw.hint,
    funFact: raw.funFact,
  };
}

/**
 * Draws a fresh, non-repeating puzzle for a Star Gate.
 * Uses any cached Gemini-generated question first, and seamlessly generates
 * from the expanded local curriculum bank when offline or empty.
 */
export function drawGatePuzzle(opts: {
  id: string;
  isBonusChest: boolean;
  ageTier: AgeTier;
  track: LearningTrack;
  seed: number;
  levelNumber: number;
  preferredCategory?: 'math' | 'words' | 'science';
}): GatePuzzle {
  const { id, isBonusChest, ageTier, track, seed, levelNumber, preferredCategory } = opts;

  const aiItem = popAiPuzzle(ageTier, track, preferredCategory);
  if (aiItem) {
    // Top up in background if running low
    if (getCachedAiCount(ageTier, track) < 4) {
      void prefetchAiPuzzleBank(ageTier, track, levelNumber);
    }
    return materializeAiPuzzle(aiItem, id, isBonusChest, ageTier, seed);
  }

  return generatePuzzle(
    id,
    0,
    0,
    isBonusChest,
    ageTier,
    track,
    seed,
    levelNumber,
    preferredCategory
  );
}
