import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { ChatTurn } from '../../src/utils/chatHelpers';
import { getListingFeeConfig } from './paymentSettings';

let cachedClient: { apiKey: string; client: GoogleGenAI } | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY_MISSING');
    err.name = 'GeminiConfigError';
    throw err;
  }
  if (!cachedClient || cachedClient.apiKey !== apiKey) {
    cachedClient = {
      apiKey,
      client: new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }),
    };
  }
  return cachedClient.client;
}

function buildSystemInstruction(): string {
  const { feeInr } = getListingFeeConfig();
  const feeText =
    feeInr > 0
      ? `One-time listing fee at Step 8 (Review & Submit): ₹${feeInr.toLocaleString('en-IN')} (adjustable by admin). After payment completes, the profile goes to the administrator for approval and listing.`
      : 'Submission at Step 8 (Review & Submit) is currently complimentary; once submitted, the profile goes to the administrator for approval and listing.';

  return `You are the official AI Concierge for Vivah (विवाह), a luxury private Indian matrimonial platform.
Reply warmly and concisely in 1 to 2 crisp sentences (under 55 words unless step-by-step detail is explicitly requested) using only verified Vivah facts:
- Registration (/register): Free account creation for Brides and Grooms (age 21+, email, private mobile, 8+ char password). Admin console is separate at /admin.
- 8-Step Biodata (/biodata/create): Basic, Personal, Education & Career, Family, Lifestyle, Partner Preferences, up to 6 Photos, Review & Submit (auto-saves drafts).
- Payment & Approval: ${feeText}
- Privacy: Phone numbers and emails are never shown publicly. Photo visibility (Public, Accepted Connections Only, Private) is set in Dashboard Privacy Settings. Private 1-on-1 messaging unlocks only after mutual interest acceptance.
- Languages: English (ENG) & Marathi (मराठी) switcher in the top bar.
- Concierge: Direct visitors to the Contact form on the homepage (#contact). Do not share or invent any phone number or email address.`.trim();
}

function buildPromptConfig(message: string, history: ChatTurn[], lang: 'en' | 'mr') {
  const languageDirective =
    lang === 'mr'
      ? 'Reply in natural, polite Marathi (मराठी) using "विवाह" for the brand unless the user asks for English.'
      : 'Reply in clear, warm English (or Marathi if the user wrote in Marathi).';

  const recentHistory = history.slice(-4);
  const contents = [
    ...recentHistory.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user' as const,
      parts: [{ text: message }],
    },
  ];

  return {
    contents,
    systemInstruction: `${buildSystemInstruction()}\n\n${languageDirective}`,
  };
}

function isFatalConfigError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : '';
  return (
    msg.includes('API_KEY_INVALID') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('GEMINI_API_KEY_MISSING')
  );
}

export function isAbortLikeError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: unknown }).name;
  const msg = (err as { message?: unknown }).message;
  return (
    name === 'AbortError' ||
    (typeof msg === 'string' && msg.toLowerCase().includes('operation was aborted'))
  );
}

interface StreamWinner {
  id: string;
  firstDelta: string;
  iterator: AsyncIterator<{ text?: string }>;
  controller: AbortController;
}

async function openStreamAttempt(
  id: string,
  ai: GoogleGenAI,
  model: string,
  thinkingLevel: ThinkingLevel | undefined,
  contents: ReturnType<typeof buildPromptConfig>['contents'],
  systemInstruction: string,
  firstTokenTimeoutMs: number,
  externalSignal?: AbortSignal
): Promise<StreamWinner> {
  if (externalSignal?.aborted) {
    throw new Error('CLIENT_DISCONNECTED');
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeoutTimer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, firstTokenTimeoutMs);

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const stream = await ai.models.generateContentStream({
      model,
      contents,
      config: {
        systemInstruction,
        ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        abortSignal: controller.signal,
      },
    });

    const iterator = stream[Symbol.asyncIterator]();
    while (true) {
      const next = await iterator.next();
      if (next.done) {
        throw new Error(`Empty stream from ${model}`);
      }
      const delta = next.value?.text ?? '';
      if (delta) {
        clearTimeout(timeoutTimer);
        externalSignal?.removeEventListener('abort', onExternalAbort);
        return { id, firstDelta: delta, iterator, controller };
      }
    }
  } catch (err) {
    clearTimeout(timeoutTimer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
    if (externalSignal?.aborted) {
      throw new Error('CLIENT_DISCONNECTED');
    }
    if (timedOut || isAbortLikeError(err)) {
      throw new Error('AI_UPSTREAM_TIMEOUT');
    }
    throw err;
  }
}

