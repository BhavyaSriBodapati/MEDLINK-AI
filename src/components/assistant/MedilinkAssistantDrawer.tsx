import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Cpu,
  Globe,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AssistantReply,
  SUGGESTED_QUESTIONS,
  generateConversationalReply,
} from '../../utils/assistantEngine';
import { AvailabilityBadge, RiskBadge } from '../common/StatusBadge';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  reply?: AssistantReply;
}

interface MedilinkAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
}

function createWelcomeMessage(): ChatMessage {
  return {
    id: 'welcome',
    sender: 'assistant',
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    text: 'Hello! I am MEDILINK AI Assistant. Every answer I provide retrieves live records from your inventory, shortage calculations, moving-average forecasts, expiry ledger, and Guntur regional availability before generating an explanation.',
    reply: {
      intent: 'overview',
      answer: '',
      highlights: [],
      structuredItems: [],
      sourceNote: 'Grounded in Live LocalStorage Database & Prediction Engine',
      engineMode: 'local',
    },
  };
}

export const MedilinkAssistantDrawer: React.FC<MedilinkAssistantDrawerProps> = ({
  open,
  onClose,
}) => {
  const { db, currentUser, shortageAnalyses, expiryRecords } = useApp();
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [scopeAllNetwork, setScopeAllNetwork] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage()]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch('/api/gemini-narrate')
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((data: { available?: boolean }) => {
        if (active) setGeminiAvailable(Boolean(data.available));
      })
      .catch(() => {
        if (active) setGeminiAvailable(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, isThinking, open]);

  if (!open) return null;

  const isPharmacyUser = currentUser?.role === 'pharmacy' && Boolean(currentUser.pharmacyId);
  const activePharmacyScope =
    isPharmacyUser && !scopeAllNetwork ? currentUser?.pharmacyId : undefined;

  const handleAsk = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isThinking) return;

    const nowTime = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: nowTime,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);

    const reply = await generateConversationalReply(
      trimmed,
      db,
      shortageAnalyses,
      expiryRecords,
      activePharmacyScope
    );

    const botMsg: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      sender: 'assistant',
      text: reply.answer,
      timestamp: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      reply,
    };

    setMessages((prev) => [...prev, botMsg]);
    setIsThinking(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy-950/45 backdrop-blur-[1px]">
      <div
        className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl animate-fade-in"
        role="dialog"
        aria-modal="true"
        aria-label="MEDILINK AI Assistant"
      >
        {/* Header */}
        <div className="border-b border-navy-800 bg-navy-900 px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500 text-navy-950 shadow-sm">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold tracking-tight">MEDILINK AI Assistant</h3>
                <p className="text-[11px] text-teal-300">
                  Data-Grounded Supply Analyst • Zero Invented Numbers
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMessages([createWelcomeMessage()])}
                title="Clear conversation history"
                className="rounded-xl p-1.5 text-slate-300 transition hover:bg-navy-800 hover:text-white"
                aria-label="Clear chat history"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl p-1.5 text-slate-300 transition hover:bg-navy-800 hover:text-white"
                aria-label="Close AI Assistant"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Engine & Scope Status Bar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-navy-800 pt-2.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-800 px-2.5 py-0.5 font-medium text-teal-200">
              <Cpu className="h-3 w-3 text-teal-400" />
              {geminiAvailable
                ? 'Gemini NLG + Deterministic Data Engine'
                : 'Deterministic Local Engine (No External Key Needed)'}
            </span>

            {isPharmacyUser && (
              <button
                type="button"
                onClick={() => setScopeAllNetwork((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full border border-teal-500/40 bg-teal-600/20 px-2.5 py-0.5 font-semibold text-teal-200 transition hover:bg-teal-600/35"
              >
                <Globe className="h-3 w-3" />
                {scopeAllNetwork ? 'Scope: All 8 Pharmacies' : 'Scope: My Pharmacy Only'}
              </button>
            )}
          </div>
        </div>

        {/* Suggested Questions */}
        <div className="border-b border-slate-100 bg-[#f8fafc] px-4 py-3">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-teal-600" />
            Suggested Questions
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((sq) => (
              <button
                key={sq}
                type="button"
                disabled={isThinking}
                onClick={() => handleAsk(sq)}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-left text-[11px] font-medium text-navy-900 transition hover:border-teal-500 hover:bg-teal-50 hover:text-teal-800 disabled:opacity-60"
              >
                {sq}
              </button>
            ))}
          </div>
        </div>

        {/* Message History */}
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-2.5 animate-slide-up ${
                m.sender === 'user' ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                  m.sender === 'user'
                    ? 'bg-navy-900 text-white'
                    : 'bg-teal-100 text-teal-800'
                }`}
              >
                {m.sender === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>

              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-3 text-xs leading-relaxed ${
                  m.sender === 'user'
                    ? 'bg-navy-900 text-white shadow-sm'
                    : 'border border-slate-200 bg-[#f8fafc] text-slate-800'
                }`}
              >
                <div className="whitespace-pre-line">{m.text}</div>

                {/* Highlight KPI Chips */}
                {m.reply?.highlights && m.reply.highlights.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-1.5">
                    {m.reply.highlights.map((h) => {
                      const toneClass =
                        h.tone === 'critical'
                          ? 'border-rose-200 bg-rose-50 text-rose-800'
                          : h.tone === 'warning'
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : h.tone === 'good'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-white text-navy-900';
                      return (
                        <div key={h.label} className={`rounded-xl border px-2.5 py-1.5 ${toneClass}`}>
                          <div className="text-[10px] opacity-80">{h.label}</div>
                          <div className="text-xs font-bold tabular-nums">{h.value}</div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Structured Grounded Records */}
                {m.reply?.structuredItems && m.reply.structuredItems.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {m.reply.structuredItems.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <div className="min-w-0">
                            <div className="font-bold text-navy-900">{item.title}</div>
                            <div className="text-[11px] text-slate-500">{item.subtitle}</div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            {item.riskLevel && <RiskBadge level={item.riskLevel} />}
                            {item.availabilityStatus && (
                              <AvailabilityBadge status={item.availabilityStatus} />
                            )}
                          </div>
                        </div>
                        <div className="mt-1.5 inline-block rounded-md bg-navy-50 px-2 py-0.5 text-[11px] font-bold text-navy-900 tabular-nums">
                          {item.quantityLabel}
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                          {item.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div
                  className={`mt-2 flex items-center justify-between gap-2 border-t pt-1.5 text-[10px] ${
                    m.sender === 'user'
                      ? 'border-navy-700 text-slate-300'
                      : 'border-slate-200/70 text-slate-500'
                  }`}
                >
                  <span className="truncate">{m.reply?.sourceNote ?? 'User Query'}</span>
                  <span className="shrink-0 tabular-nums">{m.timestamp}</span>
                </div>
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex items-center gap-2.5 animate-fade-in">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-800">
                <Bot className="h-4 w-4" />
              </div>
              <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2 text-xs text-slate-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
                Retrieving live inventory &amp; prediction metrics...
              </div>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAsk(input);
          }}
          className="border-t border-slate-200 bg-white p-3.5"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about urgent restocks, Insulin stock, 15d forecast..."
              className="flex-1 rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 text-xs text-navy-900 outline-none focus:border-teal-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={isThinking || !input.trim()}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
