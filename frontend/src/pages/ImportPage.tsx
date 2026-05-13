import { useState, useRef, useCallback } from 'react'

interface DebugInfo {
  filename: string; ext: string; isZip: boolean; isOle: boolean; bom: string;
  csvPreview: string | null; sheetHeaders: string[] | null;
  firstRows: Record<string, string>[] | null; error: string | null;
}

const INCOME_CATEGORIES = ['工资', '奖金', '兼职', '投资', '理财', '红包', '报销', '其他']
const EXPENSE_CATEGORIES = ['餐饮', '购物', '交通', '住房', '娱乐', '医疗', '教育', '旅行', '数码', '服装', '其他']

interface PreviewRecord {
  _id: number
  date: string
  amount: number
  description: string
  type: 'income' | 'expense'
  category: string
  selected: boolean
}

interface PreviewResult {
  total: number
  incomeCount: number
  expenseCount: number
  records: PreviewRecord[]
}

type Step = 'upload' | 'preview' | 'done'

interface DoneResult { incomeAdded: number; expenseAdded: number; total: number }

const fmt = (n: number) => `¥${n.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`

export default function ImportPage() {
  const [step, setStep] = useState<Step>('upload')
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<PreviewResult | null>(null)
  const [records, setRecords] = useState<PreviewRecord[]>([])
  const [done, setDone] = useState<DoneResult | null>(null)
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all')
  const [debugInfo, setDebugInfo] = useState<DebugInfo | null>(null)
  const [showDebug, setShowDebug] = useState(false)
  const debugFileRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const runDiagnose = async (file: File) => {
    const form = new FormData()
    form.append('file', file)
    try {
      const res = await fetch('/api/import/debug', { method: 'POST', body: form })
      const d: DebugInfo = await res.json()
      setDebugInfo(d)
      setShowDebug(true)
    } catch (e) {
      alert('诊断失败: ' + String(e))
    }
  }

  const uploadFile = async (file: File) => {
    setError('')
    setLoading(true)
    const form = new FormData()
    form.append('file', file)
    try {
      const res = await fetch('/api/import/preview', { method: 'POST', body: form })
      if (!res.ok) {
        const e = await res.json()
        throw new Error(e.error || 'Upload failed')
      }
      const data: PreviewResult = await res.json()
      setPreview(data)
      setRecords(data.records)
      setStep('preview')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) uploadFile(file)
    e.target.value = ''
  }

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) uploadFile(file)
  }, [])

  const updateRecord = (id: number, patch: Partial<PreviewRecord>) => {
    setRecords(rs => rs.map(r => r._id === id ? { ...r, ...patch } : r))
  }

  const toggleAll = (checked: boolean) => {
    setRecords(rs => rs.map(r => ({ ...r, selected: checked })))
  }

  const handleConfirm = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/import/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records }),
      })
      if (!res.ok) throw new Error('Import failed')
      const result: DoneResult = await res.json()
      setDone(result)
      setStep('done')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Import failed')
    } finally {
      setLoading(false)
    }
  }

  const reset = () => {
    setStep('upload')
    setPreview(null)
    setRecords([])
    setDone(null)
    setError('')
    setFilter('all')
    setDebugInfo(null)
    setShowDebug(false)
  }

  const visible = records.filter(r => filter === 'all' || r.type === filter)
  const selectedCount = records.filter(r => r.selected).length
  const selectedIncome = records.filter(r => r.selected && r.type === 'income').reduce((s, r) => s + r.amount, 0)
  const selectedExpense = records.filter(r => r.selected && r.type === 'expense').reduce((s, r) => s + r.amount, 0)

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">导入账单</h1>
        {step !== 'upload' && (
          <button className="btn btn-ghost" onClick={reset}>← 重新上传</button>
        )}
      </div>

      {/* ── Format Guide ── */}
      {step === 'upload' && (
        <div className="section-card" style={{ marginBottom: 20 }}>
          <div className="section-title" style={{ marginBottom: 14 }}>支持的文件格式</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            {[
              { icon: '💬', name: '微信账单', desc: 'CSV 格式，钱包→账单→下载' },
              { icon: '🔵', name: '支付宝账单', desc: 'CSV 格式，账单→下载账单' },
              { icon: '📊', name: '通用格式', desc: 'CSV / Excel，需含日期、金额列' },
            ].map(f => (
              <div key={f.name} style={{ background: 'var(--surface3)', borderRadius: 12, padding: '14px 16px', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: '1.4rem', marginBottom: 6 }}>{f.icon}</div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', marginBottom: 4 }}>{f.name}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Upload Zone ── */}
      {step === 'upload' && (
        <div
          className="section-card"
          style={{
            border: `2px dashed ${dragging ? 'var(--accent)' : 'var(--border-strong)'}`,
            background: dragging ? 'var(--accent-dim)' : 'var(--surface2)',
            textAlign: 'center', padding: '56px 32px', cursor: 'pointer',
            transition: 'all 0.15s',
          }}
          onClick={() => fileRef.current?.click()}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" style={{ display: 'none' }} onChange={onFileChange} />
          {loading
            ? (
              <div>
                <div style={{ fontSize: '2rem', marginBottom: 12 }}>⏳</div>
                <div style={{ color: 'var(--text-muted)' }}>正在解析文件...</div>
              </div>
            )
            : (
              <div>
                <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>📂</div>
                <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 8 }}>
                  拖拽文件到此处，或点击选择文件
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  支持 .csv · .xlsx · .xls，最大 20MB
                </div>
              </div>
            )}
        </div>
      )}

      {error && (
        <div style={{ background: 'var(--danger-dim)', border: '1px solid rgba(241,107,107,0.3)', borderRadius: 10, padding: '12px 16px', marginTop: 12, color: 'var(--danger)', fontSize: '0.875rem' }}>
          ⚠️ {error}
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(241,107,107,0.2)' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>导入失败？试试 </span>
            <button
              onClick={() => debugFileRef.current?.click()}
              style={{ background: 'none', border: '1px solid rgba(241,107,107,0.4)', borderRadius: 6, padding: '3px 10px', color: 'var(--danger)', cursor: 'pointer', fontSize: '0.8rem' }}
            >
              🔍 文件诊断
            </button>
            <input ref={debugFileRef} type="file" accept=".csv,.xlsx,.xls" style={{ display: 'none' }}
              onChange={e => { const f = e.target.files?.[0]; if (f) runDiagnose(f); e.target.value = '' }} />
          </div>
        </div>
      )}

      {/* ── Debug panel ── */}
      {showDebug && debugInfo && (
        <div style={{ background: 'var(--surface2)', border: '1px solid var(--border-strong)', borderRadius: 12, padding: 20, marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
            <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>🔍 文件诊断结果</span>
            <button className="icon-btn" onClick={() => setShowDebug(false)}>✕</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 14 }}>
            {[
              ['文件名', debugInfo.filename],
              ['扩展名', debugInfo.ext],
              ['格式', debugInfo.isZip ? 'Excel (ZIP)' : debugInfo.isOle ? 'Excel (OLE)' : 'CSV/文本'],
              ['编码头 (BOM)', debugInfo.bom],
              ['解析错误', debugInfo.error || '无'],
            ].map(([k, v]) => (
              <div key={k} style={{ background: 'var(--surface3)', borderRadius: 8, padding: '10px 12px' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 3 }}>{k}</div>
                <div style={{ fontSize: '0.82rem', wordBreak: 'break-all', color: v === '无' ? 'var(--accent)' : v?.includes('错误') ? 'var(--danger)' : 'var(--text)' }}>{v}</div>
              </div>
            ))}
          </div>
          {debugInfo.sheetHeaders && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 6 }}>识别到的列名：</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {debugInfo.sheetHeaders.map(h => (
                  <span key={h} style={{ background: 'var(--primary-dim)', color: 'var(--primary)', border: '1px solid rgba(91,138,240,0.2)', borderRadius: 6, padding: '2px 8px', fontSize: '0.78rem' }}>{h}</span>
                ))}
              </div>
            </div>
          )}
          {debugInfo.csvPreview && (
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 6 }}>CSV 前5行内容：</div>
              <pre style={{ background: 'var(--bg)', borderRadius: 8, padding: 12, fontSize: '0.75rem', color: 'var(--text-dim)', overflow: 'auto', maxHeight: 140, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                {debugInfo.csvPreview}
              </pre>
            </div>
          )}
          <div style={{ marginTop: 12, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            请把以上诊断信息截图发给开发者，以便修复解析问题。
          </div>
        </div>
      )}

      {/* ── Preview Step ── */}
      {step === 'preview' && preview && (
        <>
          {/* Summary bar */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 14, marginBottom: 20 }}>
            <div className="stat-card">
              <div className="stat-label">解析记录</div>
              <div className="stat-value">{preview.total}</div>
              <div className="stat-sub">已选 {selectedCount} 条</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">收入记录</div>
              <div className="stat-value" style={{ color: 'var(--accent)' }}>{preview.incomeCount}</div>
              <div className="stat-sub">已选金额 {fmt(selectedIncome)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">支出记录</div>
              <div className="stat-value" style={{ color: 'var(--danger)' }}>{preview.expenseCount}</div>
              <div className="stat-sub">已选金额 {fmt(selectedExpense)}</div>
            </div>
            <div className="stat-card accent">
              <div className="stat-label">待导入</div>
              <div className="stat-value" style={{ color: 'var(--accent)' }}>{selectedCount}</div>
              <div className="stat-sub" style={{ color: 'rgba(52,212,138,0.6)' }}>条记录</div>
            </div>
          </div>

          <div className="section-card">
            <div className="section-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="section-title">预览 &amp; 修改</div>
                {/* Filter tabs */}
                <div style={{ display: 'flex', background: 'var(--surface3)', borderRadius: 8, padding: 3 }}>
                  {(['all', 'income', 'expense'] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => setFilter(f)}
                      style={{
                        padding: '4px 12px', borderRadius: 6, border: 'none', cursor: 'pointer',
                        fontSize: '0.78rem', fontWeight: 600, transition: 'all 0.1s',
                        background: filter === f ? 'var(--surface2)' : 'transparent',
                        color: filter === f ? 'var(--text)' : 'var(--text-muted)',
                      }}
                    >
                      {f === 'all' ? '全部' : f === 'income' ? '收入' : '支出'}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => toggleAll(true)}>全选</button>
                <button className="btn btn-ghost btn-sm" onClick={() => toggleAll(false)}>全不选</button>
                <button
                  className="btn btn-primary"
                  onClick={handleConfirm}
                  disabled={loading || selectedCount === 0}
                  style={{ opacity: selectedCount === 0 ? 0.5 : 1 }}
                >
                  {loading ? '导入中...' : `确认导入 ${selectedCount} 条`}
                </button>
              </div>
            </div>

            <div className="table-wrap" style={{ maxHeight: 520, overflowY: 'auto' }}>
              <table>
                <thead style={{ position: 'sticky', top: 0, background: 'var(--surface2)', zIndex: 1 }}>
                  <tr>
                    <th style={{ width: 40 }}>
                      <input
                        type="checkbox"
                        checked={records.length > 0 && records.every(r => r.selected)}
                        onChange={e => toggleAll(e.target.checked)}
                        style={{ cursor: 'pointer' }}
                      />
                    </th>
                    <th>日期</th>
                    <th>描述</th>
                    <th>类型</th>
                    <th>分类</th>
                    <th>金额</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(r => (
                    <tr key={r._id} style={{ opacity: r.selected ? 1 : 0.4 }}>
                      <td>
                        <input
                          type="checkbox"
                          checked={r.selected}
                          onChange={e => updateRecord(r._id, { selected: e.target.checked })}
                          style={{ cursor: 'pointer' }}
                        />
                      </td>
                      <td style={{ color: 'var(--text-dim)', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{r.date}</td>
                      <td>
                        <input
                          className="form-input"
                          value={r.description}
                          onChange={e => updateRecord(r._id, { description: e.target.value })}
                          style={{ padding: '4px 8px', fontSize: '0.82rem', minWidth: 160 }}
                        />
                      </td>
                      <td>
                        <select
                          className="form-select"
                          value={r.type}
                          onChange={e => {
                            const t = e.target.value as 'income' | 'expense'
                            updateRecord(r._id, { type: t, category: t === 'income' ? '工资' : '其他' })
                          }}
                          style={{ padding: '4px 8px', fontSize: '0.82rem' }}
                        >
                          <option value="income">收入</option>
                          <option value="expense">支出</option>
                        </select>
                      </td>
                      <td>
                        <select
                          className="form-select"
                          value={r.category}
                          onChange={e => updateRecord(r._id, { category: e.target.value })}
                          style={{ padding: '4px 8px', fontSize: '0.82rem' }}
                        >
                          {(r.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map(c => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <span className={r.type === 'income' ? 'amount-income' : 'amount-expense'}>
                          {fmt(r.amount)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ── Done Step ── */}
      {step === 'done' && done && (
        <div className="section-card" style={{ textAlign: 'center', padding: '64px 32px' }}>
          <div style={{ fontSize: '3rem', marginBottom: 16 }}>✅</div>
          <div style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: 8, letterSpacing: '-0.02em' }}>
            导入成功！
          </div>
          <div style={{ color: 'var(--text-muted)', marginBottom: 32, fontSize: '0.9rem' }}>
            共导入 {done.total} 条记录
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginBottom: 36 }}>
            <div style={{ background: 'var(--accent-dim)', border: '1px solid rgba(52,212,138,0.2)', borderRadius: 12, padding: '16px 24px', minWidth: 140 }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: 4 }}>收入记录</div>
              <div style={{ color: 'var(--accent)', fontSize: '1.5rem', fontWeight: 800 }}>{done.incomeAdded}</div>
            </div>
            <div style={{ background: 'var(--danger-dim)', border: '1px solid rgba(241,107,107,0.2)', borderRadius: 12, padding: '16px 24px', minWidth: 140 }}>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: 4 }}>支出记录</div>
              <div style={{ color: 'var(--danger)', fontSize: '1.5rem', fontWeight: 800 }}>{done.expenseAdded}</div>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
            <button className="btn btn-ghost" onClick={reset}>继续导入</button>
          </div>
        </div>
      )}
    </div>
  )
}
