import { useState } from 'react';
import {
  ShieldCheck,
  Receipt,
  PiggyBank,
  PieChart,
  Target,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  X,
  CheckCircle2,
} from 'lucide-react';

const TUTORIAL_STEPS = [
  {
    id: 'welcome',
    badge: 'Welcome',
    title: 'Welcome to FinForge',
    subtitle: 'Your personal finance command center & AI habit builder.',
    icon: ShieldCheck,
    accent: 'bg-emerald-500/15 text-emerald-400 border-emerald-400/30',
    highlights: [
      'Real-time Net Worth = Liquid Cash Balance + Total Investments.',
      'Earn a live 0–100 Financial Health Score across 5 pillars.',
      'Built to work fast on both desktop and mobile browsers.',
    ],
    tip: 'Takes 30 seconds to learn. Follow these 5 quick steps to get started!',
  },
  {
    id: 'transactions',
    badge: 'Step 1 • Ledger',
    title: 'Log Income, Expenses & Investments',
    subtitle: 'Everything in FinForge starts from your Transactions ledger.',
    icon: Receipt,
    accent: 'bg-blue-500/15 text-blue-400 border-blue-400/30',
    route: '/transactions',
    actionLabel: 'Go to Ledger',
    highlights: [
      'Add Income, Expenses, or SIPs/Investments by title—FinForge auto-categorizes them.',
      'Filter history by search term, type, or month and export CSV anytime.',
      'Edit or delete entries anytime with instant Dashboard recalculation.',
    ],
    tip: 'Start by logging your monthly salary and a couple of daily expenses.',
  },
  {
    id: 'budgets',
    badge: 'Step 2 • Budgets',
    title: 'Set a Smart Monthly Spending Cap',
    subtitle: 'Stay ahead of overspending with automatic alerts.',
    icon: PiggyBank,
    accent: 'bg-amber-500/15 text-amber-400 border-amber-400/30',
    route: '/budgets',
    actionLabel: 'Go to Budgets',
    highlights: [
      'Set one overall monthly cap—no cluttered category setup needed.',
      'Click "AI Budget Suggestion" to calculate a recommended cap from your history.',
      'Automatic alerts appear on Dashboard at 80% warning and 100% exceeded.',
    ],
    tip: 'Keeping expenses under your monthly cap boosts Budget Discipline (20 pts).',
  },
  {
    id: 'habits-analytics',
    badge: 'Step 3 • Habits & Stats',
    title: 'Build Streaks & Track Net Worth',
    subtitle: 'Combine visual analytics with daily financial discipline.',
    icon: PieChart,
    accent: 'bg-purple-500/15 text-purple-400 border-purple-400/30',
    route: '/habits',
    actionLabel: 'Go to Habits',
    highlights: [
      'Create Daily, Weekly, or Monthly money habits and grow your Best Streak.',
      'Inspect your Net Worth Trajectory, Category Pie, and Cash Flow in Analytics.',
      'Active habit streaks directly reward up to 15 points on your Health Score.',
    ],
    tip: 'Even 1–2 consistent daily habits quickly raise your Financial Health Score.',
  },
  {
    id: 'goals-ai',
    badge: 'Step 4 • Goals & AI Coach',
    title: 'Hit Savings Goals & Ask AI Coach',
    subtitle: 'Turn surplus cash into real milestones with guided insights.',
    icon: Sparkles,
    accent: 'bg-emerald-500/15 text-emerald-400 border-emerald-400/30',
    route: '/ai-coach',
    actionLabel: 'Try AI Coach',
    highlights: [
      'Create savings targets with live deadline countdowns, daily pace, add & withdraw controls.',
      'Open AI Coach and click any guided financial question for instant live-data advice.',
      'Answers stream word-by-word and save to your chat history automatically.',
    ],
    tip: 'Ready to begin? Log your first transaction or explore the Dashboard!',
  },
];

export default function OnboardingTutorial({
  userName,
  onClose,
  onNavigateTarget,
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const currentStep = TUTORIAL_STEPS[stepIndex];
  const StepIcon = currentStep.icon;
  const progressPercent = ((stepIndex + 1) / TUTORIAL_STEPS.length) * 100;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;
  const firstName = userName ? userName.trim().split(' ')[0] : 'there';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/65 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="animate-card-enter w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Progress bar */}
        <div className="h-1.5 w-full bg-slate-100">
          <div
            className="h-full bg-emerald-500 transition-all duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Hero Dark Header */}
        <div className="bg-[#0f172a] text-white p-5 sm:p-6 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Skip tutorial"
            className="pressable absolute top-4 right-4 p-2 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white"
          >
            <X size={16} />
          </button>

          <div key={currentStep.id} className="animate-banner-in flex items-start gap-3.5 pr-8">
            <div className={`p-3 rounded-2xl border shrink-0 ${currentStep.accent}`}>
              <StepIcon size={26} />
            </div>
            <div>
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                {currentStep.badge} • {stepIndex + 1}/{TUTORIAL_STEPS.length}
              </span>
              <h2 id="onboarding-title" className="text-xl sm:text-2xl font-bold mt-0.5 leading-tight">
                {isFirst ? `Welcome, ${firstName}!` : currentStep.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">{currentStep.subtitle}</p>
            </div>
          </div>

          {/* Step dots */}
          <div className="flex items-center gap-1.5 mt-4">
            {TUTORIAL_STEPS.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                aria-label={`Go to step ${idx + 1}: ${step.title}`}
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === stepIndex
                    ? 'w-7 bg-emerald-400'
                    : idx < stepIndex
                      ? 'w-3 bg-emerald-500/60 hover:bg-emerald-400'
                      : 'w-2.5 bg-slate-700 hover:bg-slate-600'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step Content */}
        <div key={`body-${currentStep.id}`} className="animate-banner-in p-5 sm:p-6 space-y-4">
          <ul className="space-y-3">
            {currentStep.highlights.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed">
                <CheckCircle2 size={18} className="text-emerald-500 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="bg-emerald-50/80 border border-emerald-200/80 rounded-2xl px-4 py-3 text-xs sm:text-sm text-emerald-900 font-medium flex items-center gap-2">
            <Target size={16} className="text-emerald-600 shrink-0" />
            <span>{currentStep.tip}</span>
          </div>

          {/* Footer Navigation */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100">
            <div className="flex items-center gap-2">
              {!isFirst ? (
                <button
                  type="button"
                  onClick={() => setStepIndex((prev) => prev - 1)}
                  className="pressable inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  <ArrowLeft size={16} /> Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="pressable px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:text-slate-800"
                >
                  Skip for now
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {isLast ? (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigateTarget('/transactions')}
                    className="pressable px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200"
                  >
                    + First Transaction
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="pressable inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-500 hover:bg-emerald-600 shadow-sm"
                  >
                    Get Started <ArrowRight size={16} />
                  </button>
                </>
              ) : (
                <>
                  {currentStep.route && (
                    <button
                      type="button"
                      onClick={() => onNavigateTarget(currentStep.route)}
                      className="pressable hidden sm:inline-flex items-center px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-emerald-700 hover:bg-emerald-50"
                    >
                      {currentStep.actionLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setStepIndex((prev) => prev + 1)}
                    className="pressable inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-500 hover:bg-emerald-600 shadow-sm"
                  >
                    Next <ArrowRight size={16} />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
