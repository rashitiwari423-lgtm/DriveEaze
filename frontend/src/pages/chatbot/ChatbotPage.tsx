import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Bot, Send, Sparkles } from 'lucide-react';
import { Button, Card, CardHeader, PageHeader } from '@/components';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { generateChatbotReply } from '@/services/api/chatbotEngine';
import type { ChatMessage } from '@/types/domain';
import { cn } from '@/utils/cn';

const OWNER_SUGGESTIONS = [
  'How much did I earn this month?',
  'What are my total expenses?',
  'Which course generated the highest revenue?',
  'Who has pending payments?',
  'Which licences expire this month?',
  'Which vehicles have the highest maintenance cost?',
];

const LEARNER_SUGGESTIONS = [
  'How many lessons are left?',
  'When does my learner’s licence expire?',
  'How do I freeze my course?',
];

export function ChatbotPage() {
  const { user } = useAuth();
  const { learners, courses, bookings, payments, expenses, vehicles, licences } = useAppData();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-welcome',
      sender: 'assistant',
      text: `Hello ${user?.name.split(' ')[0] ?? 'there'}! I answer questions strictly within your ${user?.roleLabel ?? 'current'} permissions using verified FirstGear data.`,
      timestamp: 'Now',
    },
  ]);

  const suggestions = user?.role === 'LEARNER' ? LEARNER_SUGGESTIONS : OWNER_SUGGESTIONS;

  const sendPrompt = (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading || !user) return;

    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: 'Just now',
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    window.setTimeout(() => {
      try {
        const reply = generateChatbotReply(trimmed, {
          role: user.role,
          learnerId: user.learnerId,
          learners,
          courses,
          bookings,
          payments,
          expenses,
          vehicles,
          licences,
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            sender: 'assistant',
            timestamp: 'Just now',
            ...reply,
          },
        ]);
      } catch {
        setErrorMsg('Assistant failed to compute a verified answer. Please retry.');
      } finally {
        setLoading(false);
      }
    }, 320);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="FirstGear Assistant"
        subtitle="Permission-aware operational and financial assistant backed by deterministic school queries."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4 h-fit">
          <CardHeader
            title="Suggested Questions"
            subtitle={`Scoped for ${user?.roleLabel}`}
            action={<Sparkles className="h-4 w-4 text-brand-gold" aria-hidden="true" />}
          />
          <div className="space-y-2">
            {suggestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendPrompt(q)}
                className="flex w-full items-center justify-between gap-2 rounded-control border border-line bg-brand-cream-soft/75 px-3.5 py-2.5 text-left text-xs font-medium text-ink-primary hover:border-brand-purple hover:bg-brand-purple-tint/40 transition-colors"
              >
                <span>{q}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-brand-purple" aria-hidden="true" />
              </button>
            ))}
          </div>
        </Card>

        <Card padding="none" className="lg:col-span-8 flex h-[580px] flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-line bg-brand-cream-soft/70 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-panel bg-brand-purple text-brand-gold">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-ink-primary">FirstGear Copilot</p>
                <p className="text-[11px] text-ink-secondary">Read-only verified ledger & schedule access</p>
              </div>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((m) => (
              <div
                key={m.id}
                className={cn('flex flex-col', m.sender === 'user' ? 'items-end' : 'items-start')}
              >
                <div
                  className={cn(
                    'max-w-[85%] rounded-card px-4 py-3 text-sm leading-relaxed',
                    m.sender === 'user'
                      ? 'bg-brand-purple text-white'
                      : 'border border-line bg-brand-cream-soft text-ink-primary'
                  )}
                >
                  <p>{m.text}</p>

                  {m.highlights && m.highlights.length > 0 && (
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {m.highlights.map((h) => (
                        <div
                          key={h.label}
                          className="rounded-control border border-line bg-brand-surface px-3 py-2"
                        >
                          <span className="block text-[11px] text-ink-secondary">{h.label}</span>
                          <span className="block font-display text-sm font-bold text-ink-primary tabular-nums">
                            {h.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.actionLink && (
                    <div className="mt-3">
                      <Link
                        to={m.actionLink.to}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-purple hover:underline"
                      >
                        {m.actionLink.label}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  )}
                </div>
                <span className="mt-1 text-[10px] text-ink-muted">{m.timestamp}</span>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-ink-secondary" aria-live="polite">
                <span className="h-2 w-2 animate-pulse rounded-full bg-brand-purple" />
                <span>Checking verified FirstGear records...</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-control border border-status-danger/35 bg-status-danger-bg px-3 py-2 text-xs text-[#993D38]"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="flex items-center gap-2 border-t border-line bg-brand-surface p-3.5"
          >
            <label htmlFor="chatbot-input" className="visually-hidden">
              Ask FirstGear Assistant
            </label>
            <input
              id="chatbot-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  sendPrompt(input);
                }
              }}
              placeholder="Ask about monthly income, pending fees, expiring licences..."
              className="min-h-[42px] flex-1 rounded-control border border-line-strong bg-brand-cream-soft px-3.5 py-2 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-purple"
            />
            <Button type="submit" disabled={!input.trim() || loading} leftIcon={<Send className="h-4 w-4" aria-hidden="true" />}>
              Send
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
