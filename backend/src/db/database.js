const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../data');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const FILES = {
  income: path.join(DATA_DIR, 'income.json'),
  expenses: path.join(DATA_DIR, 'expenses.json'),
  subscriptions: path.join(DATA_DIR, 'subscriptions.json'),
  meta: path.join(DATA_DIR, 'meta.json'),
};

function readTable(name) {
  if (!fs.existsSync(FILES[name])) return [];
  return JSON.parse(fs.readFileSync(FILES[name], 'utf8'));
}

function writeTable(name, data) {
  fs.writeFileSync(FILES[name], JSON.stringify(data, null, 2), 'utf8');
}

function nextId(name) {
  const metaPath = FILES.meta;
  let meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};
  meta[name] = (meta[name] || 0) + 1;
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
  return meta[name];
}

module.exports = { readTable, writeTable, nextId };
