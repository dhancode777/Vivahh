import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, Sparkles, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { getInMemoryToken } from '../../services/api';
import { parseSseBuffer, type ChatTurn } from '../../utils/chatHelpers';

interface HomepageChatbotProps {
  enabled: boolean;
}

export function HomepageChatbot({ enabled }: HomepageChatbotProps) {
  const { lang, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled) {
      abortRef.current?.abort();
      setOpen(false);
    }
  }, [enabled]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, turns, loading, streamingText]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  if (!enabled) return null;

  const suggestedQueries = [t('chat.q1'), t('chat.q2'), t('chat.q3')];

  const clearConversation = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setTurns([]);
    setStreamingText('');
    setLoading(false);
    setErrorMsg(null);
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const historySnapshot = turns;
    const nextTurns: ChatTurn[] = [...turns, { role: 'user', text: trimmed }];
    setTurns(nextTurns);
    setInput('');
    setErrorMsg(null);
    setStreamingText('');
    setLoading(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'fetch',
      };
      const token = getInMemoryToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch('/api/chat/stream', {
        method: 'POST',
        credentials: 'include',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          history: historySnapshot,
          lang,
        }),
      });

      if (!res.ok) {
        const contentType = res.headers.get('content-type') || '';
        const errPayload = contentType.includes('application/json')
          ? await res.json().catch(() => null)
          : null;
        const msg =
          errPayload && typeof errPayload === 'object' && 'error' in errPayload
            ? String((errPayload as { error: string }).error)
            : t('chat.errorGeneric');
        throw new Error(msg);
      }

      if (!res.body) {
        throw new Error(t('chat.errorGeneric'));
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const { events, remainder } = parseSseBuffer(buffer);
        buffer = remainder;

        for (const ev of events) {
          if (ev.error) {
            streamError = ev.error;
          } else if (ev.delta) {
            accumulated += ev.delta;
            setStreamingText(accumulated);
          }
        }
      }

      if (buffer.trim()) {
        const { events } = parseSseBuffer(`${buffer}\n\n`);
        for (const ev of events) {
          if (ev.error) {
            streamError = ev.error;
          } else if (ev.delta) {
            accumulated += ev.delta;
          }
        }
      }

      if (streamError && !accumulated.trim()) {
        throw new Error(streamError);
      }

      const finalReply = accumulated.trim();
      if (!finalReply) {
        throw new Error(t('chat.errorGeneric'));
      }

      setTurns((prev) => [...prev, { role: 'model', text: finalReply }]);
      setStreamingText('');
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setStreamingText('');
      setErrorMsg(err instanceof Error ? err.message : t('chat.errorGeneric'));
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <div
          role="dialog"
          aria-label={t('chat.title')}
          className="w-[calc(100vw-2.5rem)] sm:w-[385px] max-h-[540px] flex flex-col rounded-2xl bg-white border border-[#E4DBCE] shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[#641E32] text-[#FAF8F4] px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#C5A46D]/20 border border-[#C5A46D]/50 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-[#E6C78B]" />
              </div>
              <div className="min-w-0">
                <p className="font-serif text-lg font-semibold leading-tight truncate">
                  {t('chat.title')}
                </p>
                <p className="text-[11px] text-[#E8DDD1] truncate">{t('chat.subtitle')}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {turns.length > 0 && (
                <button
                  type="button"
                  onClick={clearConversation}
                  aria-label={t('chat.clear')}
                  title={t('chat.clear')}
                  className="p-1.5 rounded-lg text-[#EAE0D5] hover:bg-white/10 hover:text-white transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('chat.close')}
                className="p-1.5 rounded-lg text-[#EAE0D5] hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF8F4] min-h-[260px] max-h-[360px]"
          >
            {/* Initial Greeting */}
            <div className="flex justify-start">
              <div className="max-w-[86%] rounded-2xl rounded-tl-sm bg-white border border-[#E7DFD3] px-3.5 py-2.5 text-xs sm:text-sm text-[#252525] leading-relaxed shadow-xs">
                {t('chat.greeting')}
              </div>
            </div>

            {/* Suggested starter questions when empty */}
            {turns.length === 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-[#77716D]">{t('chat.suggested')}</p>
                <div className="flex flex-col gap-1.5">
                  {suggestedQueries.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      disabled={loading}
                      className="text-left text-xs px-3 py-2 rounded-lg border border-[#DFD5C7] bg-white text-[#641E32] hover:bg-[#F5EFE6] hover:border-[#C5A46D] transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Conversation turns */}
            {turns.map((turn, idx) => (
              <div
                key={`${turn.role}-${idx}`}
                className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    turn.role === 'user'
                      ? 'rounded-tr-sm bg-[#641E32] text-[#FAF8F4]'
                      : 'rounded-tl-sm bg-white border border-[#E7DFD3] text-[#252525] shadow-xs'
                  }`}
                >
                  {turn.text}
                </div>
              </div>
            ))}

            {loading && streamingText && (
              <div className="flex justify-start">
                <div className="max-w-[86%] rounded-2xl rounded-tl-sm bg-white border border-[#E7DFD3] px-3.5 py-2.5 text-xs sm:text-sm text-[#252525] leading-relaxed whitespace-pre-wrap shadow-xs">
                  {streamingText}
                </div>
              </div>
            )}

            {loading && !streamingText && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-tl-sm bg-white border border-[#E7DFD3] px-3.5 py-2 text-xs text-[#77716D]">
                  {t('chat.thinking')}
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-lg border border-[#F2C9C9] bg-[#FDF2F2] px-3 py-2 text-xs text-[#9B1C1C]"
              >
                {errorMsg}
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-[#EAE2D6] flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t('chat.placeholder')}
              maxLength={1000}
              disabled={loading}
              aria-label={t('chat.placeholder')}
              className="flex-1 rounded-lg border border-[#DCD4C8] bg-[#FAF8F4] px-3 py-2 text-sm text-[#252525] placeholder:text-[#8E8782] focus:outline-none focus:border-[#641E32]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label={t('chat.send')}
              className="w-10 h-10 rounded-lg bg-[#641E32] text-[#FAF8F4] flex items-center justify-center hover:bg-[#501627] disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('chat.launcher')}
          className="inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#641E32] text-[#FAF8F4] border border-[#C5A46D]/60 shadow-xl hover:bg-[#511728] transition-all cursor-pointer"
        >
          <MessageCircle className="w-4 h-4 text-[#E6C78B]" />
          <span className="text-xs sm:text-sm font-medium tracking-wide">{t('chat.launcher')}</span>
        </button>
      )}
    </div>
  );
}
