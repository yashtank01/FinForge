import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Sparkles, User, RotateCcw, MessageCircleQuestion } from 'lucide-react';
import { apiRequest, readSessionJson } from '../lib/api';
import ErrorBanner from '../components/ErrorBanner';

const CURATED_QUESTIONS = [
  {
    label: 'Summarize my financial health',
    tag: 'Overview',
  },
  {
    label: 'Explain my Health Score breakdown',
    tag: 'Score',
  },
  {
    label: 'Where can I cut spending this month?',
    tag: 'Expenses',
  },
  {
    label: 'Analyze my top spending category',
    tag: 'Categories',
  },
  {
    label: 'Build me a 50/30/20 budget plan',
    tag: 'Budgets',
  },
  {
    label: 'How fast can I reach my savings goals?',
    tag: 'Goals',
  },
  {
    label: 'How much should I keep in an emergency fund?',
    tag: 'Safety Net',
  },
  {
    label: 'Review my investments and cash surplus',
    tag: 'Wealth',
  },
];

const INITIAL_MESSAGE = {
  role: 'assistant',
  content:
    'Hi! I am **FinForge AI Coach**. Select any financial question below to get an instant analysis grounded in your live transactions, budgets, habits, and savings goals.',
};

function renderFormattedText(text) {
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
    return (
      <p key={lineIdx} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
        {parts.map((part, idx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={idx} className="font-semibold text-slate-900">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('*') && part.endsWith('*')) {
            return (
              <em key={idx} className="italic">
                {part.slice(1, -1)}
              </em>
            );
          }
          if (part.startsWith('`') && part.endsWith('`')) {
            return (
              <code
                key={idx}
                className="bg-slate-200/70 text-slate-800 px-1 py-0.5 rounded text-xs font-mono"
              >
                {part.slice(1, -1)}
              </code>
            );
          }
          return <span key={idx}>{part}</span>;
        })}
      </p>
    );
  });
}

export default function AICoach() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState(() => {
    const cached = readSessionJson('cached_coach_chat', []);
    return cached.length > 0 ? [INITIAL_MESSAGE, ...cached] : [INITIAL_MESSAGE];
  });
  const [isLoading, setIsLoading] = useState(false);
  const [provider, setProvider] = useState('');
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState('');
  const chatContainerRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    apiRequest('/api/ai/history')
      .then((data) => {
        if (!isMounted) return;
        const saved = Array.isArray(data.messages) ? data.messages : [];
        sessionStorage.setItem('cached_coach_chat', JSON.stringify(saved));
        setMessages(saved.length > 0 ? [INITIAL_MESSAGE, ...saved] : [INITIAL_MESSAGE]);
        setError('');
      })
      .catch((err) => {
        if (!isMounted) return;
        if (err.status === 401) {
          navigate('/auth', { replace: true });
          return;
        }
        // Gracefully keep local sessionStorage history if remote history route is unavailable
        if (err.status === 404) return;
        setError(err.message);
      });

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const askQuestion = async (questionText) => {
    if (isLoading) return;

    setError('');
    const nextMessages = [...messages, { role: 'user', content: questionText }];
    setMessages(nextMessages);
    setIsLoading(true);

    try {
      const historyPayload = nextMessages.slice(1, -1).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const data = await apiRequest('/api/ai/coach', {
        method: 'POST',
        body: { message: questionText, history: historyPayload },
      });

      setProvider(data.provider || 'finforge-engine');
      if (data.contextUsed) setSnapshot(data.contextUsed);
      const updated = [...nextMessages, { role: 'assistant', content: data.reply }];
      setMessages(updated);
      sessionStorage.setItem('cached_coach_chat', JSON.stringify(updated.slice(1)));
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

  const handleReset = async () => {
    setError('');
    try {
      await apiRequest('/api/ai/history', { method: 'DELETE' });
    } catch (err) {
      if (err.status !== 404) {
        setError(err.message);
        return;
      }
    }
    sessionStorage.removeItem('cached_coach_chat');
    setMessages([INITIAL_MESSAGE]);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 flex items-center gap-2">
            <Sparkles className="text-emerald-500 shrink-0" size={26} /> AI Financial Coach
          </h1>
          <p className="text-slate-500 mt-1 text-sm sm:text-base">
            Click any guided financial question below for insights grounded in your live FinForge data.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {snapshot && (
            <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-full">
              Health Score: {snapshot.score}/100 ({snapshot.grade})
            </span>
          )}
          {provider && (
            <span
              className={`text-xs font-semibold px-3 py-1.5 rounded-full uppercase tracking-wider ${
                provider === 'finforge-engine'
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : 'bg-slate-900 text-white'
              }`}
            >
              {provider === 'finforge-engine' ? 'FinForge AI Engine' : `${provider} LLM`}
            </span>
          )}
          {messages.length > 1 && (
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-semibold bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 px-3 py-1.5 rounded-full flex items-center gap-1 transition-colors"
            >
              <RotateCcw size={13} /> Clear
            </button>
          )}
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col">
        <div
          ref={chatContainerRef}
          className="h-[46vh] min-h-[280px] max-h-[420px] overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5"
        >
          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={idx}
                className={`animate-banner-in flex gap-2.5 sm:gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <Bot size={18} />
                  </div>
                )}
                <div
                  className={`max-w-[88%] sm:max-w-[82%] rounded-2xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-sm space-y-1.5 ${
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
        </div>

        <div className="p-4 sm:p-5 border-t border-slate-100 bg-slate-50/70 rounded-b-2xl space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <MessageCircleQuestion size={15} className="text-emerald-600" />
            Choose a Financial Question
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {CURATED_QUESTIONS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={isLoading}
                onClick={() => askQuestion(item.label)}
                className="text-left bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-xl px-3.5 sm:px-4 py-3 transition-all shadow-xs flex items-center justify-between gap-2.5 disabled:opacity-50 group"
              >
                <span className="text-xs sm:text-sm font-medium text-slate-700 group-hover:text-emerald-800">
                  {item.label}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 group-hover:bg-emerald-100 text-slate-500 group-hover:text-emerald-700 shrink-0">
                  {item.tag}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
