const express = require('express');
const router = express.Router();
const { readTable, writeTable, nextId } = require('../db/database');

router.get('/', (req, res) => {
  const { year, month } = req.query;
  let data = readTable('expenses');
  if (year && month) {
    const prefix = `${year}-${String(month).padStart(2, '0')}`;
    data = data.filter(r => r.date.startsWith(prefix));
  } else if (year) {
    data = data.filter(r => r.date.startsWith(year));
  }
  res.json(data.sort((a, b) => b.date.localeCompare(a.date)));
});

router.post('/', (req, res) => {
  const { amount, category, description, date } = req.body;
  if (!amount || !date) return res.status(400).json({ error: 'amount and date are required' });
  const record = { id: nextId('expenses'), amount: Number(amount), category: category || 'Other', description: description || '', date, created_at: new Date().toISOString() };
  const data = readTable('expenses');
  data.push(record);
  writeTable('expenses', data);
  res.status(201).json({ id: record.id });
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const data = readTable('expenses');
  const idx = data.findIndex(r => r.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  const { amount, category, description, date } = req.body;
  data[idx] = { ...data[idx], amount: Number(amount), category, description, date };
  writeTable('expenses', data);
  res.json({ success: true });
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const data = readTable('expenses');
  const filtered = data.filter(r => r.id !== id);
  if (filtered.length === data.length) return res.status(404).json({ error: 'Not found' });
  writeTable('expenses', filtered);
  res.json({ success: true });
});

module.exports = router;
