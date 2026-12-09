import React, { useMemo, useState } from 'react';
import { Bot, Send, ShieldCheck } from 'lucide-react';
import { useAcademy } from '../context/AcademyContext';
import { buildAuthorizedAIContext } from '../utils/finance';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

const SAMPLE_QUESTIONS = [
  'How much fee did we collect this month?',
  'Which class has the highest outstanding fees?',
  'Show students who have not paid for three months.',
  "Compare this month's collection with last month's.",
];

export function AIAssistantView() {
  const { staffProfile, students, classes, vouchers, payments, getAuthHeaders } = useAcademy();

  const role = staffProfile?.role ?? 'Teacher';
  const todayDate = new Date().toISOString().slice(0, 10);
  const currentMonth = todayDate.slice(0, 7);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const authorizedContext = useMemo(
    () =>
      buildAuthorizedAIContext({
        role,
        assignedClasses: staffProfile?.assignedClasses ?? [],
        students,
        classes,
        vouchers,
        payments,
        currentMonth,
        todayDate,
      }),
    [classes, currentMonth, payments, role, staffProfile?.assignedClasses, students, todayDate, vouchers]
  );

  const askQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setError(null);
    const nextHistory = [...messages, { role: 'user' as const, text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          question: trimmed,
          history: messages.slice(-6),
          financialContext: authorizedContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to get AI analysis.');
      }
      setMessages([...nextHistory, { role: 'model', text: data.answer }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void askQuestion(input);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#6D0F24]">
          Monarch Academy Financial AI Assistant
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Ask natural-language questions about collections, defaulters, class trends, and balances
        </p>
      </div>

      <div className="p-4 rounded-lg bg-white border border-rose-100 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#6D0F24] shrink-0 mt-0.5" />
        <div className="text-xs text-slate-600">
          <strong className="text-[#6D0F24]">Authorized Read-Only Analysis ({role} Scope):</strong>{' '}
          This assistant analyzes only your authorized database records and never invents figures or
          modifies payment records.
        </div>
      </div>

      {role !== 'Teacher' && 'summaryMetricsPKR' in authorizedContext && authorizedContext.summaryMetricsPKR && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" data-testid="ai-live-summary-cards">
          <div className="p-3.5 rounded-lg bg-white border border-rose-100">
            <p className="text-[11px] text-slate-500">Total Collected</p>
            <p className="font-display text-sm font-bold text-emerald-700 tabular-nums mt-0.5">
              PKR {authorizedContext.summaryMetricsPKR.totalFeesCollected.toLocaleString()}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-white border border-rose-100">
            <p className="text-[11px] text-slate-500">Current Month</p>
            <p className="font-display text-sm font-bold text-[#6D0F24] tabular-nums mt-0.5">
              PKR {authorizedContext.summaryMetricsPKR.currentMonthCollection.toLocaleString()}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-white border border-rose-100">
            <p className="text-[11px] text-slate-500">Outstanding Balance</p>
            <p className="font-display text-sm font-bold text-[#9E1B32] tabular-nums mt-0.5">
              PKR {authorizedContext.summaryMetricsPKR.totalOutstandingFees.toLocaleString()}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-white border border-rose-100">
            <p className="text-[11px] text-slate-500">Active Defaulters</p>
            <p className="font-display text-sm font-bold text-slate-900 tabular-nums mt-0.5">
              {authorizedContext.summaryMetricsPKR.defaulterStudentsCount} student(s)
            </p>
          </div>
        </div>
      )}

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {SAMPLE_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => void askQuestion(q)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-rose-200 text-[#6D0F24] rounded-md hover:bg-[#FDF4F6] cursor-pointer disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation Box */}
      <div className="bg-white border border-rose-100 rounded-lg flex flex-col min-h-[420px]">
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[520px]">
          {messages.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center px-4">
              <Bot className="w-10 h-10 text-[#6D0F24] mb-3" />
              <p className="text-sm font-semibold text-[#6D0F24]">
                Ready to analyze Pattoki Campus records
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md">
                Select a prompt above or type your own question about monthly revenue, defaulters,
                or class-wise recovery.
              </p>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#6D0F24] text-white'
                      : 'bg-[#FDF4F6] border border-rose-100 text-slate-800'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-[#FDF4F6] border border-rose-100 rounded-lg px-4 py-3 text-xs text-slate-600">
                Analyzing authorized database records...
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-[#991B1B]">
              {error}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-4 border-t border-rose-100 flex gap-2.5">
          <label htmlFor="ai-prompt-input" className="sr-only">
            Ask a financial question
          </label>
          <input
            id="ai-prompt-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about monthly fee collection, overdue classes, or defaulters..."
            className="flex-1 px-3.5 py-2 text-sm border border-rose-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#6D0F24]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#9E1B32] text-white text-sm font-semibold rounded-md hover:bg-[#7F1327] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Ask AI</span>
          </button>
        </form>
      </div>
    </div>
  );
}
