import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  Bot,
  Info,
  Lock,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  INSTRUCTOR_SUGGESTED_QUESTIONS,
  OWNER_SUGGESTED_QUESTIONS,
  STAFF_SUGGESTED_QUESTIONS,
} from '../../services/chatbotService';
import { formatCurrency } from '../../utils/domain';
import { animateStaggerIn } from '../../utils/motion';
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  StatusLabel,
} from '../../components/common/UI';

const CHART_FALLBACK_COLORS = ['#49365F', '#3D9877', '#E8B94F', '#5D91B7', '#D66B65'];

export const OwnerChatbotPage: React.FC = () => {
  const { role, chatMessages, sendChatQuery, clearChat } = useApp();
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (hasMountedRef.current) return;
    hasMountedRef.current = true;
    const ctx = animateStaggerIn(rootRef.current, '[data-fg-reveal]', {
      y: 10,
      stagger: 0.045,
    });
    return () => {
      ctx?.revert();
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chatMessages.length, thinking]);

  // Strict RBAC: Learners must never access the owner financial chatbot
  if (role === 'learner') {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-5 w-5" />}
        title="Assistant Restricted"
        description="The DriveEaze business assistant is only available to school owners and authorized staff. Review your personal training progress in your Digital Logbook."
        action={
          <Link
            to="/logbook"
            className="inline-flex h-9 items-center rounded-xl bg-[#E8B94F] px-4 text-xs font-semibold text-[#29242F]"
          >
            Open My Logbook
          </Link>
        }
      />
    );
  }

  const suggested =
    role === 'owner'
      ? OWNER_SUGGESTED_QUESTIONS
      : role === 'instructor'
        ? INSTRUCTOR_SUGGESTED_QUESTIONS
        : STAFF_SUGGESTED_QUESTIONS;

  const submit = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || thinking) return;
    setInput('');
    setThinking(true);
    window.setTimeout(() => {
      sendChatQuery(trimmed);
      setThinking(false);
    }, 240);
  };

  return (
    <div ref={rootRef} className="flex flex-col gap-4 max-w-5xl">
      <div data-fg-reveal>
        <PageHeader
          title="DriveEaze AI Assistant"
          subtitle="Ask natural-language questions grounded strictly in live DriveEaze school records (read-only)."
          actions={
            <div className="flex items-center gap-2">
              <StatusLabel label="Read-Only" tone="purple" />
              <Button variant="secondary" size="sm" onClick={clearChat}>
                <Trash2 className="h-3.5 w-3.5" /> Clear History
              </Button>
            </div>
          }
        />
      </div>

      {/* Honest Demo Mode & Integration Notice */}
      <div
        data-fg-reveal
        className="rounded-xl border border-[#E7A943]/40 bg-[#FCECD2]/45 px-4 py-2.5 text-xs text-[#8F5B0F] flex items-start gap-2"
      >
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Demo Data-Grounded Mode:</strong> Responses are calculated locally from real app records without an external LLM or exposed API keys. Production architecture routes messages through the backend API and authorized services.
        </span>
      </div>

      {/* Role Scope Notice */}
      <div
        data-fg-reveal
        className="rounded-xl border border-[#EAE5DC] bg-white px-4 py-2 text-[11.5px] text-[#5B5560] flex items-center gap-2"
      >
        <Lock className="h-3.5 w-3.5 text-[#49365F] shrink-0" />
        <span>
          {role === 'owner'
            ? 'Owner scope: authorized to query revenue, expenses, profit & loss, learners, instructors, fleet, freezes, licences, and review alerts.'
            : role === 'instructor'
              ? 'Instructor scope: limited to your assigned lesson summary and fleet maintenance notices. Financial data is blocked.'
              : 'Staff scope: limited to operational data (learners, bookings, vehicles, licences, freezes). Owner P&L and fraud alerts are blocked.'}
        </span>
      </div>

      {/* Suggested Questions */}
      <div data-fg-reveal className="flex flex-wrap gap-1.5">
        {suggested.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => submit(q)}
            className="rounded-lg border border-[#EAE5DC] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#49365F] hover:bg-[#F8EBC7]/60 transition-colors cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Transcript */}
      <Card data-fg-reveal className="flex min-h-[440px] flex-col justify-between gap-4">
        <div className="space-y-4 overflow-y-auto max-h-[520px] pr-1">
          {chatMessages.length === 0 ? (
            <EmptyState
              icon={<Bot className="h-5 w-5" />}
              title="Start a conversation"
              description="Choose a suggested question above or ask about your school's current data."
            />
          ) : (
            chatMessages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#49365F] text-white'
                      : m.blocked
                        ? 'bg-[#FAE2E0]/55 border border-[#D66B65]/40 text-[#29242F]'
                        : 'bg-[#FAF7ED] border border-[#EAE5DC] text-[#29242F]'
                  }`}
                >
                  {m.role === 'assistant' && (
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#49365F]">
                      <span className="inline-flex items-center gap-1.5">
                        <Bot className="h-3.5 w-3.5" /> DriveEaze Assistant · {m.timestamp}
                      </span>
                      {m.sourceMode === 'demo-local' && (
                        <span className="font-normal text-[10px] text-[#77717B]">
                          Demo local data
                        </span>
                      )}
                    </div>
                  )}
                  <p>{m.content}</p>

                  {/* Summary Metrics Card */}
                  {m.card && (
                    <div className="mt-3 rounded-xl border border-[#EAE5DC] bg-white p-3 space-y-2.5">
                      <div className="font-display text-xs font-bold text-[#29242F]">
                        {m.card.title}
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {m.card.metrics.map((metric) => (
                          <div key={metric.label} className="rounded-lg bg-[#FAF7ED] p-2">
                            <div className="text-[10px] text-[#77717B]">{metric.label}</div>
                            <div
                              className={`text-sm font-bold tabular-nums ${
                                metric.tone === 'success'
                                  ? 'text-[#22664E]'
                                  : metric.tone === 'danger'
                                    ? 'text-[#9C3B36]'
                                    : metric.tone === 'warning'
                                      ? 'text-[#8F5B0F]'
                                      : 'text-[#29242F]'
                              }`}
                            >
                              {metric.value}
                            </div>
                          </div>
                        ))}
                      </div>
                      {m.card.listItems && m.card.listItems.length > 0 && (
                        <ul className="space-y-1 border-t border-[#F1ECE2] pt-2 text-[11px] text-[#5B5560]">
                          {m.card.listItems.map((line) => (
                            <li key={line}>· {line}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Inline Data Table */}
                  {m.table && (
                    <div className="mt-3 overflow-x-auto rounded-xl border border-[#EAE5DC] bg-white">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-[#FAF7ED] text-[#6E6774] border-b border-[#EAE5DC]">
                          <tr>
                            {m.table.headers.map((h) => (
                              <th key={h} className="px-3 py-2 font-semibold whitespace-nowrap">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1ECE2]">
                          {m.table.rows.map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`px-3 py-2 text-[#29242F] ${cIdx > 0 ? 'tabular-nums' : 'font-medium'}`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Mini Chart Preview */}
                  {m.chartPreview && m.chartPreview.data.length > 0 && (
                    <div className="mt-3 rounded-xl border border-[#EAE5DC] bg-white p-3">
                      <div className="text-[11px] font-bold text-[#29242F] mb-2">
                        {m.chartPreview.title}
                      </div>
                      <div className="h-[150px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          {m.chartPreview.type === 'pie' ? (
                            <PieChart>
                              <Pie
                                data={m.chartPreview.data}
                                dataKey="value"
                                nameKey="label"
                                cx="50%"
                                cy="50%"
                                innerRadius={32}
                                outerRadius={56}
                              >
                                {m.chartPreview.data.map((entry, idx) => (
                                  <Cell
                                    key={entry.label}
                                    fill={entry.color ?? CHART_FALLBACK_COLORS[idx % CHART_FALLBACK_COLORS.length]}
                                  />
                                ))}
                              </Pie>
                              <Tooltip
                                formatter={(v: unknown) =>
                                  m.chartPreview?.valueType === 'currency'
                                    ? formatCurrency(Number(v))
                                    : Number(v)
                                }
                              />
                            </PieChart>
                          ) : (
                            <BarChart data={m.chartPreview.data}>
                              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#77717B' }} />
                              <YAxis tick={{ fontSize: 10, fill: '#77717B' }} width={46} />
                              <Tooltip
                                formatter={(v: unknown) =>
                                  m.chartPreview?.valueType === 'currency'
                                    ? formatCurrency(Number(v))
                                    : Number(v)
                                }
                              />
                              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={36}>
                                {m.chartPreview.data.map((entry, idx) => (
                                  <Cell
                                    key={entry.label}
                                    fill={entry.color ?? CHART_FALLBACK_COLORS[idx % CHART_FALLBACK_COLORS.length]}
                                  />
                                ))}
                              </Bar>
                            </BarChart>
                          )}
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {/* Clickable Navigation Links */}
                  {m.links && m.links.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {m.links.map((lnk) => (
                        <Link
                          key={lnk.to + lnk.label}
                          to={lnk.to}
                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#EAE5DC] px-2.5 py-1 text-[11px] font-semibold text-[#49365F] hover:bg-[#EDE6F5]"
                        >
                          {lnk.label} <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {thinking && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-[#FAF7ED] border border-[#EAE5DC] px-4 py-2.5 text-xs text-[#77717B]">
                Querying authorized DriveEaze records...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
          className="flex gap-2 border-t border-[#F1ECE2] pt-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              role === 'owner'
                ? 'Ask about revenue, expenses, net profit, learners, or fleet...'
                : 'Ask about bookings, learners, vehicles, or licence expiry...'
            }
            aria-label="Ask DriveEaze assistant"
            className="h-11 flex-1 rounded-xl border border-[#EAE5DC] bg-[#FAF7ED] px-4 text-sm focus:border-[#49365F] focus:outline-none"
          />
          <Button type="submit" variant="primary" className="h-11 px-5" disabled={thinking}>
            <Send className="h-4 w-4" /> Send
          </Button>
        </form>
      </Card>
    </div>
  );
};
