const express = require('express');
const router = express.Router();
const multer = require('multer');
const { parseBuffer } = require('../utils/parseFile');
const { autoClassify } = require('../utils/classify');
const { readTable, writeTable, nextId } = require('../db/database');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /\.(csv|xlsx|xls)$/i.test(file.originalname);
    cb(ok ? null : new Error('Only CSV/Excel files are supported'), ok);
  },
});

// POST /api/import/preview - parse file and return classified records for review
router.post('/preview', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  let rows;
  try {
    rows = parseBuffer(req.file.buffer, req.file.originalname);
  } catch (err) {
    return res.status(400).json({ error: `Parse error: ${err.message}` });
  }

  if (!rows.length) {
    return res.status(400).json({ error: 'No valid records found in file. Please check the file format.' });
  }

  const records = rows.map((row, idx) => ({
    _id: idx,
    date: row.date,
    amount: row.amount,
    description: row.description,
    type: row.isIncome ? 'income' : 'expense',
    category: autoClassify(row.description, row.isIncome),
    selected: true,
  }));

  res.json({
    total: records.length,
    incomeCount: records.filter(r => r.type === 'income').length,
    expenseCount: records.filter(r => r.type === 'expense').length,
    records,
  });
});

// POST /api/import/debug - dump raw parse state to diagnose issues
router.post('/debug', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const XLSX = require('xlsx');
  const { decodeCsvBuffer, extractCsvData } = require('../utils/parseFile');

  const buf = req.file.buffer;
  const filename = req.file.originalname;
  const ext = filename.split('.').pop().toLowerCase();

  const isZip = buf[0] === 0x50 && buf[1] === 0x4B;
  const isOle = buf[0] === 0xD0 && buf[1] === 0xCF;
  const bom   = `${buf[0].toString(16)} ${buf[1].toString(16)} ${buf[2].toString(16)}`;

  let csvPreview = null, sheetHeaders = null, firstRows = null, error = null;
  try {
    if (!isZip && !isOle) {
      const raw   = decodeCsvBuffer(buf);
      const clean = extractCsvData(raw);
      csvPreview  = clean.split('\n').slice(0, 5).join('\n');
      const wb    = XLSX.read(clean, { type: 'string', raw: false, dateNF: 'yyyy-mm-dd' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows  = XLSX.utils.sheet_to_json(sheet, { raw: false, defval: '' });
      sheetHeaders = rows.length ? Object.keys(rows[0]) : [];
      firstRows    = rows.slice(0, 2);
    } else {
      const wb    = XLSX.read(buf, { type: 'buffer', cellDates: true, raw: false, dateNF: 'yyyy-mm-dd' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows  = XLSX.utils.sheet_to_json(sheet, { raw: false, defval: '' });
      sheetHeaders = rows.length ? Object.keys(rows[0]) : [];
      firstRows    = rows.slice(0, 2);
    }
  } catch (e) { error = e.message; }

  res.json({ filename, ext, isZip, isOle, bom, csvPreview, sheetHeaders, firstRows, error });
});

// POST /api/import/confirm - bulk save confirmed records
router.post('/confirm', (req, res) => {
  const { records } = req.body;
  if (!Array.isArray(records) || !records.length) {
    return res.status(400).json({ error: 'No records provided' });
  }

  const selected = records.filter(r => r.selected);
  let incomeAdded = 0, expenseAdded = 0;

  const incomeData = readTable('income');
  const expenseData = readTable('expenses');

  for (const r of selected) {
    const base = {
      amount: Number(r.amount),
      category: r.category || '其他',
      description: r.description || '',
      date: r.date,
      created_at: new Date().toISOString(),
    };
    if (r.type === 'income') {
      incomeData.push({ id: nextId('income'), ...base });
      incomeAdded++;
    } else {
      expenseData.push({ id: nextId('expenses'), ...base });
      expenseAdded++;
    }
  }

  writeTable('income', incomeData);
  writeTable('expenses', expenseData);

  res.json({ success: true, incomeAdded, expenseAdded, total: incomeAdded + expenseAdded });
});

module.exports = router;
