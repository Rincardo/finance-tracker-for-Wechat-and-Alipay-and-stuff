import { useState } from 'react'
import Dashboard from './pages/Dashboard'
import IncomePage from './pages/IncomePage'
import ExpensesPage from './pages/ExpensesPage'
import SubscriptionsPage from './pages/SubscriptionsPage'
import ImportPage from './pages/ImportPage'

type Page = 'dashboard' | 'income' | 'expenses' | 'subscriptions' | 'import'

const NAV: { id: Page; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '⊞' },
  { id: 'income', label: '收入', icon: '↑' },
  { id: 'expenses', label: '支出', icon: '↓' },
  { id: 'subscriptions', label: '订阅', icon: '⟳' },
  { id: 'import', label: '导入账单', icon: '⤵' },
]

export default function App() {
  const [page, setPage] = useState<Page>('dashboard')

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">₣</div>
          FinTracker
        </div>
        <nav>
          {NAV.map(n => (
            <button
              key={n.id}
              className={`nav-item${page === n.id ? ' active' : ''}`}
              onClick={() => setPage(n.id)}
            >
              <span className="nav-icon">{n.icon}</span>
              {n.label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="main">
        {page === 'dashboard' && <Dashboard />}
        {page === 'income' && <IncomePage />}
        {page === 'expenses' && <ExpensesPage />}
        {page === 'subscriptions' && <SubscriptionsPage />}
        {page === 'import' && <ImportPage />}
      </main>
    </div>
  )
}
