const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const { calculateFinancialHealth } = require('../utils/healthScore');
const { requireAuth } = require('../middleware/auth');
const { securityHeaders, createRateLimiter } = require('../middleware/security');
const {
  parseNaturalTransaction,
  generateBudgetPlan,
  chatWithFinancialCoach,
} = require('../services/aiService');

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(key, val) {
      this.headers[key] = val;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('calculateFinancialHealth returns 0 score and No Data Yet for empty profile', () => {
  const result = calculateFinancialHealth({});
  assert.equal(result.hasData, false);
  assert.equal(result.score, 0);
  assert.equal(result.grade, 'No Data Yet');
  assert.equal(result.metrics.netWorth, 0);
  assert.ok(result.insights.length >= 1);
});

test('calculateFinancialHealth rewards strong savings, habits, goals, and budgets', () => {
  const result = calculateFinancialHealth({
    transactions: [
      { type: 'income', amount: 100000 },
      { type: 'expense', amount: 50000 },
      { type: 'investment', amount: 10000 },
    ],
    habits: [{ streak: 7 }, { streak: 10 }],
    goals: [{ targetAmount: 10000, currentAmount: 10000 }],
    budgets: [{ category: 'Food', limit: 15000, spent: 10000 }],
  });

  assert.equal(result.score, 100);
  assert.equal(result.grade, 'Excellent');
  assert.equal(result.metrics.savingsRate, 50);
  assert.equal(result.metrics.netWorth, 50000);
});

test('requireAuth rejects missing/invalid tokens and accepts valid JWT', () => {
  process.env.JWT_SECRET = 'test_secret_key_for_unit_tests';

  const resMissing = createMockRes();
  let nextCalled = false;
  requireAuth({ headers: {} }, resMissing, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(resMissing.statusCode, 401);

  const validToken = jwt.sign({ id: 'user_1', role: 'user' }, process.env.JWT_SECRET);
  const req = { headers: { authorization: `Bearer ${validToken}` } };
  const resValid = createMockRes();
  requireAuth(req, resValid, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(req.user.id, 'user_1');
});

test('securityHeaders sets hardening headers and rateLimiter blocks excess hits', () => {
  const res = createMockRes();
  let passed = false;
  securityHeaders({}, res, () => {
    passed = true;
  });
  assert.equal(passed, true);
  assert.equal(res.headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(res.headers['X-Frame-Options'], 'DENY');

  const limiter = createRateLimiter({ windowMs: 60000, max: 2 });
  let count = 0;
  for (let i = 0; i < 3; i += 1) {
    const r = createMockRes();
    limiter({ ip: '127.0.0.1' }, r, () => {
      count += 1;
    });
    if (i === 2) {
      assert.equal(r.statusCode, 429);
    }
  }
  assert.equal(count, 2);
});

test('parseNaturalTransaction parses expense, income, and investment inputs', async () => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;

  const expense = await parseNaturalTransaction('Spent ₹450 on Uber ride');
  assert.equal(expense.parsed.amount, 450);
  assert.equal(expense.parsed.type, 'expense');
  assert.equal(expense.parsed.category, 'Transport');

  const income = await parseNaturalTransaction('Received 55000 freelance salary');
  assert.equal(income.parsed.amount, 55000);
  assert.equal(income.parsed.type, 'income');
  assert.equal(income.parsed.category, 'Salary');

  const invest = await parseNaturalTransaction('Invested 5000 in SIP mutual fund');
  assert.equal(invest.parsed.amount, 5000);
  assert.equal(invest.parsed.type, 'investment');
  assert.equal(invest.parsed.category, 'Investment');
});

test('generateBudgetPlan and chatWithFinancialCoach produce grounded output', async () => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.OPENAI_API_KEY;

  const plan = await generateBudgetPlan({
    monthlyIncome: 60000,
    categoryTotals: { Food: 8000, Transport: 4000 },
  });
  assert.ok(plan.recommendations.length >= 2);
  assert.equal(plan.provider, 'finforge-engine');

  const coach = await chatWithFinancialCoach({
    message: 'Where can I cut spending?',
    history: [],
    financialContext: {
      score: 72,
      grade: 'Strong',
      metrics: { income: 60000, expenses: 25000, investments: 10000, netWorth: 35000, savingsRate: 58.3 },
      topCategories: [{ category: 'Food', amount: 8000 }],
      budgets: [],
      goals: [],
    },
  });
  assert.ok(coach.reply.includes('Food'));
  assert.ok(coach.reply.includes('25,000'));

  const categoryReply = await chatWithFinancialCoach({
    message: 'How much did I spend on Food?',
    history: [],
    financialContext: {
      score: 72,
      grade: 'Strong',
      metrics: { income: 60000, expenses: 25000, investments: 10000, netWorth: 35000, savingsRate: 58.3 },
      topCategories: [{ category: 'Food', amount: 8000 }],
      budgets: [{ category: 'Food', limit: 10000, spent: 8000 }],
      goals: [],
    },
  });
  assert.ok(categoryReply.reply.includes('80.0% used'));

  const summaryReply = await chatWithFinancialCoach({
    message: 'Summarize my financial health',
    history: [],
    financialContext: {
      score: 72,
      grade: 'Strong',
      metrics: { income: 60000, expenses: 25000, investments: 10000, netWorth: 35000, savingsRate: 58.3 },
      topCategories: [{ category: 'Food', amount: 8000 }],
      budgets: [],
      goals: [],
    },
  });
  assert.ok(summaryReply.reply.includes('FinForge Financial Summary'));

  const topCatReply = await chatWithFinancialCoach({
    message: 'Analyze my top spending category',
    history: [],
    financialContext: {
      score: 72,
      grade: 'Strong',
      metrics: { income: 60000, expenses: 25000, investments: 10000, netWorth: 35000, savingsRate: 58.3 },
      topCategories: [{ category: 'Food', amount: 8000 }],
      budgets: [],
      goals: [],
    },
  });
  assert.ok(topCatReply.reply.includes('#1 expense category is **Food**'));
});
