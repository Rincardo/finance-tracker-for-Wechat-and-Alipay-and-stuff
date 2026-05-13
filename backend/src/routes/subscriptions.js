const express = require('express');
const router = express.Router();
const { readTable, writeTable, nextId } = require('../db/database');

router.get('/', (req, res) => {
  const { active } = req.query;
  let data = readTable('subscriptions');
  if (active !== undefined) {
    const flag = active === 'true';
    data = data.filter(r => r.is_active === flag);
  }
  res.json(data.sort((a, b) => a.next_billing_date.localeCompare(b.next_billing_date)));
});

router.post('/', (req, res) => {
  const { name, amount, currency, billing_cycle, next_billing_date, category } = req.body;
  if (!name || !amount || !billing_cycle || !next_billing_date) {
    return res.status(400).json({ error: 'name, amount, billing_cycle, next_billing_date are required' });
  }
  const record = {
    id: nextId('subscriptions'),
    name,
    amount: Number(amount),
    currency: currency || 'CNY',
    billing_cycle,
    next_billing_date,
    category: category || 'Other',
    is_active: true,
    created_at: new Date().toISOString(),
  };
  const data = readTable('subscriptions');
  data.push(record);
  writeTable('subscriptions', data);
  res.status(201).json({ id: record.id });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const data = readTable('subscriptions');
  const idx = data.findIndex(r => r.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  const { name, amount, currency, billing_cycle, next_billing_date, category, is_active } = req.body;
  data[idx] = { ...data[idx], name, amount: Number(amount), currency, billing_cycle, next_billing_date, category, is_active: Boolean(is_active) };
  writeTable('subscriptions', data);
  res.json({ success: true });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const data = readTable('subscriptions');
  const filtered = data.filter(r => r.id !== id);
  if (filtered.length === data.length) return res.status(404).json({ error: 'Not found' });
  writeTable('subscriptions', filtered);
  res.json({ success: true });
});

module.exports = router;
