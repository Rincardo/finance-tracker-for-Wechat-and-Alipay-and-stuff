const XLSX = require('xlsx');

// ─── Encoding detection & decoding ───────────────────────────────────────────

function decodeCsvBuffer(buf) {
  if (buf[0] === 0xFF && buf[1] === 0xFE) return buf.slice(2).toString('utf16le');
  if (buf[0] === 0xFE && buf[1] === 0xFF) {
    const s = Buffer.allocUnsafe(buf.length - 2);
    for (let i = 0; i < s.length - 1; i += 2) { s[i] = buf[i+3]; s[i+1] = buf[i+2]; }
    return s.toString('utf16le');
  }
  if (buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF) return buf.slice(3).toString('utf8');
  return buf.toString('utf8');
}

function isZipBuffer(buf) { return buf.length >= 2 && buf[0] === 0x50 && buf[1] === 0x4B; }
function isOleBuffer(buf) { return buf.length >= 4 && buf[0] === 0xD0 && buf[1] === 0xCF && buf[2] === 0x11 && buf[3] === 0xE0; }

// Normalize: full-width chars → half-width, trim whitespace
function norm(s) {
  return String(s || '')
    .trim()
    .replace(/﻿/g, '')                       // BOM inside string
    .replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)) // full→half width
    .replace(/　/g, ' ')                      // ideographic space
    .replace(/ /g, ' ');                     // nbsp
}

// ─── CSV preprocessing ────────────────────────────────────────────────────────

function extractCsvData(rawText) {
  const text  = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = text.split('\n');

  // Strategy 1: find WeChat/Alipay header row by keyword
  for (let i = 0; i < lines.length; i++) {
    const n = norm(lines[i]);
    if ((n.includes('交易时间') || n.includes('交易日期')) &&
        (n.includes('收/支') || n.includes('收支') || n.includes('金额'))) {
      return lines.slice(i).join('\n');
    }
    // Alipay
    if (n.includes('交易创建时间') && n.includes('金额')) {
      return lines.slice(i).join('\n');
    }
  }

  // Strategy 2: find first line that looks like a CSV header (multiple commas, no digits-only)
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l || !l.includes(',')) continue;
    const commaCount = (l.match(/,/g) || []).length;
    if (commaCount < 2) continue;                 // need at least 3 columns
    if (/^\d+[,.]/.test(l)) continue;            // skip data-only rows starting with number
    if (/^[-=*#\s]+$/.test(l.replace(/[一-鿿]/g, 'x'))) continue; // dividers
    return lines.slice(i).join('\n');
  }

  return text;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseAmount(str) {
  if (str == null || str === '') return 0;
  return Math.abs(parseFloat(norm(String(str)).replace(/[¥,\s]/g, '')) || 0);
}

function parseDate(val) {
  if (val instanceof Date) {
    return `${val.getFullYear()}-${String(val.getMonth()+1).padStart(2,'0')}-${String(val.getDate()).padStart(2,'0')}`;
  }
  const s = norm(String(val || '')).split(' ')[0];
  const m1 = s.match(/(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})/);
  if (m1) return `${m1[1]}-${m1[2].padStart(2,'0')}-${m1[3].padStart(2,'0')}`;
  const m2 = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m2) { const y = m2[3].length<=2?2000+Number(m2[3]):Number(m2[3]); return `${y}-${m2[1].padStart(2,'0')}-${m2[2].padStart(2,'0')}`; }
  if (/^\d{5,6}$/.test(s)) { try { const d=XLSX.SSF.parse_date_code(Number(s)); return `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`; } catch(_){} }
  return s || new Date().toISOString().split('T')[0];
}

function findCol(normHeaders, rawHeaders, candidates) {
  for (const c of candidates) {
    const cn = norm(c);
    const idx = normHeaders.findIndex(h => h === cn || h.includes(cn) || cn.includes(h));
    if (idx !== -1) return rawHeaders[idx];
  }
  return null;
}

// ─── Format detection ─────────────────────────────────────────────────────────

function getColVariants(rawHeaders) {
  const nh = rawHeaders.map(norm);
  return { raw: rawHeaders, normed: nh };
}

