const express = require('express');
const router = express.Router();
const { readTable } = require('../db/database');

router.get('/summary', (req, res) => {
  const now = new Date();
  const y = req.query.year || now.getFullYear();
  const m = req.query.month || now.getMonth() + 1;
  const prefix = `${y}-${String(m).padStart(2, '0')}`;

  const allIncome = readTable('income');
  const allExpenses = readTable('expenses');
  const allSubs = readTable('subscriptions');

  const monthIncome = allIncome.filter(r => r.date.startsWith(prefix));
  const monthExpenses = allExpenses.filter(r => r.date.startsWith(prefix));

  const totalIncome = monthIncome.reduce((s, r) => s + r.amount, 0);
  const totalExpenses = monthExpenses.reduce((s, r) => s + r.amount, 0);

  const activeSubs = allSubs.filter(r => r.is_active);
  const monthlySubCost = activeSubs.reduce((sum, s) => {
    if (s.billing_cycle === 'monthly') return sum + s.amount;
    if (s.billing_cycle === 'yearly') return sum + s.amount / 12;
    if (s.billing_cycle === 'weekly') return sum + s.amount * 4.33;
    return sum;
  }, 0);

  // Category breakdown
  const expenseByCategory = Object.values(
    monthExpenses.reduce((acc, r) => {
      acc[r.category] = acc[r.category] || { category: r.category, total: 0 };
      acc[r.category].total += r.amount;
      return acc;
    }, {})
  ).sort((a, b) => b.total - a.total);

  const incomeByCategory = Object.values(
    monthIncome.reduce((acc, r) => {
      acc[r.category] = acc[r.category] || { category: r.category, total: 0 };
      acc[r.category].total += r.amount;
      return acc;
    }, {})
  ).sort((a, b) => b.total - a.total);

  // Last 6 months trend
  const trend = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Number(y), Number(m) - 1 - i, 1);
    const tp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const inc = allIncome.filter(r => r.date.startsWith(tp)).reduce((s, r) => s + r.amount, 0);
    const exp = allExpenses.filter(r => r.date.startsWith(tp)).reduce((s, r) => s + r.amount, 0);
    trend.push({ month: tp, income: inc, expenses: exp });
  }

  res.json({
    totalIncome,
    totalExpenses,
    balance: totalIncome - totalExpenses,
    monthlySubCost,
    activeSubscriptionCount: activeSubs.length,
    expenseByCategory,
    incomeByCategory,
    trend,
    upcomingSubscriptions: activeSubs
      .sort((a, b) => a.next_billing_date.localeCompare(b.next_billing_date))
      .slice(0, 5),
  });
});

module.exports = router;
