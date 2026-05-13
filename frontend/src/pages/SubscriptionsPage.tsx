import { useEffect, useState, useCallback } from 'react'
import { api } from '../api'
import type { Subscription } from '../api'

const CATEGORIES = ['娱乐', '音乐', '视频', '办公', '云存储', '游戏', '新闻', '工具', '学习', '其他']

const CYCLE_ICONS: Record<string, string> = { monthly: '📅', yearly: '🗓', weekly: '📆' }
const CYCLE_LABEL: Record<string, string> = { monthly: '每月', yearly: '每年', weekly: '每周' }

interface FormData {
  name: string; amount: string; currency: string;
  billing_cycle: 'monthly' | 'yearly' | 'weekly';
  next_billing_date: string; category: string; is_active: boolean;
}
const empty = (): FormData => ({
  name: '', amount: '', currency: 'CNY', billing_cycle: 'monthly',
  next_billing_date: new Date().toISOString().split('T')[0], category: '娱乐', is_active: true,
})

export default function SubscriptionsPage() {
  const [subs, setSubs] = useState<Subscription[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<false | 'add' | 'edit'>(false)
  const [form, setForm] = useState<FormData>(empty())
  const [editId, setEditId] = useState<number | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    api.subscriptions.list().then(setSubs).finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const openAdd = () => { setForm(empty()); setModal('add') }
  const openEdit = (s: Subscription) => {
    setForm({ name: s.name, amount: String(s.amount), currency: s.currency, billing_cycle: s.billing_cycle, next_billing_date: s.next_billing_date, category: s.category, is_active: s.is_active })
    setEditId(s.id); setModal('edit')
  }
  const handleSubmit = async () => {
    if (!form.name || !form.amount || !form.next_billing_date) return
    const payload = { ...form, amount: Number(form.amount) }
    if (modal === 'add') await api.subscriptions.create(payload)
    else if (modal === 'edit' && editId) await api.subscriptions.update(editId, payload)
    setModal(false); load()
  }
  const handleDelete = async (id: number) => {
    if (!confirm('确认删除这个订阅？')) return
    await api.subscriptions.delete(id); load()
  }
  const toggleActive = async (s: Subscription) => {
    await api.subscriptions.update(s.id, { ...s, is_active: !s.is_active }); load()
  }

  const active = subs.filter(s => s.is_active)
  const inactive = subs.filter(s => !s.is_active)
  const monthlyTotal = active.reduce((sum, s) => {
    if (s.billing_cycle === 'monthly') return sum + s.amount
    if (s.billing_cycle === 'yearly') return sum + s.amount / 12
    if (s.billing_cycle === 'weekly') return sum + s.amount * 4.33
    return sum
  }, 0)

  const getDaysLeft = (dateStr: string) =>
    Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000)

  const getStatusBadge = (s: Subscription) => {
    if (!s.is_active) return <span className="badge badge-neutral">已暂停</span>
    const days = getDaysLeft(s.next_billing_date)
    if (days <= 0) return <span className="badge badge-danger">今日扣费</span>
    if (days <= 3) return <span className="badge badge-warning">{days}天后</span>
    return <span className="badge badge-success">{days}天后</span>
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">订阅管理</h1>
        <button className="btn btn-primary" onClick={openAdd}>+ 新增订阅</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 14, marginBottom: 20 }}>
        <div className="stat-card accent">
          <div className="stat-label">活跃订阅</div>
          <div className="stat-value" style={{ color: 'var(--accent)' }}>{active.length}</div>
          <div className="stat-sub" style={{ color: 'rgba(52,212,138,0.6)' }}>项服务</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">月均费用</div>
          <div className="stat-value">¥{monthlyTotal.toFixed(2)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">年均费用</div>
          <div className="stat-value">¥{(monthlyTotal * 12).toFixed(2)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">已暂停</div>
          <div className="stat-value" style={{ color: 'var(--text-muted)' }}>{inactive.length}</div>
          <div className="stat-sub">项服务</div>
        </div>
      </div>

      {loading
        ? <p style={{ color: 'var(--text-muted)' }}>加载中...</p>
        : (
          <div className="section-card">
            <div className="section-header">
              <div className="section-title">所有订阅</div>
              <span className="section-count">{subs.length} 项</span>
            </div>
            {subs.length === 0
              ? <p className="empty-state">暂无订阅，点击「新增订阅」添加第一项</p>
              : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>服务</th>
                        <th>周期</th>
                        <th>下次扣费</th>
                        <th>金额</th>
                        <th>状态</th>
                        <th>启用</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subs.map(s => (
                        <tr key={s.id} style={{ opacity: s.is_active ? 1 : 0.5 }}>
                          <td>
                            <div className="cell-entity">
                              <div className="entity-icon" style={{ fontSize: '1.2rem' }}>
                                {s.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="entity-name">{s.name}</div>
                                <div className="entity-sub">{s.category}</div>
                              </div>
                            </div>
                          </td>
                          <td style={{ color: 'var(--text-dim)' }}>
                            {CYCLE_ICONS[s.billing_cycle]} {CYCLE_LABEL[s.billing_cycle]}
                          </td>
                          <td style={{ color: 'var(--text-dim)' }}>{s.next_billing_date}</td>
                          <td style={{ fontWeight: 700 }}>
                            {s.currency === 'CNY' ? '¥' : s.currency + ' '}{s.amount}
                          </td>
                          <td>{getStatusBadge(s)}</td>
                          <td>
                            <label className="toggle">
                              <input type="checkbox" checked={s.is_active} onChange={() => toggleActive(s)} />
                              <span className="toggle-slider" />
                            </label>
                          </td>
                          <td>
                            <button className="icon-btn" onClick={() => openEdit(s)} title="编辑">✎</button>
                            <button className="icon-btn" onClick={() => handleDelete(s.id)} style={{ color: 'var(--danger)', marginLeft: 2 }} title="删除">✕</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </div>
        )}

      {modal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(false)}>
          <div className="modal">
            <div className="modal-title">{modal === 'add' ? '新增订阅' : '编辑订阅'}</div>
            <div className="form-group">
              <label className="form-label">订阅名称</label>
              <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="例：Netflix" autoFocus />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">金额</label>
                <input className="form-input" type="number" min="0" step="0.01" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00" />
              </div>
              <div className="form-group">
                <label className="form-label">货币</label>
                <select className="form-select" value={form.currency} onChange={e => setForm(f => ({ ...f, currency: e.target.value }))}>
                  {['CNY', 'USD', 'EUR', 'SGD', 'HKD'].map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">扣费周期</label>
                <select className="form-select" value={form.billing_cycle} onChange={e => setForm(f => ({ ...f, billing_cycle: e.target.value as FormData['billing_cycle'] }))}>
                  <option value="monthly">每月</option>
                  <option value="yearly">每年</option>
                  <option value="weekly">每周</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">下次扣费日</label>
                <input className="form-input" type="date" value={form.next_billing_date} onChange={e => setForm(f => ({ ...f, next_billing_date: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">分类</label>
              <select className="form-select" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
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