function isWeChatFormat(nh) {
  return nh.some(h => h.includes('交易时间')) &&
         nh.some(h => h.includes('支付方式') || h.includes('交易单号') || h.includes('商户单号'));
}

function isAlipayFormat(nh) {
  return nh.some(h => h.includes('交易号') || h.includes('资金状态') || h.includes('商家订单号'));
}

// ─── WeChat row parser ────────────────────────────────────────────────────────

function parseWeChatRow(row, nh, rh) {
  // Find 收/支 column (handles full→half width conversion)
  const typeCol   = findCol(nh, rh, ['收/支', '收支', '类型']);
  const amtCol    = findCol(nh, rh, ['金额(元)', '金额（元）', '金额', '交易金额']);
  const dateCol   = findCol(nh, rh, ['交易时间', '时间', '日期']);
  const partyCol  = findCol(nh, rh, ['交易对方', '对方']);
  const goodsCol  = findCol(nh, rh, ['商品', '商品名称', '说明']);

  if (!dateCol || !amtCol) return null;

  const typeStr = norm(row[typeCol] || '');
  const isIncome  = typeStr === '收入' || typeStr.includes('收入');
  const isExpense = typeStr === '支出' || typeStr.includes('支出');
  if (!isIncome && !isExpense) return null;

  const amount = parseAmount(row[amtCol]);
  if (!amount) return null;

  const party  = norm(row[partyCol] || '').replace(/^\/+$/, '');
  const goods  = norm(row[goodsCol] || '').replace(/^\/+$/, '');
  const description = goods ? (party ? `${party} - ${goods}` : goods) : party;
  const date = parseDate(row[dateCol]);

  return { date, amount, description, isIncome };
}

// ─── Alipay row parser ────────────────────────────────────────────────────────

function parseAlipayRow(row, nh, rh) {
  const typeCol  = findCol(nh, rh, ['收/支', '收支']);
  const amtCol   = findCol(nh, rh, ['金额（元）', '金额(元)', '金额']);
  const dateCol  = findCol(nh, rh, ['交易创建时间', '付款时间', '日期']);
  const partyCol = findCol(nh, rh, ['交易对方']);
  const nameCol  = findCol(nh, rh, ['商品名称', '商品']);

  if (!dateCol || !amtCol) return null;

  const typeStr   = norm(row[typeCol] || '');
  const isIncome  = typeStr.includes('收入') || typeStr === '收';
  const isExpense = typeStr.includes('支出') || typeStr === '支';
  if (!isIncome && !isExpense) return null;

  const amount = parseAmount(row[amtCol]);
  if (!amount) return null;

  const party = norm(row[partyCol] || '');
  const name  = norm(row[nameCol]  || '');
  const description = name ? `${party} - ${name}` : party;
  const date = parseDate(row[dateCol]);

  return { date, amount, description, isIncome };
}

// ─── Generic row parser ───────────────────────────────────────────────────────

function buildGenericColMap(nh, rh) {
  return {
    date:    findCol(nh, rh, ['日期','时间','交易时间','记账日期','date','账务日期','交易日期']),
    desc:    findCol(nh, rh, ['摘要','描述','说明','备注','商品','交易对方','商户名称','description','对方户名','交易说明']),
    amount:  findCol(nh, rh, ['金额','交易金额','amount','发生额','金额(元)','金额（元）']),
    income:  findCol(nh, rh, ['收入','贷','转入','入账金额']),
    expense: findCol(nh, rh, ['支出','借','转出','出账金额']),
    type:    findCol(nh, rh, ['收/支','类型','交易类型','借贷标志','type']),
  };
}

