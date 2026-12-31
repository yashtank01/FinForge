import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Send, Sparkles, User, AlertCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';

const QUICK_PROMPTS = [
  'Where can I cut spending this month?',
  'How fast can I reach my savings goals?',
  'Build me a 50/30/20 budget plan',
  'Summarize my financial health',
];

function renderFormattedText(text) {
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={lineIdx} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
        {parts.map((part, idx) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={idx} className="font-semibold text-slate-900">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <span key={idx}>{part}</span>
          )
        )}
      </p>
    );
  });
}

export default function AICoach() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hi! I am **FinForge AI Coach**. I analyze your real income, expenses, budgets, habits, and savings goals to give personalized financial guidance. Pick a prompt below or ask me anything.',
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [provider, setProvider] = useState('');
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const sendMessage = async (promptText) => {
    const trimmed = promptText.trim();
    if (!trimmed || isLoading) return;

    setError('');
    const nextMessages = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);

    try {
      const historyPayload = nextMessages.slice(1, -1).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const data = await apiRequest('/api/ai/coach', {
        method: 'POST',
        body: { message: trimmed, history: historyPayload },
      });

      setProvider(data.provider || 'finforge-engine');
      if (data.contextUsed) setSnapshot(data.contextUsed);
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (err) {
      if (err.status === 401) {
        navigate('/auth', { replace: true });
        return;
      }
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-2">
            <Sparkles className="text-emerald-500" size={28} /> AI Financial Coach
          </h1>
          <p className="text-slate-500 mt-1">
            Personalized advice grounded in your live FinForge financial data.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {snapshot && (
            <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-full">
              Health Score: {snapshot.score}/100 ({snapshot.grade})
            </span>
          )}
          {provider && (
            <span className="text-xs font-semibold bg-slate-900 text-white px-3 py-1.5 rounded-full uppercase tracking-wider">
              {provider === 'finforge-engine' ? 'FinForge AI Engine' : `${provider} LLM`}
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-xl text-sm">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isLoading}
            onClick={() => sendMessage(prompt)}
            className="text-xs font-semibold bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 hover:border-emerald-200 px-3.5 py-2 rounded-full transition-colors shadow-sm disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[540px]">
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            return (
              <div key={idx} className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                {!isUser && (
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <Bot size={20} />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm space-y-1.5 ${
                    isUser
                      ? 'bg-slate-900 text-white rounded-br-sm'
                      : 'bg-slate-50 text-slate-700 border border-slate-100 rounded-bl-sm'
                  }`}
                >
                  {isUser ? <p>{msg.content}</p> : renderFormattedText(msg.content)}
                </div>
                {isUser && (
                  <div className="w-9 h-9 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                    <User size={18} />
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div className="flex gap-3 justify-start">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                <Bot size={20} />
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-sm text-slate-500">
                Analyzing your financial data...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-100 flex gap-3 items-center bg-slate-50/60 rounded-b-2xl"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about spending cuts, savings rate, budgets, or goal timelines..."
            className="flex-1 bg-white border border-slate-200 rounded-xl py-3 px-4 text-sm outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold py-3 px-5 rounded-xl flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <Send size={18} /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
