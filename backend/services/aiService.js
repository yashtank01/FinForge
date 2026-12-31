const { ALLOWED_CATEGORIES, CATEGORY_KEYWORDS } = require('../utils/categorize');

const ALLOWED_TYPES = new Set(['income', 'expense', 'investment']);

function formatIsoDate(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(
    date.getUTCDate()
  ).padStart(2, '0')}`;
}

/**
 * Calls configured LLM provider (Gemini or OpenAI) with a timeout. Returns null if unconfigured or failed.
 */
async function callConfiguredLlm({ systemPrompt, messages, jsonMode = false }) {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (!geminiKey && !openAiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    if (geminiKey) {
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const contents = messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              temperature: jsonMode ? 0.1 : 0.5,
              ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
            },
          }),
        }
      );

      if (!res.ok) {
        console.warn(`Gemini API returned status ${res.status}; falling back to finforge-engine.`);
        return null;
      }
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts;
      const text = Array.isArray(parts)
        ? parts.map((p) => p?.text || '').join('').trim()
        : '';
      if (text) return { text, provider: 'gemini' };
      return null;
    }

    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openAiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: jsonMode ? 0.1 : 0.5,
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (text) return { text, provider: 'openai' };
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function deterministicParseTransaction(text) {
  const lower = text.toLowerCase();

  // Extract first positive numeric value (supports commas like 12,500 or 450.50)
  const amountMatch = text.match(/(?:₹|rs\.?|inr|\$)?\s*(\d[\d,]*(?:\.\d{1,2})?)/i);
  const amount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : '';

  let type = 'expense';
  if (/\b(invest|invested|investing|sip|mutual fund|etf|stock|stocks|fd|ppf|nps)\b/i.test(lower)) {
    type = 'investment';
  } else if (
    /\b(salary|received|earned|credited|income|bonus|freelance|refund|dividend|stipend|got paid)\b/i.test(
      lower
    )
  ) {
    type = 'income';
  }

  let category = type === 'investment' ? 'Investment' : type === 'income' ? 'Salary' : 'General';
  for (const [cat, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      category = cat;
      break;
    }
  }

  const dateObj = new Date();
  if (/\byesterday\b/i.test(lower)) {
    dateObj.setUTCDate(dateObj.getUTCDate() - 1);
  }

  // Build concise clean title by stripping filler words and currency numbers
  let cleanedTitle = text
    .replace(/(?:₹|rs\.?|inr|\$)\s*\d[\d,]*(?:\.\d{1,2})?/gi, '')
    .replace(/\b\d[\d,]*(?:\.\d{1,2})?\b/g, '')
    .replace(/\b(spent|paid|bought|received|earned|invested|on|for|at|in|to|from|today|yesterday|rupees|rs)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanedTitle) {
    cleanedTitle = category === 'General' ? 'Transaction' : category;
  } else {
    cleanedTitle = cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1);
  }

  return {
    title: cleanedTitle.slice(0, 80),
    amount: Number.isFinite(amount) && amount > 0 ? amount : '',
    category,
    type,
    date: formatIsoDate(dateObj),
  };
}

/**
 * Parses natural-language transaction text into structured transaction fields.
 */
async function parseNaturalTransaction(text) {
  const today = formatIsoDate(new Date());
  const llm = await callConfiguredLlm({
    systemPrompt: `You extract personal finance transactions into strict JSON.
