import { soundEngine } from './audio';
import { GatePuzzle } from './types';

const VOICE_PREF_KEY = 'starseed_valley_voice_read';

export function getStoredVoiceEnabled(): boolean {
  try {
    const val = localStorage.getItem(VOICE_PREF_KEY);
    // Default ON so pre-readers immediately hear questions
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setStoredVoiceEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(VOICE_PREF_KEY, String(enabled));
  } catch {
    // Ignore storage failures
  }
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

// --- Hybrid Speech Engine (Synchronous Browser SpeechSynthesis + Cached Server Gemini TTS WAV) ---

const activeSources = new Set<AudioBufferSourceNode>();
let currentHtmlAudio: HTMLAudioElement | null = null;
let currentHtmlAudioUrl: string | null = null;
let activeFetchController: AbortController | null = null;
let speakGeneration = 0;

// Cached clean WAV responses keyed by normalized spoken text
const wavBase64Cache = new Map<string, string>();
let preferServerTts = false;
let serverTtsQuotaExceeded = false;
let serverTtsDisabled = false;
let serverTtsStatusChecked = false;
let serverTtsStatusReason =
  'Daily AI voice quota reached on Free Tier. Enable device Text-to-Speech or upgrade your API key in Settings > Secrets.';

let activeUtterance: SpeechSynthesisUtterance | null = null;
let speakDelayTimer = 0;
let speakWatchdogTimer = 0;
let lastSpeechCancelAt = 0;
let speechUnlocked = false;

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      window.speechSynthesis.getVoices();
    });
  } catch {
    // Ignore
  }
}

function getSharedAudioContext(): AudioContext | null {
  return soundEngine.getAudioContext();
}

export function unlockSpeechSynthesis(): void {
  getSharedAudioContext();

  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.resume();
    window.speechSynthesis.getVoices();
    if (!speechUnlocked) {
      const primer = new SpeechSynthesisUtterance(' ');
      primer.volume = 0;
      primer.rate = 10;
      window.speechSynthesis.speak(primer);
      speechUnlocked = true;
    }
  } catch {
    // Ignore unlock failure
  }
}

export function stopSpeaking(): void {
  speakGeneration += 1;
  window.clearTimeout(speakDelayTimer);
  window.clearTimeout(speakWatchdogTimer);

  if (activeFetchController) {
    activeFetchController.abort();
    activeFetchController = null;
  }

  for (const src of activeSources) {
    try {
      src.onended = null;
      src.stop();
      src.disconnect();
    } catch {
      // Ignore already-stopped source
    }
  }
  activeSources.clear();

  if (currentHtmlAudio) {
    try {
      currentHtmlAudio.onended = null;
      currentHtmlAudio.onerror = null;
      currentHtmlAudio.pause();
      currentHtmlAudio.src = '';
    } catch {
      // Ignore
    }
    currentHtmlAudio = null;
  }

  if (currentHtmlAudioUrl) {
    URL.revokeObjectURL(currentHtmlAudioUrl);
    currentHtmlAudioUrl = null;
  }

  activeUtterance = null;
  if (isSpeechSynthesisSupported()) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
        lastSpeechCancelAt = performance.now();
      }
    } catch {
      // Ignore
    }
  }
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function pcmToAudioBuffer(
  ctx: AudioContext,
  pcmBytes: Uint8Array,
  sampleRate = 24000,
  channels = 1
): AudioBuffer | null {
  const frameCount = Math.floor(pcmBytes.byteLength / (2 * channels));
  if (frameCount <= 0) return null;
  const view = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, pcmBytes.byteLength);
  const audioBuffer = ctx.createBuffer(channels, frameCount, sampleRate);
  for (let ch = 0; ch < channels; ch++) {
    const channelData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < frameCount; i++) {
      const byteIdx = (i * channels + ch) * 2;
      channelData[i] = view.getInt16(byteIdx, true) / 32768;
    }
  }
  return audioBuffer;
}