async function fallbackGenerateContent(
  ai: GoogleGenAI,
  model: string,
  thinkingLevel: ThinkingLevel | undefined,
  contents: ReturnType<typeof buildPromptConfig>['contents'],
  systemInstruction: string,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<string> {
  if (externalSignal?.aborted) {
    throw new Error('CLIENT_DISCONNECTED');
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
        ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        abortSignal: controller.signal,
      },
    });
    const text = (response.text || '').trim();
    if (!text) {
      throw new Error(`Empty response from ${model}`);
    }
    return text;
  } catch (err) {
    if (externalSignal?.aborted) {
      throw new Error('CLIENT_DISCONNECTED');
    }
    if (timedOut || isAbortLikeError(err)) {
      throw new Error('AI_UPSTREAM_TIMEOUT');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function askVivahConcierge(
  message: string,
  history: ChatTurn[],
  lang: 'en' | 'mr'
): Promise<string> {
  let full = '';
  for await (const delta of askVivahConciergeStream(message, history, lang)) {
    full += delta;
  }
  const trimmed = full.trim();
  if (!trimmed) {
    throw new Error('Empty response received from AI assistant.');
  }
  return trimmed;
}

export async function* askVivahConciergeStream(
  message: string,
  history: ChatTurn[],
  lang: 'en' | 'mr',
  externalSignal?: AbortSignal
): AsyncGenerator<string> {
  const ai = getGeminiClient();
  const { contents, systemInstruction } = buildPromptConfig(message, history, lang);

  // Start fast Flash Lite stream immediately with generous 15s first-token window
  const p0 = openStreamAttempt(
    'p0',
    ai,
    'gemini-3.1-flash-lite',
    ThinkingLevel.MINIMAL,
    contents,
    systemInstruction,
    15_000,
    externalSignal
  );

  type FastOutcome =
    | { kind: 'ok'; res: StreamWinner }
    | { kind: 'err'; err: unknown }
    | { kind: 'hedge' };

  let winner: StreamWinner | null = null;
  const activePeers: Array<{ id: string; promise: Promise<StreamWinner> }> = [
    { id: 'p0', promise: p0 },
  ];

  try {
    // Wait up to 3.0s for Flash Lite's first token before hedging with gemini-4-hydrogen
    const fastResult = await Promise.race<FastOutcome>([
      p0.then(
        (res): FastOutcome => ({ kind: 'ok', res }),
        (err): FastOutcome => ({ kind: 'err', err })
      ),
      new Promise<FastOutcome>((resolve) => setTimeout(() => resolve({ kind: 'hedge' }), 3_000)),
    ]);

    if (fastResult.kind === 'ok') {
      winner = fastResult.res;
    } else if (fastResult.kind === 'err') {
      if (externalSignal?.aborted || isFatalConfigError(fastResult.err)) {
        throw fastResult.err;
      }
      const pRetry = openStreamAttempt(
        'pRetry',
        ai,
        'gemini-4-hydrogen',
        ThinkingLevel.LOW,
        contents,
        systemInstruction,
        20_000,
        externalSignal
      );
      pRetry.catch(() => {});
      activePeers.push({ id: 'pRetry', promise: pRetry });
      winner = await pRetry;
    } else {
      // Hedge after 3.0s: keep p0 alive AND start gemini-4-hydrogen concurrently
      const p1 = openStreamAttempt(
        'p1',
        ai,
        'gemini-4-hydrogen',
        ThinkingLevel.LOW,
        contents,
        systemInstruction,
        20_000,
        externalSignal
      );
      p0.catch(() => {});
      p1.catch(() => {});
      activePeers.push({ id: 'p1', promise: p1 });
      winner = await Promise.any([p0, p1]);
    }
  } catch (err) {
    // Abort all open stream peers before falling back
    for (const peer of activePeers) {
      peer.promise.then((r) => r.controller.abort()).catch(() => {});
    }

    if (externalSignal?.aborted) {
      throw new Error('CLIENT_DISCONNECTED');
    }

    const errors = err instanceof AggregateError ? err.errors : [err];
    const fatal = errors.find(isFatalConfigError);
    if (fatal) {
      throw fatal;
    }

    // Final reliable fallback via non-streaming generateContent on gemini-3.1-flash-lite
    const fallbackText = await fallbackGenerateContent(
      ai,
      'gemini-3.1-flash-lite',
      undefined,
      contents,
      systemInstruction,
      20_000,
      externalSignal
    );
    yield fallbackText;
    return;
  }

  // Abort any slower hedged peer once winner starts streaming
  for (const peer of activePeers) {
    if (peer.id !== winner.id) {
      peer.promise.then((r) => r.controller.abort()).catch(() => {});
    }
  }

  let streamTimedOut = false;
  const streamTimeout = setTimeout(() => {
    streamTimedOut = true;
    winner!.controller.abort();
  }, 15_000);
  const onExternalAbort = () => winner!.controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    yield winner.firstDelta;
    while (true) {
      const next = await winner.iterator.next();
      if (next.done) break;
      const delta = next.value?.text ?? '';
      if (delta) {
        yield delta;
      }
    }
  } catch (err) {
    if (externalSignal?.aborted) {
      throw new Error('CLIENT_DISCONNECTED');
    }
    if (streamTimedOut || isAbortLikeError(err)) {
      throw new Error('AI_UPSTREAM_TIMEOUT');
    }
    throw err;
  } finally {
    clearTimeout(streamTimeout);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}
