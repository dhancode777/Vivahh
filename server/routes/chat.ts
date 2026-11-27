import express from 'express';
import { db } from '../db';
import { rateLimit } from '../auth';
import {
  askVivahConcierge,
  askVivahConciergeStream,
  getGeminiClient,
  isAbortLikeError,
} from '../services/geminiClient';
import { sanitizeChatHistory, validateChatMessage } from '../../src/utils/chatHelpers';

const router = express.Router();
const CHATBOT_SETTING_KEY = 'chatbot_enabled';

export function isChatbotEnabled(): boolean {
  const row = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get(CHATBOT_SETTING_KEY) as { value: string } | undefined;
  return row ? row.value === 'true' : true;
}

export function setChatbotEnabled(enabled: boolean): boolean {
  db.prepare(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(CHATBOT_SETTING_KEY, enabled ? 'true' : 'false');
  return enabled;
}

function mapChatError(err: unknown): { status: number; message: string } {
  const errMsg = err instanceof Error ? err.message : 'Unable to reach AI assistant.';
  if (
    errMsg === 'GEMINI_API_KEY_MISSING' ||
    errMsg.includes('API_KEY_INVALID') ||
    errMsg.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 503,
      message: 'AI concierge is unavailable right now. Please use the homepage Contact form.',
    };
  }
  if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
    return {
      status: 429,
      message: 'Our AI concierge is receiving high volume right now. Please try again in a moment.',
    };
  }
  if (errMsg === 'AI_UPSTREAM_TIMEOUT' || isAbortLikeError(err)) {
    return {
      status: 504,
      message: 'The AI concierge took too long to respond. Please try sending your question again.',
    };
  }
  return {
    status: 502,
    message: 'Unable to generate a response right now. Please try again or use our Concierge Desk form.',
  };
}

router.get('/status', (_req, res) => {
  res.json({ enabled: isChatbotEnabled() });
});

router.post('/', rateLimit(25, 60_000), async (req, res) => {
  if (!isChatbotEnabled()) {
    return res.status(403).json({
      error: 'The AI assistant is currently turned off by the administrator.',
    });
  }

  const { valid, cleaned, error } = validateChatMessage(req.body?.message);
  if (!valid) {
    return res.status(400).json({ error: error || 'Please enter a valid question.' });
  }

  const history = sanitizeChatHistory(req.body?.history);
  const lang = req.body?.lang === 'mr' ? 'mr' : 'en';

  try {
    const reply = await askVivahConcierge(cleaned, history, lang);
    return res.json({ reply });
  } catch (err) {
    const mapped = mapChatError(err);
    if (mapped.status === 504) {
      console.warn('Vivah AI chat timeout:', err instanceof Error ? err.message : err);
    } else {
      console.error('Vivah AI chat error:', err);
    }
    return res.status(mapped.status).json({ error: mapped.message });
  }
});

router.post('/stream', rateLimit(25, 60_000), async (req, res) => {
  if (!isChatbotEnabled()) {
    return res.status(403).json({
      error: 'The AI assistant is currently turned off by the administrator.',
    });
  }

  const { valid, cleaned, error } = validateChatMessage(req.body?.message);
  if (!valid) {
    return res.status(400).json({ error: error || 'Please enter a valid question.' });
  }

  try {
    getGeminiClient();
  } catch (err) {
    const mapped = mapChatError(err);
    return res.status(mapped.status).json({ error: mapped.message });
  }

  const history = sanitizeChatHistory(req.body?.history);
  const lang = req.body?.lang === 'mr' ? 'mr' : 'en';

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  try {
    for await (const delta of askVivahConciergeStream(cleaned, history, lang, abortController.signal)) {
      if (abortController.signal.aborted || res.writableEnded) break;
      res.write(`data: ${JSON.stringify({ delta })}\n\n`);
    }
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : '';
    if (abortController.signal.aborted || errMsg === 'CLIENT_DISCONNECTED') {
      return;
    }
    const mapped = mapChatError(err);
    if (mapped.status === 504) {
      console.warn('Vivah AI stream timeout:', errMsg);
    } else {
      console.error('Vivah AI stream error:', err);
    }
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ error: mapped.message })}\n\n`);
      res.end();
    }
  }
});

export default router;