Today's date is ${today}.
Return ONLY a JSON object with keys: title (string), amount (positive number), type ("income" | "expense" | "investment"), category (one of: ${ALLOWED_CATEGORIES.join(', ')}), date ("YYYY-MM-DD").`,
    messages: [{ role: 'user', content: text }],
    jsonMode: true,
  });

  if (llm?.text) {
    try {
      const parsedJson = JSON.parse(llm.text);
      const amount = Number(parsedJson.amount);
      const type = ALLOWED_TYPES.has(parsedJson.type) ? parsedJson.type : 'expense';
      const category = ALLOWED_CATEGORIES.includes(parsedJson.category)
        ? parsedJson.category
        : 'General';
      const title =
        typeof parsedJson.title === 'string' && parsedJson.title.trim()
          ? parsedJson.title.trim().slice(0, 80)
          : deterministicParseTransaction(text).title;
      const date =
        typeof parsedJson.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsedJson.date)
          ? parsedJson.date
          : today;

      if (Number.isFinite(amount) && amount > 0) {
        return {
          parsed: { title, amount, type, category, date },
          provider: llm.provider,
        };
      }
    } catch {
      // Fall back to deterministic parser below
    }
  }

  return {
    parsed: deterministicParseTransaction(text),
    provider: 'finforge-engine',
  };
}

function deterministicBudgetPlan({ monthlyIncome, categoryTotals }) {
  const totalSpend = Object.values(categoryTotals).reduce((sum, val) => sum + Number(val || 0), 0);
  const baseIncome = monthlyIncome > 0 ? monthlyIncome : 40000;
  const suggestedLimit =
    totalSpend > 0
      ? Math.max(1000, Math.round((totalSpend * 0.92) / 500) * 500)
      : Math.max(1000, Math.round((baseIncome * 0.8) / 500) * 500);

  return {
    suggestedLimit,
    currentSpend: totalSpend,
    summary:
      totalSpend > 0
        ? `Recommended monthly cap of ₹${suggestedLimit.toLocaleString()} (8% savings trim from your ₹${totalSpend.toLocaleString()} spend).`
        : `Recommended monthly cap of ₹${suggestedLimit.toLocaleString()} (80% of your ₹${baseIncome.toLocaleString()} baseline, reserving 20% for savings).`,
  };
}

/**
 * Generates a recommended overall monthly spending limit from transaction history.
 */
async function generateBudgetPlan({ monthlyIncome, categoryTotals }) {
  const fallback = deterministicBudgetPlan({ monthlyIncome, categoryTotals });

  const llm = await callConfiguredLlm({
    systemPrompt: `You are FinForge AI Budget Planner. Return ONLY JSON with:
{
  "suggestedLimit": <positive integer in INR>,
  "summary": "<1 concise sentence explaining the monthly spending cap>"
}`,
    messages: [
      {
        role: 'user',
        content: `Monthly income: ₹${monthlyIncome}. Total logged expenses: ₹${fallback.currentSpend}. Suggest one practical overall monthly spending cap in INR.`,
      },
    ],
    jsonMode: true,
  });

  if (llm?.text) {
    try {
      const data = JSON.parse(llm.text);
      const suggestedLimit = Math.round(Number(data.suggestedLimit));
      if (Number.isFinite(suggestedLimit) && suggestedLimit > 0) {
        return {
          suggestedLimit,
          currentSpend: fallback.currentSpend,
          summary: typeof data.summary === 'string' ? data.summary : fallback.summary,
          provider: llm.provider,
        };
      }
    } catch {
      // Fallback below
    }
  }

  return { ...fallback, provider: 'finforge-engine' };
}

function deterministicCoachReply({ message, financialContext }) {
  const lower = message.trim().toLowerCase();
  const { metrics, score, grade, breakdown = {}, topCategories = [], budgets = [], goals = [] } =
    financialContext;

  const hasTransactions =
    metrics.income > 0 || metrics.expenses > 0 || metrics.investments > 0;

  // 1. Greeting intent
  if (/^(hi|hello|hey|hii|yo|namaste|good (morning|afternoon|evening))\b[!.]*$/i.test(lower)) {
    if (!hasTransactions) {
      return `Hello! Your FinForge ledger is currently empty (Health Score: **0/100**).\n\n- Start by logging your monthly income and a few expenses in **Transactions** (or try **AI Quick-Fill**).\n- Once you add data, ask me where to cut spending, how to allocate a 50/30/20 budget, or how to plan your savings goals.`;
    }
    return `Hello! Right now your **Net Worth** is **₹${metrics.netWorth.toLocaleString()}** with a **${metrics.savingsRate}%** savings rate (Health Score: **${score}/100 — ${grade}**).\n\nWhat would you like to focus on today—cutting expenses, optimizing budgets, planning investments, or hitting a savings goal faster?`;
  }

  // 1b. Polite decline / closing
  if (/^(no|nope|nah|nothing|none|all good|done|thanks|thank you)\b[!.]*$/i.test(lower)) {
    return `Got it! Whenever you'd like to review your **Net Worth**, check a budget category, or plan a savings target, just pick one of the questions below.`;
  }

  // 1c. Executive financial summary
  if (/\bsummarize\b|\bsummary\b|\boverview\b/i.test(lower)) {
    const topCat = topCategories[0]
      ? `${topCategories[0].category} (₹${topCategories[0].amount.toLocaleString()})`
      : 'None logged yet';
    return `Here is your executive **FinForge Financial Summary**:\n\n- **Net Worth:** ₹${metrics.netWorth.toLocaleString()} | **Savings Rate:** ${metrics.savingsRate}%\n- **Income:** ₹${metrics.income.toLocaleString()} | **Expenses:** ₹${metrics.expenses.toLocaleString()} | **Investments:** ₹${metrics.investments.toLocaleString()}\n- **Health Score:** **${score}/100 (${grade})**\n- **Top Expense Category:** ${topCat}\n- **Active Budgets:** ${budgets.length} | **Active Goals:** ${goals.length}`;
  }

  // 1d. Top spending category deep-dive
  if (/\btop spending category\b|\bbiggest expense\b/i.test(lower)) {
    const top = topCategories[0];
    if (!top) {
      return `You haven't logged any expenses yet, so there is no top spending category to analyze. Add a few expenses in **Transactions** first.`;
    }
    const sharePct =
      metrics.expenses > 0 ? ((top.amount / metrics.expenses) * 100).toFixed(1) : '0.0';
    const budgetItem = budgets.find(
      (b) => b.category.toLowerCase() === top.category.toLowerCase()
    );
    return `Your #1 expense category is **${top.category}** at **₹${top.amount.toLocaleString()}** (**${sharePct}%** of your total expenses).\n\n- **Monthly Budget:** ${
      budgetItem
        ? `₹${budgetItem.spent.toLocaleString()} / ₹${budgetItem.limit.toLocaleString()} (${(
            (budgetItem.spent / budgetItem.limit) *
            100
          ).toFixed(1)}% used)`
        : `No monthly cap set yet for ${top.category}`
    }\n- **Optimization Tip:** Trimming ${top.category} by 10% saves **₹${Math.round(
      top.amount * 0.1
    ).toLocaleString()}** per cycle.`;
  }

  // 2. Category-specific lookup (if user mentions a spending category)
  const mentionedCategory = ALLOWED_CATEGORIES.find(
    (cat) => cat !== 'General' && lower.includes(cat.toLowerCase())
  );
  if (mentionedCategory) {
    const spentItem = topCategories.find(
      (c) => c.category.toLowerCase() === mentionedCategory.toLowerCase()
    );
    const budgetItem = budgets.find(
      (b) => b.category.toLowerCase() === mentionedCategory.toLowerCase()
    );
    const spentVal = spentItem ? spentItem.amount : 0;

    if (budgetItem) {
      const pct = budgetItem.limit > 0 ? ((budgetItem.spent / budgetItem.limit) * 100).toFixed(1) : 0;
      return `Here is your **${mentionedCategory}** breakdown:\n\n- **Total logged:** ₹${spentVal.toLocaleString()}\n- **This month's budget:** ₹${budgetItem.spent.toLocaleString()} / ₹${budgetItem.limit.toLocaleString()} (**${pct}% used**)\n- **Tip:** ${
        budgetItem.spent > budgetItem.limit
          ? `You are over by ₹${(budgetItem.spent - budgetItem.limit).toLocaleString()}. Pause non-essential ${mentionedCategory.toLowerCase()} purchases for the rest of the month.`
          : `You still have ₹${(budgetItem.limit - budgetItem.spent).toLocaleString()} left within your cap.`
      }`;
    }

    return `You have logged **₹${spentVal.toLocaleString()}** in **${mentionedCategory}** so far, and you don't have a monthly budget cap set for it yet.\n\nSetting a limit in **Budgets** will track ${mentionedCategory} automatically and alert you at 80% usage.`;
  }

  // 3. Score / rating explanation
  if (/\b(score|health|rating|points|grade|improve)\b/i.test(lower)) {
    const gaps = [];
    if ((breakdown.savingsScore || 0) < 20) gaps.push('Boost your savings rate toward 20–30% (+up to 30 pts)');
    if ((breakdown.investmentScore || 0) < 15) gaps.push('Allocate 15–20% of income to investments (+up to 20 pts)');
    if ((breakdown.budgetScore || 0) < 15) gaps.push('Set & stay within your monthly budget (+up to 20 pts)');
    if ((breakdown.goalScore || 0) < 10) gaps.push('Create and fund a savings goal (+up to 15 pts)');
    if ((breakdown.habitScore || 0) < 10) gaps.push('Build daily financial habit streaks (+up to 15 pts)');

    return `Your **Financial Health Score** is **${score}/100 (${grade})**:\n\n- **Savings Rate:** ${breakdown.savingsScore || 0}/30\n- **Investment Ratio:** ${breakdown.investmentScore || 0}/20\n- **Budget Discipline:** ${breakdown.budgetScore || 0}/20\n- **Goal Progress:** ${breakdown.goalScore || 0}/15\n- **Habit Consistency:** ${breakdown.habitScore || 0}/15\n\n**Fastest way to level up:** ${gaps[0] || 'Keep maintaining your strong financial balance across all 5 pillars!'}`;
  }

  // 4. Investments & wealth growth
  if (
    /\b(invest(?:ing|ment|ments|ed)?|sip|mutual|stocks?|etf|wealth|portfolio|return|grow|surplus)\b/i.test(
      lower
    )
  ) {
    const investRate =
      metrics.income > 0 ? ((metrics.investments / metrics.income) * 100).toFixed(1) : '0.0';
    const monthlySurplus = Math.max(0, metrics.income - metrics.expenses - metrics.investments);
    return `You have invested **₹${metrics.investments.toLocaleString()}** so far (**${investRate}%** of income), with **₹${monthlySurplus.toLocaleString()}** liquid cash surplus.\n\n- **Benchmark:** Aim to channel 15–20% of monthly income into diversified index funds / SIPs after securing a 3–6 month emergency buffer.\n- **Next step:** Log recurring SIPs under **Investment** in **Transactions** so FinForge counts them toward your Investment Ratio (up to 20 Health Score points).`;
  }

  // 5. Emergency fund
  if (/\b(emergency|buffer|safety|rainy|reserve)\b/i.test(lower)) {
    const baselineMonthly = metrics.expenses > 0 ? metrics.expenses : 20000;
    const minFund = baselineMonthly * 3;
    const idealFund = baselineMonthly * 6;
    return `Based on your logged expenses (**₹${metrics.expenses.toLocaleString()}**), a strong emergency reserve is **3–6 months** of core costs:\n\n- **Starter target (3 months):** ₹${minFund.toLocaleString()}\n- **Full safety net (6 months):** ₹${idealFund.toLocaleString()}\n\nCreate an **Emergency Fund** target in **Goals** to track your progress toward ₹${minFund.toLocaleString()}.`;
  }

  // 6. Cut spending / expenses
  if (
    /\b(cut|spend(?:ing)?|overspend(?:ing)?|reduce|expenses?|save more|burn|waste)\b/i.test(lower)
  ) {
    const topList =
      topCategories.length > 0
        ? topCategories
            .slice(0, 3)
            .map((c) => `${c.category} (₹${c.amount.toLocaleString()})`)
            .join(', ')
        : 'no expense categories logged yet';
    const overBudgets = budgets.filter((b) => b.spent > b.limit);
    const overText =
      overBudgets.length > 0
        ? `Over budget in ${overBudgets
            .map((b) => `${b.category} (₹${b.spent.toLocaleString()} / ₹${b.limit.toLocaleString()})`)
            .join(', ')}.`
        : 'Within your monthly budget limits.';

    const topCat = topCategories[0];
    const potentialSave = topCat ? Math.round(topCat.amount * 0.15) : 0;
    return `Your total expenses are **₹${metrics.expenses.toLocaleString()}** against **₹${metrics.income.toLocaleString()}** income (Savings Rate: **${metrics.savingsRate}%**).\n\n- **Top spending areas:** ${topList}\n- **Budget status:** ${overText}\n- **Action step:** ${
      topCat
        ? `Cutting **${topCat.category}** by 15% frees up **₹${potentialSave.toLocaleString()}** immediately.`
        : 'Log your expenses for a week so I can pinpoint your highest-impact savings opportunities.'
    }`;
  }

  // 7. Goals & timelines
  if (/\b(goals?|savings?|targets?|save|timeline|deadline|funds?)\b/i.test(lower)) {
    if (goals.length === 0) {
      return `You don't have any active savings goals yet. With a current Net Worth of **₹${metrics.netWorth.toLocaleString()}**, create a target in **Goals** and automate deposits toward it.`;
    }
    const monthlySurplus = Math.max(0, metrics.income - metrics.expenses);
    const lines = goals.slice(0, 3).map((g) => {
      const remaining = Math.max(0, g.targetAmount - g.currentAmount);
      const estMonths = monthlySurplus > 0 ? Math.ceil(remaining / monthlySurplus) : null;
      return `- **${g.title}**: ₹${g.currentAmount.toLocaleString()} / ₹${g.targetAmount.toLocaleString()} (₹${remaining.toLocaleString()} remaining${
        estMonths ? `, ~${estMonths} mo at current surplus` : ''
      })`;
    });
    return `Here is your savings goal timeline:\n\n${lines.join('\n')}\n\nMoving goal deposits right after income arrives prevents discretionary overspending.`;
  }

  // 8. Budgets / 50-30-20 plan
  if (/\b(budgets?|50\/30\/20|plan|allocate|caps?|limits?)\b/i.test(lower)) {
    const base = metrics.income > 0 ? metrics.income : 50000;
    return `Based on a monthly income baseline of **₹${base.toLocaleString()}**, here is a **50/30/20** budget split:\n\n- **50% Needs (₹${Math.round(base * 0.5).toLocaleString()}):** Housing, Utilities, Groceries, Transport\n- **30% Wants (₹${Math.round(base * 0.3).toLocaleString()}):** Dining, Shopping, Entertainment\n- **20% Savings & Investments (₹${Math.round(base * 0.2).toLocaleString()}):** Emergency fund, Goals, SIPs\n\nOpen **Budgets** and click **AI Budget Suggestion** to set a monthly spending cap from your history.`;
  }

  // 9. Tailored fallback acknowledging user's actual question & data
  if (!hasTransactions) {
    return `I'd love to help with *"${message.trim()}"*, but your account doesn't have any transactions yet.\n\nLog at least one income or expense in **Transactions**, then ask me again for tailored analysis on your numbers! *(Tip: add a free \`GEMINI_API_KEY\` in \`backend/.env\` for open-ended LLM conversations.)*`;
  }

  return `Looking at your question (*"${message.trim()}"*) against your live FinForge data:\n\n- **Net Worth:** ₹${metrics.netWorth.toLocaleString()} | **Savings Rate:** ${metrics.savingsRate}% | **Health Score:** ${score}/100 (${grade})\n- **Top Expense:** ${
    topCategories[0]
      ? `${topCategories[0].category} (₹${topCategories[0].amount.toLocaleString()})`
      : 'None logged yet'
  }\n\nAsk specifically about any category (e.g., *Food*, *Transport*), your **Health Score**, **investments**, **emergency fund**, or **savings goals**—or add \`GEMINI_API_KEY\` to \`backend/.env\` for full conversational LLM mode.`;
}

/**
 * Generates a context-aware AI financial coaching reply grounded in user's MongoDB data.
 */
async function chatWithFinancialCoach({ message, history = [], financialContext }) {
  const systemPrompt = `You are FinForge AI Coach, a concise, practical personal finance advisor.
Always ground your advice in the user's real financial snapshot below (currency is INR ₹). Never invent transactions or numbers not present in the snapshot. Keep replies clear, actionable, and under 180 words with bullet points where helpful.

User Financial Snapshot:
${JSON.stringify(financialContext)}`;

  const recentHistory = history
    .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
    .slice(-8);

  const llm = await callConfiguredLlm({
    systemPrompt,
    messages: [...recentHistory, { role: 'user', content: message }],
    jsonMode: false,
  });

  if (llm?.text) {
    return {
      reply: llm.text.trim(),
      provider: llm.provider,
    };
  }

  return {
    reply: deterministicCoachReply({ message, financialContext }),
    provider: 'finforge-engine',
  };
}

module.exports = {
  parseNaturalTransaction,
  generateBudgetPlan,
  chatWithFinancialCoach,
};
