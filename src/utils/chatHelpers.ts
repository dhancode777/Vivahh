export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

export const MAX_CHAT_MESSAGE_LENGTH = 1000;
export const MAX_CHAT_HISTORY_TURNS = 10;

export function validateChatMessage(raw: unknown): {
  valid: boolean;
  cleaned: string;
  error?: string;
} {
  if (typeof raw !== 'string') {
    return { valid: false, cleaned: '', error: 'Please enter a valid question.' };
  }
  const cleaned = raw.trim();
  if (!cleaned) {
    return { valid: false, cleaned: '', error: 'Please enter a question before sending.' };
  }
  if (cleaned.length > MAX_CHAT_MESSAGE_LENGTH) {
    return {
      valid: false,
      cleaned: cleaned.slice(0, MAX_CHAT_MESSAGE_LENGTH),
      error: `Questions must be ${MAX_CHAT_MESSAGE_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true, cleaned };
}

export function sanitizeChatHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: ChatTurn[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    if ((role === 'user' || role === 'model') && typeof text === 'string') {
      const trimmed = text.trim().slice(0, MAX_CHAT_MESSAGE_LENGTH);
      if (trimmed) {
        cleaned.push({ role, text: trimmed });
      }
    }
  }
  return cleaned.slice(-MAX_CHAT_HISTORY_TURNS);
}

export interface SseChatEvent {
  delta?: string;
  done?: boolean;
  error?: string;
}

export function parseSseBuffer(buffer: string): {
  events: SseChatEvent[];
  remainder: string;
} {
  const normalized = buffer.replace(/\r\n/g, '\n');
  const blocks = normalized.split('\n\n');
  const remainder = blocks.pop() ?? '';
  const events: SseChatEvent[] = [];

  for (const block of blocks) {
    const dataLines = block
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim());
    if (dataLines.length === 0) continue;
    const payload = dataLines.join('\n');
    try {
      const parsed = JSON.parse(payload) as SseChatEvent;
      if (parsed && typeof parsed === 'object') {
        events.push(parsed);
      }
    } catch {
      // Ignore malformed/partial frames
    }
  }

  return { events, remainder };
}

