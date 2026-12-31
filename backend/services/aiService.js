const ALLOWED_CATEGORIES = [
  'General',
  'Salary',
  'Housing',
  'Food',
  'Transport',
  'Investment',
  'Entertainment',
  'Utilities',
  'Shopping',
  'Healthcare',
];

const ALLOWED_TYPES = new Set(['income', 'expense', 'investment']);

const CATEGORY_KEYWORDS = {
  Salary: ['salary', 'payroll', 'stipend', 'freelance', 'bonus', 'paycheck', 'wage', 'dividend'],
  Food: ['food', 'lunch', 'dinner', 'breakfast', 'coffee', 'cafe', 'restaurant', 'swiggy', 'zomato', 'grocery', 'groceries', 'snack', 'pizza', 'burger', 'tea'],
  Transport: ['uber', 'ola', 'rapido', 'cab', 'taxi', 'metro', 'bus', 'train', 'flight', 'fuel', 'petrol', 'diesel', 'parking', 'toll', 'auto'],
  Housing: ['rent', 'mortgage', 'lease', 'maintenance', 'society', 'repair', 'furniture'],
  Utilities: ['electricity', 'water', 'gas', 'wifi', 'internet', 'broadband', 'mobile', 'recharge', 'bill', 'phone'],
  Entertainment: ['netflix', 'spotify', 'prime', 'hotstar', 'movie', 'cinema', 'game', 'concert', 'subscription', 'youtube'],
  Shopping: ['amazon', 'flipkart', 'myntra', 'shopping', 'clothes', 'shoes', 'mall', 'electronics', 'laptop', 'phone'],
  Healthcare: ['doctor', 'hospital', 'pharmacy', 'medicine', 'medical', 'clinic', 'dentist', 'lab', 'health', 'gym'],
  Investment: ['invest', 'sip', 'mutual fund', 'stock', 'stocks', 'etf', 'fd', 'nps', 'ppf', 'gold', 'crypto', 'nifty', 'zerodha', 'groww'],
};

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

      if (!res.ok) return null;
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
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
  const entries = Object.entries(categoryTotals).filter(([cat]) => cat !== 'Salary' && cat !== 'Investment');
  const recommendations = [];

  if (entries.length > 0) {
    for (const [category, totalSpend] of entries) {
      // Recommend a sensible cap slightly trimmed (5% savings target) rounded to nearest 500
      const rawCap = Math.max(1000, Math.round((totalSpend * 0.95) / 500) * 500);
      recommendations.push({
        category,
        suggestedLimit: rawCap,
        currentSpend: totalSpend,
        reason: `Based on ₹${totalSpend.toLocaleString()} logged spend with a 5% optimization target.`,
      });
    }
  } else {
    const baseIncome = monthlyIncome > 0 ? monthlyIncome : 40000;
    const defaults = [
      ['Housing', 0.3],
      ['Food', 0.15],
      ['Utilities', 0.08],
      ['Transport', 0.08],
      ['Entertainment', 0.07],
    ];
    for (const [category, ratio] of defaults) {
      const suggestedLimit = Math.max(1000, Math.round((baseIncome * ratio) / 500) * 500);
      recommendations.push({
        category,
        suggestedLimit,
        currentSpend: 0,
        reason: `Recommended ${Math.round(ratio * 100)}% allocation from a ₹${baseIncome.toLocaleString()} monthly baseline.`,
      });
    }
  }

  return {
    recommendations,
    summary:
      entries.length > 0
        ? 'Generated category limits from your expense history with a 5% optimization cushion.'
        : 'Generated a balanced 50/30/20 starter budget plan tailored to your income baseline.',
  };
}

/**
 * Generates recommended monthly category budgets from transaction history.
 */
