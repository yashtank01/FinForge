/**
 * Computes a 0-100 Financial Health Score and actionable insights from user data.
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

  const savingsRate = income > 0 ? ((income - expenses) / income) * 100 : 0;

  if (!hasData) {
    return {
      hasData: false,
      score: 0,
      grade: 'No Data Yet',
      metrics: {
        income: 0,
        expenses: 0,
        investments: 0,
        netWorth: 0,
        savingsRate: 0,
      },
      breakdown: {
        savingsScore: 0,
        habitScore: 0,
        goalScore: 0,
        budgetScore: 0,
      },
      insights: [
        'Log your first transaction, set a monthly budget, or create a goal to unlock your Financial Health Score.',
      ],
    };
  }

  // Savings Rate (up to 35 points; 30%+ savings rate earns full points)
  const savingsScore =
    income > 0 ? Math.max(0, Math.min(35, Math.round((savingsRate / 30) * 35))) : 0;

  // Habit Consistency (up to 25 points)
  const activeHabits = habits.length;
  const avgStreak =
    activeHabits > 0
      ? habits.reduce((sum, h) => sum + Number(h.streak || 0), 0) / activeHabits
      : 0;
  const habitScore =
    activeHabits > 0 ? Math.min(25, Math.round(10 + Math.min(avgStreak, 7) * (15 / 7))) : 0;

  // Goal Progress (up to 20 points)
  const avgGoalProgress =
    goals.length > 0
      ? goals.reduce((sum, g) => {
          const target = Number(g.targetAmount || 0);
          const current = Number(g.currentAmount || 0);
          return sum + (target > 0 ? Math.min(1, current / target) : 0);
        }, 0) / goals.length
      : 0;
  const goalScore = goals.length > 0 ? Math.round(avgGoalProgress * 20) : 0;

  // Budget Discipline (up to 20 points, earned only when budgets are actively tracked)
  let budgetScore = 0;
  if (budgets.length > 0) {
    const withinBudget = budgets.filter((b) => Number(b.spent || 0) <= Number(b.limit || 0)).length;
    budgetScore = Math.round((withinBudget / budgets.length) * 20);
  }

  const score = Math.max(0, Math.min(100, savingsScore + habitScore + goalScore + budgetScore));

  let grade = 'Needs Attention';
  if (score >= 80) grade = 'Excellent';
  else if (score >= 60) grade = 'Strong';
  else if (score >= 40) grade = 'Fair';

  const insights = [];
  if (income === 0 && expenses === 0) {
    insights.push('Log your income and expenses to calculate your savings rate.');
  } else if (savingsRate < 20) {
    insights.push(
      `Your current savings rate is ${savingsRate.toFixed(1)}%. Aim for at least 20% to accelerate wealth growth.`
    );
  } else {
    insights.push(
      `Great savings discipline! You are retaining ${savingsRate.toFixed(1)}% of your income.`
    );
  }

  const exceededBudgets = budgets.filter((b) => b.spent > b.limit);
  if (exceededBudgets.length > 0) {
    insights.push(
      `Over budget in ${exceededBudgets.map((b) => b.category).join(', ')}. Review recent category spending.`
    );
  } else if (budgets.length === 0) {
    insights.push('Set monthly category budgets to earn up to 20 budget discipline points.');
  }

  if (habits.length === 0) {
    insights.push('Create a daily saving or expense-logging habit to earn up to 25 habit points.');
  }
  if (goals.length === 0) {
    insights.push('Add a savings goal with a target deadline to earn up to 20 goal points.');
  }

  return {
    hasData: true,
    score,
    grade,
    metrics: {
      income,
      expenses,
      investments,
      netWorth: income - expenses,
      savingsRate: Number(savingsRate.toFixed(1)),
    },
    breakdown: {
      savingsScore,
      habitScore,
      goalScore,
      budgetScore,
    },
    insights: insights.slice(0, 4),
  };
}

module.exports = { calculateFinancialHealth };
