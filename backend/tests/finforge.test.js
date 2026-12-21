const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const { calculateFinancialHealth } = require('../utils/healthScore');
const { requireAuth, requireAdmin } = require('../middleware/auth');

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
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

test('calculateFinancialHealth returns baseline guidance for empty profile', () => {
  const result = calculateFinancialHealth({});
  assert.equal(result.score, 10);
  assert.equal(result.grade, 'Needs Attention');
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

test('calculateFinancialHealth flags exceeded budgets in insights', () => {
  const result = calculateFinancialHealth({
    transactions: [
      { type: 'income', amount: 20000 },
      { type: 'expense', amount: 19000 },
    ],
    habits: [],
    goals: [],
    budgets: [{ category: 'Dining', limit: 3000, spent: 4500 }],
  });

  assert.equal(result.breakdown.budgetScore, 0);
  assert.ok(result.insights.some((line) => line.includes('Dining')));
});

test('requireAuth rejects missing or invalid bearer tokens with 401', () => {
  process.env.JWT_SECRET = 'test_secret_key_for_unit_tests';

  const resMissing = createMockRes();
  let nextCalled = false;
  requireAuth({ headers: {} }, resMissing, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(resMissing.statusCode, 401);

  const resInvalid = createMockRes();
  requireAuth({ headers: { authorization: 'Bearer bad.token.here' } }, resInvalid, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(resInvalid.statusCode, 401);
});

test('requireAuth and requireAdmin enforce role-based access control', () => {
  process.env.JWT_SECRET = 'test_secret_key_for_unit_tests';
  const userToken = jwt.sign({ id: 'user_1', role: 'user' }, process.env.JWT_SECRET);
  const adminToken = jwt.sign({ id: 'admin', role: 'admin' }, process.env.JWT_SECRET);

  const userReq = { headers: { authorization: `Bearer ${userToken}` } };
  const userRes = createMockRes();
  let authPassed = false;
  requireAuth(userReq, userRes, () => {
    authPassed = true;
  });
  assert.equal(authPassed, true);
  assert.equal(userReq.user.id, 'user_1');

  let adminPassedForUser = false;
  const forbiddenRes = createMockRes();
  requireAdmin(userReq, forbiddenRes, () => {
    adminPassedForUser = true;
  });
  assert.equal(adminPassedForUser, false);
  assert.equal(forbiddenRes.statusCode, 403);

  const adminReq = { headers: { authorization: `Bearer ${adminToken}` } };
  const adminRes = createMockRes();
  let adminPassed = false;
  requireAuth(adminReq, adminRes, () => {
    requireAdmin(adminReq, adminRes, () => {
      adminPassed = true;
    });
  });
  assert.equal(adminPassed, true);
});
