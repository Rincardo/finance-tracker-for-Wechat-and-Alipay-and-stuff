const BASE = (import.meta.env.VITE_API_URL ?? '') + '/api';

export interface IncomeRecord {
  id: number;
  amount: number;
  category: string;
  description: string;
  date: string;
  created_at: string;
}

export interface ExpenseRecord {
  id: number;
  amount: number;
  category: string;
  description: string;
  date: string;
  created_at: string;
}

export interface Subscription {
  id: number;
  name: string;
  amount: number;
  currency: string;
  billing_cycle: 'monthly' | 'yearly' | 'weekly';
  next_billing_date: string;
  category: string;
  is_active: boolean;
  created_at: string;
}

export interface DashboardSummary {
  totalIncome: number;
  totalExpenses: number;
  balance: number;
  monthlySubCost: number;
  activeSubscriptionCount: number;
  expenseByCategory: { category: string; total: number }[];
  incomeByCategory: { category: string; total: number }[];
  trend: { month: string; income: number; expenses: number }[];
  upcomingSubscriptions: Subscription[];
}

async function req<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export const api = {
  dashboard: (year: number, month: number) =>
    req<DashboardSummary>(`${BASE}/dashboard/summary?year=${year}&month=${month}`),

  income: {
    list: (year?: number, month?: number) =>
      req<IncomeRecord[]>(`${BASE}/income${year && month ? `?year=${year}&month=${month}` : ''}`),
    create: (data: Omit<IncomeRecord, 'id' | 'created_at'>) =>
      req<{ id: number }>(`${BASE}/income`, { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: Omit<IncomeRecord, 'id' | 'created_at'>) =>
      req(`${BASE}/income/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) =>
      req(`${BASE}/income/${id}`, { method: 'DELETE' }),
  },

  expenses: {
    list: (year?: number, month?: number) =>
      req<ExpenseRecord[]>(`${BASE}/expenses${year && month ? `?year=${year}&month=${month}` : ''}`),
    create: (data: Omit<ExpenseRecord, 'id' | 'created_at'>) =>
      req<{ id: number }>(`${BASE}/expenses`, { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: Omit<ExpenseRecord, 'id' | 'created_at'>) =>
      req(`${BASE}/expenses/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) =>
      req(`${BASE}/expenses/${id}`, { method: 'DELETE' }),
  },

  subscriptions: {
    list: () => req<Subscription[]>(`${BASE}/subscriptions`),
    create: (data: Omit<Subscription, 'id' | 'created_at'>) =>
      req<{ id: number }>(`${BASE}/subscriptions`, { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: Omit<Subscription, 'id' | 'created_at'>) =>
      req(`${BASE}/subscriptions/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: number) =>
      req(`${BASE}/subscriptions/${id}`, { method: 'DELETE' }),
  },
};