function decodeWavDirectToAudioBuffer(ctx: AudioContext, wavBytes: Uint8Array): AudioBuffer | null {
  if (wavBytes.byteLength < 44) return null;
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  if (
    wavBytes[0] !== 0x52 ||
    wavBytes[1] !== 0x49 ||
    wavBytes[2] !== 0x46 ||
    wavBytes[3] !== 0x46
  ) {
    return null;
  }

  let sampleRate = 24000;
  let channels = 1;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataSize = 0;

  let off = 12;
  while (off + 8 <= wavBytes.byteLength) {
    const id = String.fromCharCode(
      wavBytes[off],
      wavBytes[off + 1],
      wavBytes[off + 2],
      wavBytes[off + 3]
    );
    const sz = view.getUint32(off + 4, true);
    const body = off + 8;
    if (id === 'fmt ' && body + 16 <= wavBytes.byteLength) {
      channels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bitsPerSample = view.getUint16(body + 14, true);
    } else if (id === 'data') {
      dataStart = body;
      dataSize = Math.min(sz, Math.max(0, wavBytes.byteLength - body));
      break;
    }
    off = body + sz + (sz % 2);
  }

  if (dataStart < 0 || dataSize <= 0 || bitsPerSample !== 16) return null;
  return pcmToAudioBuffer(ctx, wavBytes.subarray(dataStart, dataStart + dataSize), sampleRate, channels);
}

function cacheClientWav(key: string, wavBase64: string): void {
  if (wavBase64Cache.size >= 48) {
    const firstKey = wavBase64Cache.keys().next().value;
    if (firstKey !== undefined) wavBase64Cache.delete(firstKey);
  }
  wavBase64Cache.set(key, wavBase64);
}

async function ensureAudioContextRunning(ctx: AudioContext | null): Promise<boolean> {
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    await Promise.race([
      ctx.resume().catch(() => {}),
      new Promise<void>((resolve) => window.setTimeout(resolve, 280)),
    ]);
  }
  return ctx.state === 'running';
}

async function playWavBase64(
  base64Wav: string,
  gen: number,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
  }
): Promise<boolean> {
  if (gen !== speakGeneration) return false;

  const bytes = base64ToUint8Array(base64Wav);
  const ctx = getSharedAudioContext();

  // Primary: Direct PCM -> AudioBuffer on shared Web Audio API context
  if (await ensureAudioContextRunning(ctx)) {
    try {
      let audioBuffer = decodeWavDirectToAudioBuffer(ctx!, bytes);
      if (!audioBuffer) {
        const bufferCopy = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(bufferCopy).set(bytes);
        audioBuffer = await ctx!.decodeAudioData(bufferCopy);
      }
      if (gen !== speakGeneration) return false;

      const source = ctx!.createBufferSource();
      const gain = ctx!.createGain();
      gain.gain.value = 1.0;
      source.buffer = audioBuffer;
      source.connect(gain);
      gain.connect(ctx!.destination);

      activeSources.add(source);
      source.onended = () => {
        activeSources.delete(source);
        if (gen === speakGeneration) {
          options?.onEnd?.();
        }
      };

      options?.onStart?.();
      source.start(0);
      return true;
    } catch {
      // Fall through to HTMLAudioElement fallback
    }
  }

  // Secondary: HTML5 <audio> Blob playback
  if (gen !== speakGeneration) return false;
  try {
    const blobBuffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(blobBuffer).set(bytes);
    const blob = new Blob([blobBuffer], { type: 'audio/wav' });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.volume = 1.0;
    currentHtmlAudio = audio;
    currentHtmlAudioUrl = url;

    return await new Promise<boolean>((resolve) => {
      let started = false;
      audio.onplay = () => {
        started = true;
        if (gen === speakGeneration) {
          options?.onStart?.();
        }
      };
      audio.onended = () => {
        if (currentHtmlAudio === audio) currentHtmlAudio = null;
        if (currentHtmlAudioUrl === url) {
          URL.revokeObjectURL(url);
          currentHtmlAudioUrl = null;
        }
        if (gen === speakGeneration) {
          options?.onEnd?.();
        }
        resolve(true);
      };
      audio.onerror = () => {
        if (currentHtmlAudio === audio) currentHtmlAudio = null;
        if (currentHtmlAudioUrl === url) {
          URL.revokeObjectURL(url);
          currentHtmlAudioUrl = null;
        }
        resolve(started);
      };
      audio.play().catch(() => {
        if (currentHtmlAudio === audio) currentHtmlAudio = null;
        if (currentHtmlAudioUrl === url) {
          URL.revokeObjectURL(url);
          currentHtmlAudioUrl = null;
        }
        resolve(false);
      });
    });
  } catch {
    return false;
  }
}

