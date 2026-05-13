import { useEffect, useState, useCallback } from 'react'
import { api } from '../api'
import type { DashboardSummary } from '../api'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts'

const COLORS = ['#34d48a', '#5b8af0', '#f5b342', '#f16b6b', '#a78bfa', '#06b6d4', '#fb923c']

const fmt = (n: number) =>
  `¥${n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

const CATEGORY_ICONS: Record<string, string> = {
  餐饮: '🍜', 购物: '🛍', 交通: '🚇', 住房: '🏠', 娱乐: '🎮',
  医疗: '💊', 教育: '📚', 旅行: '✈️', 数码: '💻', 服装: '👕',
  工资: '💼', 奖金: '🎁', 兼职: '💡', 投资: '📈', 理财: '🏦',
  Other: '📦', 其他: '📦',
}

export default function Dashboard() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [data, setData] = useState<DashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    setLoading(true)
    api.dashboard(year, month).then(setData).finally(() => setLoading(false))
  }, [year, month])

  useEffect(() => { load() }, [load])

  const prevMonth = () => {
    if (month === 1) { setYear(y => y - 1); setMonth(12) }
    else setMonth(m => m - 1)
  }
  const nextMonth = () => {
    if (month === 12) { setYear(y => y + 1); setMonth(1) }
    else setMonth(m => m + 1)
  }

  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth() + 1

  return (
    <div>
      {/* ── Hero Banner ── */}
      <div className="hero-banner">
        <div className="hero-date">
          <div className="hero-weekday">{WEEKDAYS[now.getDay()]}</div>
          <div className="hero-day">{now.getDate()}</div>
          <div className="hero-month">{MONTHS[now.getMonth()]} {now.getFullYear()}</div>
        </div>

        <div className="hero-center">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 4 }}>
            <div className="month-picker">
              <button onClick={prevMonth}>‹</button>
              <span>{year}年{String(month).padStart(2, '0')}月</span>
              <button onClick={nextMonth}>›</button>
            </div>
            {isCurrentMonth && (
              <span className="hero-tag">本月</span>
            )}
          </div>
          {data && (
            <div className="hero-balance-label">净结余</div>
          )}
          {data && (
            <div
              className="hero-balance-value"
              style={{ color: data.balance >= 0 ? 'var(--accent)' : 'var(--danger)' }}
            >
              {fmt(data.balance)}
            </div>
          )}
          {data && (
            <div className="hero-balance-sub">
              收入 {fmt(data.totalIncome)} · 支出 {fmt(data.totalExpenses)}
            </div>
          )}
        </div>

        <div className="hero-right">
          {data && (
            <>
              <span className="hero-tag">
                ⟳ {data.activeSubscriptionCount} 项订阅
              </span>
              <div className="hero-sub-count" style={{ textAlign: 'right' }}>
                订阅月费 {fmt(data.monthlySubCost)}
              </div>
            </>
          )}
        </div>
      </div>

      {loading && <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>加载中...</p>}

      {data && (
        <>
          {/* ── Stat Cards ── */}
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-label">本月收入</div>
              <div className="stat-value" style={{ color: 'var(--accent)' }}>{fmt(data.totalIncome)}</div>
              <div className="stat-sub">
                {data.incomeByCategory[0]?.category
                  ? `主要来源: ${data.incomeByCategory[0].category}`
                  : '暂无收入'}
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-label">本月支出</div>
              <div className="stat-value" style={{ color: 'var(--danger)' }}>{fmt(data.totalExpenses)}</div>
              <div className="stat-sub">
                {data.expenseByCategory[0]?.category
                  ? `最多: ${data.expenseByCategory[0].category}`
                  : '暂无支出'}
              </div>
            </div>

            <div className="stat-card accent">
              <div className="stat-label">净结余</div>
              <div
                className="stat-value"
                style={{ color: data.balance >= 0 ? 'var(--accent)' : 'var(--danger)' }}
              >
                {fmt(data.balance)}
              </div>
              <div className="stat-sub" style={{ color: 'rgba(52,212,138,0.6)' }}>
                {data.balance >= 0 ? '本月盈余' : '本月亏损'}
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-label">活跃订阅</div>
              <div className="stat-value" style={{ color: 'var(--primary)' }}>
                {data.activeSubscriptionCount}
                <span style={{ fontSize: '0.9rem', fontWeight: 400, color: 'var(--text-muted)', marginLeft: 4 }}>项</span>
              </div>
              <div className="stat-sub">月均 {fmt(data.monthlySubCost)}</div>
            </div>
          </div>

          {/* ── Charts ── */}
          <div className="charts-grid">
            <div className="chart-card">
              <div className="chart-title">近6个月收支趋势</div>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={data.trend} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gi" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#34d48a" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#34d48a" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="ge" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f16b6b" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#f16b6b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#5a6a85' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#5a6a85' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ background: '#1c2438', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, fontSize: 12 }}
                    formatter={(v: number) => fmt(v)}
                  />
                  <Area type="monotone" dataKey="income" name="收入" stroke="#34d48a" fill="url(#gi)" strokeWidth={2} dot={false} />
                  <Area type="monotone" dataKey="expenses" name="支出" stroke="#f16b6b" fill="url(#ge)" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <div className="chart-title">支出分类</div>
              {data.expenseByCategory.length === 0
                ? <p className="empty-state" style={{ padding: '24px' }}>暂无支出数据</p>
                : (
                  <>
                    <ResponsiveContainer width="100%" height={140}>
                      <PieChart>
                        <Pie
                          data={data.expenseByCategory}
                          dataKey="total" nameKey="category"
                          cx="50%" cy="50%"
                          innerRadius={38} outerRadius={62}
                          strokeWidth={2} stroke="var(--surface2)"
                        >
                          {data.expenseByCategory.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ background: '#1c2438', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, fontSize: 12 }}
                          formatter={(v: number) => fmt(v)}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                      {data.expenseByCategory.slice(0, 3).map((c, i) => (
                        <div key={c.category} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <div style={{ width: 8, height: 8, borderRadius: 2, background: COLORS[i] }} />
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>{c.category}</span>
                          </div>
                          <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{fmt(c.total)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )
              }
            </div>
          </div>

          {/* ── Upcoming Subscriptions ── */}
          {data.upcomingSubscriptions.length > 0 && (
            <div className="section-card">
              <div className="section-header">
                <div className="section-title">即将扣费</div>
                <span className="section-count">{data.upcomingSubscriptions.length} 项</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>订阅服务</th>
                      <th>周期</th>
                      <th>下次扣费</th>
                      <th>金额</th>
                      <th>状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.upcomingSubscriptions.map(s => {
                      const daysLeft = Math.ceil(
                        (new Date(s.next_billing_date).getTime() - Date.now()) / 86400000
                      )
                      return (
                        <tr key={s.id}>
                          <td>
                            <div className="cell-entity">
                              <div className="entity-icon">
                                {s.name.charAt(0)}
                              </div>
                              <div>
                                <div className="entity-name">{s.name}</div>
                                <div className="entity-sub">{s.category}</div>
                              </div>
                            </div>
                          </td>
                          <td style={{ color: 'var(--text-dim)' }}>
                            {s.billing_cycle === 'monthly' ? '每月' : s.billing_cycle === 'yearly' ? '每年' : '每周'}
                          </td>
                          <td style={{ color: 'var(--text-dim)' }}>{s.next_billing_date}</td>
                          <td style={{ fontWeight: 700 }}>
                            {s.currency === 'CNY' ? '¥' : s.currency + ' '}{s.amount}
                          </td>
                          <td>
                            <span className={`badge ${daysLeft <= 3 ? 'badge-warning' : daysLeft <= 7 ? 'badge-neutral' : 'badge-success'}`}>
                              {daysLeft <= 0 ? '今日扣费' : `${daysLeft}天后`}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── Expense breakdown ── */}
          {data.expenseByCategory.length > 0 && (
            <div className="section-card">
              <div className="section-header">
                <div className="section-title">支出明细</div>
                <span className="section-count">{data.expenseByCategory.length} 分类</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>分类</th><th>占比</th><th>金额</th></tr>
                  </thead>
                  <tbody>
                    {data.expenseByCategory.map((c, i) => {
                      const pct = data.totalExpenses > 0
                        ? Math.round((c.total / data.totalExpenses) * 100)
                        : 0
                      return (
                        <tr key={c.category}>
                          <td>
                            <div className="cell-entity">
                              <div className="entity-icon">
                                {CATEGORY_ICONS[c.category] ?? '📦'}
                              </div>
                              <div className="entity-name">{c.category}</div>
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div style={{ flex: 1, height: 5, background: 'var(--surface3)', borderRadius: 3, overflow: 'hidden' }}>
                                <div style={{ width: `${pct}%`, height: '100%', background: COLORS[i % COLORS.length], borderRadius: 3 }} />
                              </div>
                              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', minWidth: 28 }}>{pct}%</span>
                            </div>
                          </td>
                          <td style={{ fontWeight: 700 }}>{fmt(c.total)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
