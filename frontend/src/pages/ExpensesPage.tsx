import { useEffect, useState, useCallback } from 'react'
import { api } from '../api'
import type { ExpenseRecord } from '../api'

const CATEGORIES = ['餐饮', '购物', '交通', '住房', '娱乐', '医疗', '教育', '旅行', '数码', '服装', '其他']

const ICONS: Record<string, string> = {
  餐饮: '🍜', 购物: '🛍', 交通: '🚇', 住房: '🏠', 娱乐: '🎮',
  医疗: '💊', 教育: '📚', 旅行: '✈️', 数码: '💻', 服装: '👕', 其他: '📦',
}

const fmt = (n: number) => `¥${n.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`

interface FormData { amount: string; category: string; description: string; date: string }
const empty = (): FormData => ({
  amount: '', category: '餐饮', description: '',
  date: new Date().toISOString().split('T')[0],
})

export default function ExpensesPage() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [records, setRecords] = useState<ExpenseRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<false | 'add' | 'edit'>(false)
  const [form, setForm] = useState<FormData>(empty())
  const [editId, setEditId] = useState<number | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    api.expenses.list(year, month).then(setRecords).finally(() => setLoading(false))
  }, [year, month])

  useEffect(() => { load() }, [load])

  const prevMonth = () => { if (month === 1) { setYear(y => y - 1); setMonth(12) } else setMonth(m => m - 1) }
  const nextMonth = () => { if (month === 12) { setYear(y => y + 1); setMonth(1) } else setMonth(m => m + 1) }

  const openAdd = () => { setForm(empty()); setModal('add') }
  const openEdit = (r: ExpenseRecord) => {
    setForm({ amount: String(r.amount), category: r.category, description: r.description, date: r.date })
    setEditId(r.id); setModal('edit')
  }
  const handleSubmit = async () => {
    if (!form.amount || !form.date) return
    const payload = { amount: Number(form.amount), category: form.category, description: form.description, date: form.date }
    if (modal === 'add') await api.expenses.create(payload)
    else if (modal === 'edit' && editId) await api.expenses.update(editId, payload)
    setModal(false); load()
  }
  const handleDelete = async (id: number) => {
    if (!confirm('确认删除这条支出记录？')) return
    await api.expenses.delete(id); load()
  }

  const total = records.reduce((s, r) => s + r.amount, 0)

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">支出</h1>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div className="month-picker">
            <button onClick={prevMonth}>‹</button>
            <span>{year}年{String(month).padStart(2, '0')}月</span>
            <button onClick={nextMonth}>›</button>
          </div>
          <button className="btn btn-primary" onClick={openAdd}>+ 新增支出</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14, marginBottom: 20 }}>
        <div className="stat-card" style={{ borderColor: 'rgba(241,107,107,0.2)' }}>
          <div className="stat-label">本月支出合计</div>
          <div className="stat-value" style={{ color: 'var(--danger)' }}>{fmt(total)}</div>
          <div className="stat-sub">{records.length} 笔记录</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">平均每笔</div>
          <div className="stat-value">{records.length > 0 ? fmt(total / records.length) : '—'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">最大单笔</div>
          <div className="stat-value">
            {records.length > 0 ? fmt(Math.max(...records.map(r => r.amount))) : '—'}
          </div>
        </div>
      </div>

      <div className="section-card">
        <div className="section-header">
          <div className="section-title">支出明细</div>
          <span className="section-count">{records.length} 条</span>
        </div>
        {loading
          ? <p style={{ color: 'var(--text-muted)', padding: '12px 0' }}>加载中...</p>
          : records.length === 0
            ? <p className="empty-state">暂无支出记录，点击「新增支出」添加第一笔</p>
            : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>支出类别</th><th>日期</th><th>描述</th><th>金额</th><th>操作</th></tr>
                  </thead>
                  <tbody>
                    {records.map(r => (
                      <tr key={r.id}>
                        <td>
                          <div className="cell-entity">
                            <div className="entity-icon">{ICONS[r.category] ?? '📦'}</div>
                            <div>
                              <div className="entity-name">{r.category}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ color: 'var(--text-dim)' }}>{r.date}</td>
                        <td style={{ color: 'var(--text-muted)' }}>{r.description || '—'}</td>
                        <td><span className="amount-expense">{fmt(r.amount)}</span></td>
                        <td>
                          <button className="icon-btn" onClick={() => openEdit(r)} title="编辑">✎</button>
                          <button className="icon-btn" onClick={() => handleDelete(r.id)} style={{ color: 'var(--danger)', marginLeft: 2 }} title="删除">✕</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </div>

      {modal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(false)}>
          <div className="modal">
            <div className="modal-title">{modal === 'add' ? '新增支出' : '编辑支出'}</div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">金额 (¥)</label>
                <input className="form-input" type="number" min="0" step="0.01" value={form.amount}
                  onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00" autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">日期</label>
                <input className="form-input" type="date" value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">分类</label>
              <select className="form-select" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">描述（可选）</label>
              <input className="form-input" value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="例：午餐" />
            </div>
            <div className="form-actions">
              <button className="btn btn-ghost" onClick={() => setModal(false)}>取消</button>
              <button className="btn btn-primary" onClick={handleSubmit}>保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