const API_BASE =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL ?? '')
    .trim()
    .replace(/\/$/, '');

async function checkServerTtsAvailable(signal: AbortSignal): Promise<boolean> {
  if (serverTtsStatusChecked && (serverTtsDisabled || serverTtsQuotaExceeded)) {
    return false;
  }
  try {
    const res = await fetch(`${API_BASE}/api/tts/status`, { signal });
    const contentType = res.headers.get('content-type') ?? '';
    if (!res.ok || !contentType.includes('application/json')) {
      serverTtsDisabled = true;
      serverTtsStatusChecked = true;
      return false;
    }
    const status = (await res.json()) as {
      available?: boolean;
      code?: string;
      reason?: string;
    };
    serverTtsStatusChecked = true;
    if (!status.available) {
      if (status.code === 'QUOTA_EXCEEDED') {
        serverTtsQuotaExceeded = true;
      } else {
        serverTtsDisabled = true;
      }
      if (status.reason) {
        serverTtsStatusReason = status.reason;
      }
      return false;
    }
    serverTtsQuotaExceeded = false;
    serverTtsDisabled = false;
    return true;
  } catch {
    return false;
  }
}

async function fetchAndPlayServerTts(
  cleanText: string,
  gen: number,
  options?: {
    onLoading?: () => void;
    onStart?: () => void;
    onEnd?: () => void;
    onUnavailable?: (reason?: string) => void;
  }
): Promise<void> {
  if (serverTtsDisabled || serverTtsQuotaExceeded) {
    options?.onUnavailable?.(serverTtsStatusReason);
    options?.onEnd?.();
    return;
  }

  const controller = new AbortController();
  activeFetchController = controller;
  const timeoutId = window.setTimeout(() => controller.abort(), 18000);
  options?.onLoading?.();

  try {
    const available = await checkServerTtsAvailable(controller.signal);
    if (gen !== speakGeneration) {
      window.clearTimeout(timeoutId);
      return;
    }
    if (!available) {
      window.clearTimeout(timeoutId);
      if (activeFetchController === controller) {
        activeFetchController = null;
      }
      options?.onUnavailable?.(serverTtsStatusReason);
      options?.onEnd?.();
      return;
    }

    const res = await fetch(`${API_BASE}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText }),
      signal: controller.signal,
    });

    window.clearTimeout(timeoutId);
    if (activeFetchController === controller) {
      activeFetchController = null;
    }
    if (gen !== speakGeneration) return;

    if (!res.ok) {
      let errReason = 'Voice audio unavailable on this device. Check system volume or TTS settings.';
      if (res.status === 429) {
        serverTtsQuotaExceeded = true;
        serverTtsStatusChecked = true;
        errReason =
          'Daily AI voice quota reached on Free Tier. Enable device Text-to-Speech or upgrade your API key in Settings > Secrets.';
        serverTtsStatusReason = errReason;
      } else if (res.status === 503 || res.status === 404) {
        serverTtsDisabled = true;
        serverTtsStatusChecked = true;
      }
      options?.onUnavailable?.(errReason);
      options?.onEnd?.();
      return;
    }

    const data = (await res.json()) as { audioBase64?: string };
    if (gen !== speakGeneration) return;

    if (data.audioBase64) {
      cacheClientWav(cleanText, data.audioBase64);
      const played = await playWavBase64(data.audioBase64, gen, options);
      if (!played && gen === speakGeneration) {
        options?.onUnavailable?.('Could not play audio. Tap Hear Question or check browser sound.');
        options?.onEnd?.();
      }
    } else {
      options?.onUnavailable?.('Voice service returned empty audio.');
      options?.onEnd?.();
    }
  } catch {
    window.clearTimeout(timeoutId);
    if (activeFetchController === controller) {
      activeFetchController = null;
    }
    if (gen === speakGeneration) {
      options?.onUnavailable?.('Could not load voice audio. Check connection or device TTS.');
      options?.onEnd?.();
    }
  }
}

/** Split text into <130-char chunks so Chromium never stalls on long utterances */
function splitIntoSpeechChunks(text: string): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  for (const s of sentences) {
    if (s.length <= 130) {
      chunks.push(s);
    } else {
      const parts = s.split(/,\s+/);
      let cur = '';
      for (const p of parts) {
        if (!cur) cur = p;
        else if (cur.length + p.length + 2 <= 130) cur += `, ${p}`;
        else {
          chunks.push(cur);
          cur = p;
        }
      }
      if (cur) chunks.push(cur);
    }
  }
  return chunks.length > 0 ? chunks : [text];
}

function speakWithBrowserSpeech(
  text: string,
  gen: number,
  options?: {
    rate?: number;
    onLoading?: () => void;
    onStart?: () => void;
    onEnd?: () => void;
    onUnavailable?: (reason?: string) => void;
  },
  allowServerFallback = true
): void {
  if (gen !== speakGeneration) return;
  if (!isSpeechSynthesisSupported()) {
    if (allowServerFallback) {
      preferServerTts = true;
      void fetchAndPlayServerTts(text, gen, options);
    } else {
      options?.onUnavailable?.('Speech is unavailable on this browser.');
      options?.onEnd?.();
    }
    return;
  }

  const chunks = splitIntoSpeechChunks(text);

  const speakChunk = (chunkIdx: number, startedAny: boolean) => {
    if (gen !== speakGeneration) return;
    if (chunkIdx >= chunks.length) {
      activeUtterance = null;
      options?.onEnd?.();
      return;
    }

    try {
      window.speechSynthesis.resume();
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find(
          (v) =>
            v.lang.startsWith('en') &&
            v.localService &&
            (v.name.includes('Samantha') ||
              v.name.includes('Daniel') ||
              v.name.includes('Karen') ||
              v.default)
        ) ||
        voices.find((v) => v.lang.startsWith('en') && v.localService) ||
        voices.find((v) => v.lang.startsWith('en')) ||
        voices.find((v) => v.default);

      const chunkText = chunks[chunkIdx];
      const utter = new SpeechSynthesisUtterance(chunkText);
      activeUtterance = utter; // Prevent Chrome GC mid-speech
      utter.lang = 'en-US';
      utter.volume = 1;
      utter.rate = Math.min(1.25, Math.max(0.7, options?.rate ?? 0.94));
      utter.pitch = 1.05;
      if (preferred) {
        utter.voice = preferred;
      }

      let chunkStarted = false;
      let startTimestamp = 0;

      utter.onstart = () => {
        chunkStarted = true;
        startTimestamp = performance.now();
        window.clearTimeout(speakWatchdogTimer);
        if (gen === speakGeneration && !startedAny) {
          options?.onStart?.();
        }
      };

      utter.onend = () => {
        window.clearTimeout(speakWatchdogTimer);
        if (gen !== speakGeneration) return;

        // Detect silent Chromium stub that instantly emits onstart+onend (<120ms for >15 chars)
        const elapsed = startTimestamp > 0 ? performance.now() - startTimestamp : 999;
        if (!startedAny && chunkText.length > 15 && elapsed < 120) {
          activeUtterance = null;
          if (allowServerFallback) {
            preferServerTts = true;
            void fetchAndPlayServerTts(text, gen, options);
          } else {
            options?.onUnavailable?.('Device TTS produced no sound.');
            options?.onEnd?.();
          }
          return;
        }

        speakChunk(chunkIdx + 1, true);
      };

      utter.onerror = () => {
        window.clearTimeout(speakWatchdogTimer);
        if (activeUtterance === utter) activeUtterance = null;
        if (gen !== speakGeneration) return;
        if (!startedAny && allowServerFallback) {
          preferServerTts = true;
          void fetchAndPlayServerTts(text, gen, options);
        } else {
          if (!startedAny) options?.onUnavailable?.('Device speech engine error.');
          options?.onEnd?.();
        }
      };

      window.speechSynthesis.speak(utter);
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      if (!startedAny) {
        speakWatchdogTimer = window.setTimeout(() => {
          if (gen !== speakGeneration) return;
          if (!chunkStarted && !window.speechSynthesis.speaking) {
            try {
              window.speechSynthesis.cancel();
            } catch {
              // Ignore
            }
            activeUtterance = null;
            if (allowServerFallback) {
              preferServerTts = true;
              void fetchAndPlayServerTts(text, gen, options);
            } else {
              options?.onUnavailable?.('No speech voice active on this device.');
              options?.onEnd?.();
            }
          }
        }, 850);
      }
    } catch {
      if (gen === speakGeneration) {
        if (!startedAny && allowServerFallback) {
          preferServerTts = true;
          void fetchAndPlayServerTts(text, gen, options);
        } else {
          options?.onUnavailable?.();
          options?.onEnd?.();
        }
      }
    }
  };

  try {
    const recentlyCancelled = performance.now() - lastSpeechCancelAt < 75;
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending || recentlyCancelled) {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
        lastSpeechCancelAt = performance.now();
      }
      speakDelayTimer = window.setTimeout(() => speakChunk(0, false), 75);
    } else {
      // Run synchronously inside the user gesture!
      speakChunk(0, false);
    }
  } catch {
    if (allowServerFallback) {
      preferServerTts = true;
      void fetchAndPlayServerTts(text, gen, options);
    } else {
      options?.onUnavailable?.();
      options?.onEnd?.();
    }
  }
}

function formatTextForSpeech(raw: string): string {
  return raw
    .replace(/×/g, ' times ')
    .replace(/÷/g, ' divided by ')
    .replace(/\+/g, ' plus ')
    .replace(/\s-\s/g, ' minus ')
    .replace(/=/g, ' equals ')
    .replace(/_/g, ' blank ')
    .replace(/\?/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildSpokenPuzzlePrompt(puzzle: GatePuzzle): string {
  const cleanPrompt = formatTextForSpeech(puzzle.prompt);
  const eqPart =
    puzzle.visualAid?.kind === 'equation' && puzzle.visualAid.equationText
      ? `. ${formatTextForSpeech(puzzle.visualAid.equationText)}`
      : '';

  const wordPart =
    puzzle.visualAid?.kind === 'wordTiles' && puzzle.visualAid.letters
      ? `. Letters: ${puzzle.visualAid.letters
          .map((l) => (l === '_' ? 'blank' : l))
          .join(', ')}`
      : '';

  const patternPart =
    puzzle.visualAid?.kind === 'pattern' && puzzle.visualAid.patternSequence
      ? `. Pattern: ${puzzle.visualAid.patternSequence.map((t) => t.label).join(', ')}, and then what?`
      : '';

  const choiceLabels = puzzle.choices.map((c) => formatTextForSpeech(c.label));
  const choicesLine =
    choiceLabels.length === 3
      ? ` Is it ${choiceLabels[0]}, ${choiceLabels[1]}, or ${choiceLabels[2]}?`
      : '';

  return `${cleanPrompt}${eqPart}${wordPart}${patternPart}.${choicesLine} Say your answer!`;
}

export function speakText(
  text: string,
  options?: {
    rate?: number;
    onLoading?: () => void;
    onStart?: () => void;
    onEnd?: () => void;
    onUnavailable?: (reason?: string) => void;
  }
): void {
  const cleanText = text.replace(/\s+/g, ' ').trim();
  if (!cleanText) return;

  stopSpeaking();
  unlockSpeechSynthesis();
  const gen = speakGeneration;

  // 1. Instant cached WAV replay
  const cachedWav = wavBase64Cache.get(cleanText);
  if (cachedWav) {
    void playWavBase64(cachedWav, gen, options).then((played) => {
      if (!played && gen === speakGeneration) {
        speakWithBrowserSpeech(cleanText, gen, options, false);
      }
    });
    return;
  }

  // 2. If browser speech was already proven silent in this environment and server TTS is available, go straight to server TTS
  if (preferServerTts && !serverTtsDisabled && !serverTtsQuotaExceeded) {
    void fetchAndPlayServerTts(cleanText, gen, options);
    return;
  }

  // 3. Otherwise speak SYNCHRONOUSLY via browser SpeechSynthesis (zero latency, inside click gesture, zero quota),
  // automatically falling back to /api/tts if browser SpeechSynthesis fails or is silent.
  speakWithBrowserSpeech(cleanText, gen, options, true);
}

// --- Kid-Friendly Spoken Answer Matching ---

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  won: 1,
  two: 2,
  to: 2,
  too: 2,
  three: 3,
  tree: 3,
  free: 3,
  four: 4,
  for: 4,
  fore: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  ate: 8,
  nine: 9,
  ten: 10,
  tin: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
};

const LETTER_HOMOPHONES: Record<string, string[]> = {
  a: ['a', 'ay', 'aye', 'eh', 'hey'],
  b: ['b', 'be', 'bee'],
  c: ['c', 'see', 'sea'],
  d: ['d', 'dee'],
  e: ['e', 'ee'],
  f: ['f', 'ef'],
  g: ['g', 'gee', 'ji'],
  h: ['h', 'aitch', 'age'],
  i: ['i', 'eye', 'aye'],
  j: ['j', 'jay'],
  k: ['k', 'kay', 'okay'],
  l: ['l', 'el'],
  m: ['m', 'em'],
  n: ['n', 'en', 'in', 'and'],
  o: ['o', 'oh', 'owe'],
  p: ['p', 'pea', 'pee'],
  q: ['q', 'cue', 'queue'],
  r: ['r', 'are', 'our'],
  s: ['s', 'es', 'yes'],
  t: ['t', 'tea', 'tee'],
  u: ['u', 'you', 'ewe'],
  v: ['v', 'vee'],
  w: ['w', 'double u', 'double you'],
  x: ['x', 'ex', 'eggs'],
  y: ['y', 'why'],
  z: ['z', 'zee', 'zed'],
};

function parseSpokenNumber(phrase: string): number | null {
  const digitMatch = phrase.match(/\b\d+\b/);
  if (digitMatch) {
    return Number(digitMatch[0]);
  }

  const words = phrase.split(/\s+/);
  let total = 0;
  let found = false;
  for (const w of words) {
    if (w in NUMBER_WORDS) {
      const val = NUMBER_WORDS[w];
      if (val === 100 && total > 0) {
        total *= 100;
      } else {
        total += val;
      }
      found = true;
    }
  }
  return found ? total : null;
}

export function matchSpokenAnswer(
  transcripts: string[],
  puzzle: GatePuzzle
): number | null {
  for (const rawTranscript of transcripts) {
    const clean = rawTranscript
      .toLowerCase()
      .replace(/[^a-z0-9\s/-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!clean) continue;

    // 1. Direct ordinal selection ("first", "second", "third", "option 1/2/3")
    if (/\b(first|option one|choice one|number one)\b/.test(clean)) return 0;
    if (/\b(second|option two|choice two|number two)\b/.test(clean)) return 1;
    if (/\b(third|option three|choice three|number three)\b/.test(clean)) return 2;

    const spokenNum = parseSpokenNumber(clean);

    for (let i = 0; i < puzzle.choices.length; i++) {
      const choiceLower = puzzle.choices[i].label.toLowerCase().trim();
      const choiceClean = choiceLower.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

      // 2. Numeric choice match
      if (/^\d+$/.test(choiceClean) && spokenNum !== null) {
        if (Number(choiceClean) === spokenNum) {
          return i;
        }
      }

      // 3. Single-letter choice match (e.g. "S", "C", "N", "X") using homophones
      if (choiceClean.length === 1 && /^[a-z]$/.test(choiceClean)) {
        const words = clean.split(' ');
        const homophones = LETTER_HOMOPHONES[choiceClean] ?? [choiceClean];
        if (words.some((w) => homophones.includes(w)) || homophones.includes(clean)) {
          return i;
        }
      }

      // 4. Exact or substring match for words/phrases/shapes
      if (clean === choiceClean || clean.includes(choiceClean)) {
        return i;
      }

      const choiceTokens = choiceClean
        .split(' ')
        .filter((t) => t.length >= 3 && !['and', 'the', 'all', 'for'].includes(t));
      const spokenTokens = clean.split(' ');
      if (choiceTokens.some((ct) => spokenTokens.includes(ct))) {
        return i;
      }
    }
  }

  return null;
}

export interface SpeechRecognitionHandle {
  stop: () => void;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    length: number;
    [index: number]: { transcript: string; confidence: number };
  }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  start: () => void;
  stop: () => void;
}

export function startVoiceRecognition(callbacks: {
  onStart: () => void;
  onInterim: (text: string) => void;
  onResult: (transcripts: string[]) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}): SpeechRecognitionHandle | null {
  if (!isSpeechRecognitionSupported()) {
    callbacks.onError('Voice input is not supported in this browser. Tap an answer below!');
    return null;
  }

  try {
    const w = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const RecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      callbacks.onError('Voice input is not available here. Tap an answer below!');
      return null;
    }

    const recognition = new RecognitionCtor();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;

    let gotFinal = false;

    recognition.onstart = () => callbacks.onStart();

    recognition.onresult = (event) => {
      const resultList = event.results;
      const lastResult = resultList[resultList.length - 1];
      if (!lastResult) return;

      const transcripts: string[] = [];
      for (let i = 0; i < lastResult.length; i++) {
        if (lastResult[i]?.transcript) {
          transcripts.push(lastResult[i].transcript);
        }
      }

      if (lastResult.isFinal) {
        gotFinal = true;
        callbacks.onResult(transcripts);
      } else if (transcripts[0]) {
        callbacks.onInterim(transcripts[0]);
      }
    };

    recognition.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        callbacks.onError('Microphone permission is blocked. Allow mic access or tap a choice below.');
      } else if (ev.error === 'no-speech') {
        callbacks.onError('I did not hear anything. Tap the microphone and speak loudly!');
      } else if (ev.error !== 'aborted') {
        callbacks.onError('Could not hear clearly. Tap the microphone to try again!');
      }
    };

    recognition.onend = () => {
      if (!gotFinal) {
        callbacks.onEnd();
      }
    };

    recognition.start();
    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // Ignore
        }
      },
    };
  } catch {
    callbacks.onError('Could not start microphone. Tap a choice below!');
    return null;
  }
}
