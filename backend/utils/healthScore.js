/**
 * Computes a 0-100 Financial Health Score across 5 weighted pillars:
 * - Savings Rate (30 pts): cash retained after expenses
 * - Investment Ratio (20 pts): income allocated to wealth-building assets
 * - Budget Discipline (20 pts): staying within monthly spending caps
 * - Goal Progress (15 pts): average completion across savings goals
 * - Habit Consistency (15 pts): real completed habit streaks (no free baseline)
 */
function calculateFinancialHealth({ transactions = [], habits = [], goals = [], budgets = [] }) {
  const hasData =
    transactions.length > 0 || habits.length > 0 || goals.length > 0 || budgets.length > 0;

  const income = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const expenses = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const investments = transactions
    .filter((t) => t.type === 'investment')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  // Accounting identity: investments convert liquid cash into invested assets.
  const cashBalance = income - expenses - investments;
  const netWorth = cashBalance + investments; // equals income - expenses
  const savingsRate = income > 0 ? ((income - expenses) / income) * 100 : 0;
  const investmentRate = income > 0 ? (investments / income) * 100 : 0;

  if (!hasData) {
    return {
      hasData: false,
      score: 0,
      grade: 'No Data Yet',
      metrics: {
        income: 0,
        expenses: 0,
        investments: 0,
        cashBalance: 0,
        netWorth: 0,
        savingsRate: 0,
        investmentRate: 0,
      },
      breakdown: {
        savingsScore: 0,
        investmentScore: 0,
        budgetScore: 0,
        goalScore: 0,
        habitScore: 0,
      },
      insights: [
        'Log your first transaction, set a monthly budget, or create a goal to unlock your Financial Health Score.',
      ],
    };
  }

  // 1. Savings Rate (up to 30 pts; >= 30% savings rate earns full points)
  const savingsScore =
    income > 0 ? Math.max(0, Math.min(30, Math.round((savingsRate / 30) * 30))) : 0;

  // 2. Investment Allocation (up to 20 pts; >= 20% of income invested earns full points)
  let investmentScore = 0;
  if (income > 0) {
    investmentScore = Math.max(0, Math.min(20, Math.round((investmentRate / 20) * 20)));
  } else if (investments > 0) {
    investmentScore = 10;
  }

  // 3. Budget Discipline (up to 20 pts; smooth scale with gradual penalty above 100%)
  let budgetScore = 0;
  if (budgets.length > 0) {
    const totalBudgetPoints = budgets.reduce((sum, b) => {
      const limit = Number(b.limit || 0);
      const spent = Number(b.spent || 0);
      if (limit <= 0) return sum;
      const pct = (spent / limit) * 100;
      if (pct <= 80) return sum + 20;
      if (pct <= 100) return sum + 15;
      return sum + Math.max(0, Math.round(15 - (pct - 100) * 0.5));
    }, 0);
    budgetScore = Math.round(totalBudgetPoints / budgets.length);
  }

  // 4. Goal Progress (up to 15 pts)
  const avgGoalProgress =
    goals.length > 0
      ? goals.reduce((sum, g) => {
          const target = Number(g.targetAmount || 0);
          const current = Number(g.currentAmount || 0);
          return sum + (target > 0 ? Math.min(1, current / target) : 0);
        }, 0) / goals.length
      : 0;
  const goalScore = goals.length > 0 ? Math.round(avgGoalProgress * 15) : 0;

  // 5. Habit Consistency (up to 15 pts; earned only from real completed streaks)
  const avgStreak =
    habits.length > 0
      ? habits.reduce((sum, h) => sum + Number(h.streak || 0), 0) / habits.length
      : 0;
  const habitScore =
    habits.length > 0 && avgStreak > 0
      ? Math.max(1, Math.min(15, Math.round((Math.min(avgStreak, 7) / 7) * 15)))
      : 0;

  let score = Math.max(
    0,
    Math.min(100, savingsScore + investmentScore + budgetScore + goalScore + habitScore)
  );

  // Solvency guard: negative net worth or deficit spending without income cannot score above "Needs Attention"
  if (netWorth < 0 || (income === 0 && expenses > 0)) {
    score = Math.min(score, 39);
  }

  let grade = 'Needs Attention';
  if (score >= 80) grade = 'Excellent';
  else if (score >= 60) grade = 'Strong';
  else if (score >= 40) grade = 'Fair';

  const insights = [];
  if (netWorth < 0) {
    insights.push(
      `Expenses exceed income by ₹${Math.abs(netWorth).toLocaleString()}. Focus on positive cash flow before expanding discretionary spending.`
    );
  } else if (income === 0 && expenses === 0) {
    insights.push('Log your income and expenses to calculate your savings and investment ratios.');
  } else if (savingsRate < 20) {
    insights.push(
      `Your savings rate is ${savingsRate.toFixed(1)}%. Aim for 20–30% to maximize your Financial Health Score.`
    );
  } else {
    insights.push(
      `Strong cash retention! You are saving ${savingsRate.toFixed(1)}% of your income.`
    );
  }

  if (income > 0 && investmentRate < 15) {
    insights.push(
      `You are investing ${investmentRate.toFixed(1)}% of income. Target 15–20% in SIPs or long-term assets to earn full investment points.`
    );
  }

  const exceededBudgets = budgets.filter((b) => b.spent > b.limit);
  if (exceededBudgets.length > 0) {
    insights.push(
      `Monthly spending exceeded your budget cap (${exceededBudgets
        .map((b) => `${b.category}: ₹${b.spent.toLocaleString()}/₹${b.limit.toLocaleString()}`)
        .join(', ')}).`
    );
  } else if (budgets.length === 0) {
    insights.push('Set a monthly spending limit in Budgets to earn up to 20 budget discipline points.');
  }

  if (habits.length === 0) {
    insights.push('Build a daily saving or tracking habit streak to earn up to 15 habit points.');
  }
  if (goals.length === 0) {
    insights.push('Create a funded savings goal to earn up to 15 goal progress points.');
  }

  return {
    hasData: true,
    score,
    grade,
    metrics: {
      income,
      expenses,
      investments,
      cashBalance,
      netWorth,
      savingsRate: Number(savingsRate.toFixed(1)),
      investmentRate: Number(investmentRate.toFixed(1)),
    },
    breakdown: {
      savingsScore,
      investmentScore,
      budgetScore,
      goalScore,
      habitScore,
    },
    insights: insights.slice(0, 4),
  };
}

module.exports = { calculateFinancialHealth };