function parseGenericRow(row, colMap) {
  const dateVal    = colMap.date    ? row[colMap.date]    : null;
  const descVal    = colMap.desc    ? row[colMap.desc]    : '';
  const amountVal  = colMap.amount  ? row[colMap.amount]  : null;
  const incomeVal  = colMap.income  ? row[colMap.income]  : null;
  const expenseVal = colMap.expense ? row[colMap.expense] : null;
  const typeVal    = colMap.type    ? row[colMap.type]    : null;

  if (!dateVal) return null;

  let amount = 0, isIncome = false;

  if (colMap.income && colMap.expense) {
    const inc = parseAmount(incomeVal), exp = parseAmount(expenseVal);
    if (inc > 0)      { amount = inc; isIncome = true; }
    else if (exp > 0) { amount = exp; isIncome = false; }
    else return null;
  } else if (amountVal != null && amountVal !== '') {
    amount = parseAmount(amountVal);
    if (!amount) return null;
    const raw  = norm(String(amountVal));
    const type = norm(String(typeVal || '')).toLowerCase();
    if (raw.startsWith('-') || type.includes('支出') || type === '支' || type === 'expense' || type === 'debit') isIncome = false;
    else if (type.includes('收入') || type === '收' || type === 'income' || type === 'credit') isIncome = true;
    else isIncome = !raw.startsWith('-');
  } else return null;

  const date = parseDate(dateVal);
  return { date, amount, description: norm(String(descVal)), isIncome };
}

// ─── Sheet → rows (skips header comment block) ───────────────────────────────

function sheetToRows(sheet) {
  // Read as raw 2D array first so we can find the real header row
  const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', dateNF: 'yyyy-mm-dd' });
  if (!raw.length) return [];

  // Find the row that contains date + amount keywords → that's the real header
  let headerIdx = -1;
  for (let i = 0; i < raw.length; i++) {
    const cells = raw[i].map(c => norm(String(c)));
    const joined = cells.join('|');
    // WeChat / Alipay specific header
    if (cells.some(c => c === '交易时间' || c === '交易创建时间') &&
        cells.some(c => c.includes('金额'))) {
      headerIdx = i;
      break;
    }
    // Generic: first row with 4+ filled cells that includes date-like and amount-like columns
    if (cells.filter(c => c.length > 0).length >= 4 &&
        (joined.includes('日期') || joined.includes('时间')) &&
        joined.includes('金额')) {
      headerIdx = i;
      break;
    }
  }

  // Fallback: first row with 4+ non-empty cells
  if (headerIdx === -1) {
    for (let i = 0; i < raw.length; i++) {
      if (raw[i].filter(c => String(c).trim()).length >= 4) {
        headerIdx = i;
        break;
      }
    }
  }

  if (headerIdx === -1) return [];

  const headers = raw[headerIdx].map(c => String(c || '').trim());
  return raw.slice(headerIdx + 1).map(rowArr => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = rowArr[i] ?? ''; });
    return obj;
  }).filter(row => Object.values(row).some(v => String(v).trim()));
}

// ─── Main ─────────────────────────────────────────────────────────────────────

function parseBuffer(buffer, filename) {
  let workbook;

  if (isZipBuffer(buffer) || isOleBuffer(buffer)) {
    workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true, raw: false, dateNF: 'yyyy-mm-dd' });
  } else {
    const raw   = decodeCsvBuffer(buffer);
    const clean = extractCsvData(raw);
    try {
      workbook = XLSX.read(clean, { type: 'string', raw: false, dateNF: 'yyyy-mm-dd' });
    } catch (_) {
      workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true, raw: false, dateNF: 'yyyy-mm-dd' });
    }
  }

  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows  = sheetToRows(sheet);
  if (!rows.length) return [];

  const rh     = Object.keys(rows[0]);
  const nh     = rh.map(norm);
  const isWC   = isWeChatFormat(nh);
  const isAP   = !isWC && isAlipayFormat(nh);
  const colMap = (!isWC && !isAP) ? buildGenericColMap(nh, rh) : null;

  const results = [];
  for (const row of rows) {
    let p = null;
    if (isWC)      p = parseWeChatRow(row, nh, rh);
    else if (isAP) p = parseAlipayRow(row, nh, rh);
    else           p = parseGenericRow(row, colMap);
    if (p && p.amount > 0 && p.date && p.date.length >= 8) results.push(p);
  }
  return results;
}

module.exports = { parseBuffer, decodeCsvBuffer, extractCsvData };