async function generateBudgetPlan({ monthlyIncome, categoryTotals }) {
  const fallback = deterministicBudgetPlan({ monthlyIncome, categoryTotals });

  const llm = await callConfiguredLlm({
    systemPrompt: `You are FinForge AI Budget Planner. Return ONLY JSON with:
{
  "summary": "1 concise sentence",
  "recommendations": [{ "category": "<one of Food, Housing, Transport, Entertainment, Utilities, Shopping, Healthcare, General>", "suggestedLimit": <positive integer in INR>, "reason": "<short reason>" }]
}`,
    messages: [
      {
        role: 'user',
        content: `Monthly income: ₹${monthlyIncome}. Recent expense totals by category: ${JSON.stringify(
          categoryTotals
        )}. Suggest practical monthly budget caps for up to 6 categories.`,
      },
    ],
    jsonMode: true,
  });

  if (llm?.text) {
    try {
      const data = JSON.parse(llm.text);
      if (Array.isArray(data.recommendations) && data.recommendations.length > 0) {
        const clean = data.recommendations
          .filter(
            (r) =>
              ALLOWED_CATEGORIES.includes(r.category) &&
              Number.isFinite(Number(r.suggestedLimit)) &&
              Number(r.suggestedLimit) > 0
          )
          .map((r) => ({
            category: r.category,
            suggestedLimit: Math.round(Number(r.suggestedLimit)),
            currentSpend: categoryTotals[r.category] || 0,
            reason: typeof r.reason === 'string' ? r.reason : 'AI-recommended monthly cap.',
          }));

        if (clean.length > 0) {
          return {
            recommendations: clean,
            summary: typeof data.summary === 'string' ? data.summary : fallback.summary,
            provider: llm.provider,
          };
        }
      }
    } catch {
      // Fallback below
    }
  }

  return { ...fallback, provider: 'finforge-engine' };
}

function deterministicCoachReply({ message, financialContext }) {
  const lower = message.toLowerCase();
  const { metrics, score, grade, topCategories, budgets, goals } = financialContext;

  if (/\b(cut|spend|overspend|reduce|expense|save more)\b/i.test(lower)) {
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
        ? `You are currently over budget in ${overBudgets
            .map((b) => `${b.category} (₹${b.spent.toLocaleString()} / ₹${b.limit.toLocaleString()})`)
            .join(', ')}.`
        : 'No categories are currently over budget.';

    return `Your total expenses are **₹${metrics.expenses.toLocaleString()}** against **₹${metrics.income.toLocaleString()}** income (Savings Rate: **${metrics.savingsRate}%**).\n\n- **Top spending areas:** ${topList}\n- **Budget status:** ${overText}\n- **Action step:** Trimming your top category by 10–15% would immediately raise your monthly surplus and lift your Health Score (${score}/100).`;
  }

  if (/\b(goal|target|save|timeline|laptop|fund)\b/i.test(lower)) {
    if (goals.length === 0) {
      return `You don't have any active savings goals yet. With a current net surplus of **₹${metrics.netWorth.toLocaleString()}**, create a goal in the **Goals** tab and allocate 20% of monthly income toward it.`;
    }
    const monthlySurplus = Math.max(0, metrics.income - metrics.expenses);
    const lines = goals.slice(0, 3).map((g) => {
      const remaining = Math.max(0, g.targetAmount - g.currentAmount);
      const estMonths = monthlySurplus > 0 ? Math.ceil(remaining / monthlySurplus) : null;
      return `- **${g.title}**: ₹${g.currentAmount.toLocaleString()} / ₹${g.targetAmount.toLocaleString()} (₹${remaining.toLocaleString()} remaining${
        estMonths ? `, ~${estMonths} mo at current surplus` : ''
      })`;
    });
    return `Here is your savings goal snapshot:\n\n${lines.join('\n')}\n\nKeep automating deposits right after income arrives to lock in progress before discretionary spending.`;
  }

  if (/\b(budget|50\/30\/20|plan|allocate)\b/i.test(lower)) {
    const base = metrics.income > 0 ? metrics.income : 50000;
    return `Based on a monthly income baseline of **₹${base.toLocaleString()}**, here is a practical **50/30/20** allocation:\n\n- **50% Needs (₹${Math.round(base * 0.5).toLocaleString()}):** Housing, Utilities, Groceries, Transport\n- **30% Wants (₹${Math.round(base * 0.3).toLocaleString()}):** Dining, Shopping, Entertainment\n- **20% Savings & Investments (₹${Math.round(base * 0.2).toLocaleString()}):** Emergency fund, Goals, SIPs\n\nYou can also use **AI Budget Plan** on the **Budgets** page to auto-apply category caps from your real history.`;
  }

  return `Here is your live FinForge financial snapshot:\n\n- **Financial Health Score:** **${score}/100 (${grade})**\n- **Net Worth:** ₹${metrics.netWorth.toLocaleString()} | **Savings Rate:** ${metrics.savingsRate}%\n- **Income:** ₹${metrics.income.toLocaleString()} | **Expenses:** ₹${metrics.expenses.toLocaleString()} | **Investments:** ₹${metrics.investments.toLocaleString()}\n\nAsk me things like *"Where can I cut spending?"*, *"How fast can I reach my goals?"*, or *"Build me a 50/30/20 budget plan"*.`;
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
