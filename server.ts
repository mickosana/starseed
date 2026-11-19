import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const SERVER_BOOT_ID = Date.now().toString(36);

// Bounded in-memory clean WAV cache so repeated or prefetched questions are instant
const ttsCache = new Map<string, string>();
const MAX_TTS_CACHE = 300;

let liteTtsBlockedUntil = 0;
let flashTtsBlockedUntil = 0;
let puzzleQuotaBlockedUntil = 0;

function parseRetryAfterMs(errMessage: string): number {
  const match = errMessage.match(/retryDelay["']?\s*:\s*["']?(\d+)s/i);
  if (match) {
    const seconds = Number(match[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return seconds * 1000;
    }
  }
  return 15 * 60 * 1000;
}

function isQuotaError(err: unknown): { isQuota: boolean; message: string } {
  const message = err instanceof Error ? err.message : String(err ?? 'TTS generation failed');
  const isQuota =
    message.includes('429') ||
    message.includes('RESOURCE_EXHAUSTED') ||
    message.toLowerCase().includes('quota exceeded');
  return { isQuota, message };
}

function cacheWav(key: string, wavBase64: string): void {
  if (ttsCache.size >= MAX_TTS_CACHE) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== undefined) {
      ttsCache.delete(oldestKey);
    }
  }
  ttsCache.set(key, wavBase64);
}

/** Build a clean standard 44-byte RIFF WAV buffer from raw 24kHz mono 16-bit PCM */
function wrapPcmAsWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitsPerSample = 16): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/** Strip non-audio trailing RIFF chunks (e.g. C2PA) into a clean 44-byte RIFF WAV */
function cleanWavBase64(base64Audio: string): string {
  const buf = Buffer.from(base64Audio, 'base64');
  if (buf.length < 44 || buf.subarray(0, 4).toString('ascii') !== 'RIFF') {
    return base64Audio;
  }
  let sampleRate = 24000;
  let channels = 1;
  let bitsPerSample = 16;
  let dataStart = -1;
  let dataLen = 0;

  let off = 12;
  while (off + 8 <= buf.length) {
    const id = buf.subarray(off, off + 4).toString('ascii');
    const sz = buf.readUInt32LE(off + 4);
    const bodyOff = off + 8;
    if (id === 'fmt ' && bodyOff + 16 <= buf.length) {
      channels = buf.readUInt16LE(bodyOff + 2);
      sampleRate = buf.readUInt32LE(bodyOff + 4);
      bitsPerSample = buf.readUInt16LE(bodyOff + 14);
    } else if (id === 'data') {
      dataStart = bodyOff;
      dataLen = Math.min(sz, Math.max(0, buf.length - bodyOff));
      break;
    }
    off = bodyOff + sz + (sz % 2);
  }

  if (dataStart < 0 || dataLen <= 0) {
    return base64Audio;
  }
  return wrapPcmAsWav(buf.subarray(dataStart, dataStart + dataLen), sampleRate, channels, bitsPerSample).toString('base64');
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateTtsWithModel(
  ai: GoogleGenAI,
  model: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts',
  text: string
): Promise<string | null> {
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text,
            speechMetadata: {
              style: 'Warm, cheerful children storybook narrator',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    if (part.inlineData?.data) {
      return cleanWavBase64(part.inlineData.data);
    }
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/starseed-valley-promo.mp4', (req: Request, res: Response) => {
    const clipPath =
      '/.aistudio/artifacts/brain/878e8618-bfdd-4341-95a7-b9491a1cf4ca/starseed-valley-family-promo.mp4';
    if (!fs.existsSync(clipPath)) {
      res.status(404).send('Video clip not found.');
      return;
    }
    res.setHeader('Content-Type', 'video/mp4');
    if (req.query.download === '1') {
      res.setHeader('Content-Disposition', 'attachment; filename="Starseed-Valley-Promo.mp4"');
    }
    res.sendFile(clipPath, { dotfiles: 'allow' });
  });

  app.get('/api/tts/status', (_req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        available: false,
        code: 'NO_API_KEY',
        reason: 'Device speech is active; server AI voice requires a configured GEMINI_API_KEY.',
        bootId: SERVER_BOOT_ID,
      });
      return;
    }

    const now = Date.now();
    const liteAvailable = liteTtsBlockedUntil <= now;
    const flashAvailable = flashTtsBlockedUntil <= now;

    if (!liteAvailable && !flashAvailable) {
      const unblockAt = Math.min(liteTtsBlockedUntil, flashTtsBlockedUntil);
      const retryAfterSeconds = Math.max(1, Math.ceil((unblockAt - now) / 1000));
      res.json({
        available: false,
        code: 'QUOTA_EXCEEDED',
        reason:
          'Daily AI voice quota reached on Free Tier. Enable device Text-to-Speech or upgrade your API key in Settings > Secrets.',
        retryAfterSeconds,
        bootId: SERVER_BOOT_ID,
      });
      return;
    }

    res.json({
      available: true,
      bootId: SERVER_BOOT_ID,
    });
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.replace(/\s+/g, ' ').trim() : '';
      if (!rawText) {
        res.status(400).json({ error: 'Missing text to speak.' });
        return;
      }

      const text = rawText.slice(0, 600);
      const cached = ttsCache.get(text);
      if (cached) {
        res.json({ audioBase64: cached, mimeType: 'audio/wav', cached: true });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server.',
          code: 'NO_API_KEY',
        });
        return;
      }

      const now = Date.now();
      const modelsToTry: Array<'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts'> = [];
      if (liteTtsBlockedUntil <= now) modelsToTry.push('gemini-3.8-flash-lite-tts');
      if (flashTtsBlockedUntil <= now) modelsToTry.push('gemini-3.8-flash-tts');

      if (modelsToTry.length === 0) {
        const unblockAt = Math.min(liteTtsBlockedUntil, flashTtsBlockedUntil);
        const retryAfterSeconds = Math.max(1, Math.ceil((unblockAt - now) / 1000));
        res.status(429).json({
          error:
            'Daily AI voice quota reached on Free Tier. Enable device Text-to-Speech or upgrade your API key in Settings > Secrets.',
          code: 'QUOTA_EXCEEDED',
          retryAfterSeconds,
        });
        return;
      }

      let lastErr: unknown = null;
      let cleanWav: string | null = null;

      for (const model of modelsToTry) {
        try {
          cleanWav = await generateTtsWithModel(ai, model, text);
          if (cleanWav) break;
        } catch (err: unknown) {
          lastErr = err;
          const { isQuota, message } = isQuotaError(err);
          if (isQuota) {
            const delayMs = parseRetryAfterMs(message);
            const until = Date.now() + delayMs;
            if (model === 'gemini-3.8-flash-lite-tts') {
              if (liteTtsBlockedUntil <= Date.now()) {
                console.warn(`[/api/tts] ${model} free-tier daily quota reached; falling back.`);
              }
              liteTtsBlockedUntil = until;
            } else {
              if (flashTtsBlockedUntil <= Date.now()) {
                console.warn(`[/api/tts] ${model} free-tier daily quota reached; pausing server TTS requests.`);
              }
              flashTtsBlockedUntil = until;
            }
            continue;
          }
          throw err;
        }
      }

      if (cleanWav) {
        cacheWav(text, cleanWav);
        res.json({ audioBase64: cleanWav, mimeType: 'audio/wav' });
        return;
      }

      if (lastErr) {
        const { isQuota, message } = isQuotaError(lastErr);
        if (isQuota) {
          res.status(429).json({
            error:
              'Daily AI voice quota reached on Free Tier. Enable device Text-to-Speech or upgrade your API key in Settings > Secrets.',
            code: 'QUOTA_EXCEEDED',
          });
          return;
        }
        res.status(502).json({ error: message, code: 'TTS_ERROR' });
        return;
      }

      res.status(502).json({ error: 'Speech service returned empty audio.', code: 'TTS_ERROR' });
    } catch (err: unknown) {
      const { isQuota, message } = isQuotaError(err);
      if (isQuota) {
        res.status(429).json({
          error:
            'Daily AI voice quota reached on Free Tier. Enable device Text-to-Speech or upgrade your API key in Settings > Secrets.',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      console.error('[/api/tts error]', message);
      res.status(502).json({
        error: message,
        code: 'TTS_ERROR',
      });
    }
  });

  app.post('/api/tts-stream', async (req: Request, res: Response) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.replace(/\s+/g, ' ').trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Missing text to speak.' });
      return;
    }

    const text = rawText.slice(0, 600);
    const cached = ttsCache.get(text);
    if (cached) {
      res.setHeader('Content-Type', 'application/x-ndjson');
      res.setHeader('Cache-Control', 'no-cache');
      res.write(`${JSON.stringify({ wavBase64: cached, done: true })}\n`);
      res.end();
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
      return;
    }

    const now = Date.now();
    const modelToUse =
      liteTtsBlockedUntil <= now
        ? 'gemini-3.8-flash-lite-tts'
        : flashTtsBlockedUntil <= now
          ? 'gemini-3.8-flash-tts'
          : null;

    if (!modelToUse) {
      res.status(429).json({
        error:
          'Daily AI voice quota reached on Free Tier. Enable device Text-to-Speech or upgrade your API key in Settings > Secrets.',
        code: 'QUOTA_EXCEEDED',
      });
      return;
    }

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    try {
      const responseStream = await ai.models.generateContentStream({
        model: modelToUse,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: 'Warm, cheerful children storybook narrator',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      res.setHeader('Content-Type', 'application/x-ndjson');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const pcmChunks: Buffer[] = [];
      for await (const chunk of responseStream) {
        if (clientClosed) break;
        const parts = chunk.candidates?.[0]?.content?.parts ?? [];
        for (const part of parts) {
          const data = part.inlineData?.data;
          if (data) {
            pcmChunks.push(Buffer.from(data, 'base64'));
            res.write(`${JSON.stringify({ pcmBase64: data })}\n`);
          }
        }
      }

      if (pcmChunks.length > 0) {
        const fullWav = wrapPcmAsWav(Buffer.concat(pcmChunks), 24000, 1, 16).toString('base64');
        cacheWav(text, fullWav);
      }

      if (!clientClosed) {
        res.write(`${JSON.stringify({ done: true })}\n`);
        res.end();
      }
    } catch (err: unknown) {
      const { isQuota, message } = isQuotaError(err);
      if (isQuota) {
        const until = Date.now() + parseRetryAfterMs(message);
        if (modelToUse === 'gemini-3.8-flash-lite-tts') liteTtsBlockedUntil = until;
        else flashTtsBlockedUntil = until;
        console.warn(`[/api/tts-stream] ${modelToUse} quota reached.`);
        if (!res.headersSent) {
          res.status(429).json({ error: message, code: 'QUOTA_EXCEEDED' });
          return;
        }
      } else {
        console.error('[/api/tts-stream error]', message);
      }
      if (!res.headersSent) {
        res.status(502).json({ error: message });
      } else if (!clientClosed) {
        res.write(`${JSON.stringify({ error: message })}\n`);
        res.end();
      }
    }
  });

  app.post('/api/puzzles', async (req: Request, res: Response) => {
    try {
      const ageTier: 'sprout' | 'explorer' | 'master' | 'adult' =
        req.body?.ageTier === 'sprout' ||
        req.body?.ageTier === 'master' ||
        req.body?.ageTier === 'adult'
          ? req.body.ageTier
          : 'explorer';
      const track =
        req.body?.track === 'math' ||
        req.body?.track === 'words' ||
        req.body?.track === 'science'
          ? (req.body.track as 'math' | 'words' | 'science')
          : 'mixed';
      const levelNumber = Math.max(1, Math.min(99, Number(req.body?.levelNumber) || 1));
      const count = Math.max(4, Math.min(12, Number(req.body?.count) || 8));
      const avoidPrompts = Array.isArray(req.body?.avoidPrompts)
        ? req.body.avoidPrompts
            .filter((p: unknown): p is string => typeof p === 'string' && p.trim().length > 0)
            .slice(0, 30)
        : [];

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server.',
          code: 'NO_API_KEY',
        });
        return;
      }

      const now = Date.now();
      if (puzzleQuotaBlockedUntil > now) {
        const retryAfterSeconds = Math.max(1, Math.ceil((puzzleQuotaBlockedUntil - now) / 1000));
        res.status(429).json({
          error: 'AI question generator cooldown active.',
          code: 'QUOTA_EXCEEDED',
          retryAfterSeconds,
        });
        return;
      }

      const tierSpec =
        ageTier === 'sprout'
          ? 'Ages 4-6 (very short playful words, single-digit adding/taking away up to 12, simple animal/plant/sky nature facts, 1-2 word answer choices).'
          : ageTier === 'explorer'
            ? 'Ages 7-9 (grade 2-4 vocabulary, compound words/antonyms/prefixes, multiplication/division/missing addends, solar system/habitats/states of matter, concise choices).'
            : ageTier === 'master'
              ? 'Ages 10+ (academic Greek/Latin roots, order of operations, fractions/percentages, perimeter/area, physics/biology/earth science, distinct concise choices).'
              : 'Adults 18+ / Pro Challenge (university & career topics: calculus derivatives/integrals, linear algebra determinants, logarithms, combinatorics & probability, Big-O algorithms, quantum physics, thermodynamics, molecular biology/CRISPR, macroeconomics/game theory, formal logical fallacies, rhetoric & GRE vocabulary; use subtle, plausible distractors).';

      const trackSpec =
        track === 'mixed'
          ? 'Mix roughly evenly across categories "math", "words", and "science".'
          : `All puzzles MUST belong strictly to category "${track}".`;

      const avoidBlock =
        avoidPrompts.length > 0
          ? `\nDo NOT repeat or closely paraphrase any of these already-seen questions:\n- ${avoidPrompts.join('\n- ')}`
          : '';

      const audienceTone =
        ageTier === 'adult'
          ? 'challenging, intellectually stimulating trivia & problem-solving questions for adults'
          : 'unique, kid-friendly woodland-adventure trivia & puzzle questions';

      const userPrompt =
        `Generate ${count} ${audienceTone} for Level ${levelNumber} of "Starseed Valley".\n` +
        `Difficulty tier: ${ageTier} — ${tierSpec}\n` +
        `Subject track: ${trackSpec}\n` +
        `Rules:\n` +
        `- Keep prompts crisp (under 115 characters) and choices concise (1 to 4 words each).\n` +
        `- Never use trick wording. Every correctAnswer must be unambiguously right, and both wrongAnswers must be plausible yet clearly distinct from correctAnswer and from each other.\n` +
        `- Set equationText to a short equation like "d/dx (3x² + 5x) at x=2" or "7 × 4 = ?" when helpful for math, otherwise empty string "".` +
        avoidBlock;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction:
            ageTier === 'adult'
              ? 'You are a university trivia and STEM puzzle author creating sharp, rigorous, engaging multiple-choice questions for adults.'
              : 'You are an educational children game designer creating fresh, accurate, joyful multiple-choice puzzles.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                category: {
                  type: Type.STRING,
                  description: 'Must be exactly "math", "words", or "science".',
                },
                title: {
                  type: Type.STRING,
                  description: 'Short 2 to 3 word puzzle title.',
                },
                prompt: {
                  type: Type.STRING,
                  description: 'Clear, cheerful question text under 110 characters.',
                },
                equationText: {
                  type: Type.STRING,
                  description: 'Optional short math equation like "8 × 3 = ?" or empty string.',
                },
                correctAnswer: {
                  type: Type.STRING,
                  description: 'Short accurate answer string (1-4 words).',
                },
                wrongAnswers: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Exactly 2 plausible but clearly incorrect distractor strings.',
                },
                hint: {
                  type: Type.STRING,
                  description: 'One short helpful sentence that guides without giving away the word.',
                },
                funFact: {
                  type: Type.STRING,
                  description: 'One cheerful educational sentence shown after solving.',
                },
              },
              required: [
                'category',
                'title',
                'prompt',
                'equationText',
                'correctAnswer',
                'wrongAnswers',
                'hint',
                'funFact',
              ],
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '[]').trim());
      if (!Array.isArray(parsed)) {
        res.status(502).json({ error: 'Invalid AI puzzle response format.', code: 'AI_ERROR' });
        return;
      }

      const cleanPuzzles = parsed
        .map((item) => {
          const cat =
            item?.category === 'math' || item?.category === 'words' || item?.category === 'science'
              ? item.category
              : track === 'mixed'
                ? 'science'
                : track;
          const title = typeof item?.title === 'string' ? item.title.trim().slice(0, 48) : '';
          const prompt = typeof item?.prompt === 'string' ? item.prompt.trim().slice(0, 180) : '';
          const answer = typeof item?.correctAnswer === 'string' ? item.correctAnswer.trim().slice(0, 48) : '';
          const eq = typeof item?.equationText === 'string' ? item.equationText.trim().slice(0, 40) : '';
          const wrongs = Array.isArray(item?.wrongAnswers)
            ? item.wrongAnswers
                .filter((w: unknown): w is string => typeof w === 'string' && w.trim().length > 0)
                .map((w: string) => w.trim().slice(0, 48))
                .filter((w: string) => w.toLowerCase() !== answer.toLowerCase())
            : [];
          const uniqueWrongs = Array.from(new Set<string>(wrongs)).slice(0, 2);
          const hint = typeof item?.hint === 'string' ? item.hint.trim().slice(0, 140) : '';
          const funFact = typeof item?.funFact === 'string' ? item.funFact.trim().slice(0, 160) : '';

          if (!title || !prompt || !answer || uniqueWrongs.length < 2 || !hint || !funFact) {
            return null;
          }
          return {
            category: cat,
            title,
            prompt,
            equationText: eq || undefined,
            correctAnswer: answer,
            wrongAnswers: uniqueWrongs as [string, string],
            hint,
            funFact,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      res.json({ puzzles: cleanPuzzles, model: 'gemini-4-hydrogen' });
    } catch (err: unknown) {
      const { isQuota, message } = isQuotaError(err);
      if (isQuota) {
        puzzleQuotaBlockedUntil = Date.now() + parseRetryAfterMs(message);
        console.warn('[/api/puzzles] Gemini quota reached; client will continue using expanded local banks.');
        res.status(429).json({
          error: 'AI question quota reached.',
          code: 'QUOTA_EXCEEDED',
        });
        return;
      }
      console.error('[/api/puzzles error]', message);
      res.status(502).json({ error: message, code: 'AI_ERROR' });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Starseed Valley server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
