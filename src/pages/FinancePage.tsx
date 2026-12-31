import { useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Edit3,
  PiggyBank,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react'
import { newUuid } from '../db/supabaseRepository'
import { usePlannerData } from '../context/DataContext'
import { exportTransactionsCSV } from '../db/exportImport'
import { useApp } from '../context/AppContext'
import type { Transaction } from '../types/models'
import { formatDateDisplay } from '../utils/dates'
import { formatCurrency } from '../utils/stats'
import { EmptyState, PageTransition, ProgressBar } from '../components/ui/MotionPrimitives'
import { Modal } from '../components/ui/Modal'
import { cn } from '../utils/cn'

const EXPENSE_CATEGORIES = [
  'Housing & Rent',
  'Groceries',
  'Food & Dining',
  'Transport',
  'Utilities',
  'Health & Fitness',
  'Learning',
  'Shopping',
  'Entertainment',
  'Subscriptions',
  'Travel',
  'Other',
]
const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Dividends', 'Gift', 'Refund', 'Other']
const PIE_COLORS = ['#2563EB', '#10B981', '#F59E0B', '#EF4444', '#0284C7', '#EC4899', '#0D9488', '#64748B']

export function FinancePage() {
  const { settings, todayISO, toast, confirm } = useApp()
  const data = usePlannerData()
  const [monthKey, setMonthKey] = useState(todayISO.slice(0, 7))
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all')

  const [txModalOpen, setTxModalOpen] = useState(false)
  const [editingTx, setEditingTx] = useState<Transaction | null>(null)
  const [txForm, setTxForm] = useState({
    type: 'expense' as 'income' | 'expense',
    amount: '',
    category: 'Groceries',
    description: '',
    date: todayISO,
    paymentMethod: 'UPI',
    notes: '',
  })

  const [budgetModalOpen, setBudgetModalOpen] = useState(false)
  const [budgetForm, setBudgetForm] = useState({ category: '__total__', limitAmount: '55000' })

  const transactions = data.transactions
  const budgets = data.budgets

  const monthTxs = useMemo(
    () =>
      transactions
        .filter((t) => t.date.startsWith(monthKey))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, monthKey],
  )

  const filteredTxs = useMemo(
    () => monthTxs.filter((t) => typeFilter === 'all' || t.type === typeFilter),
    [monthTxs, typeFilter],
  )

  const totals = useMemo(() => {
    const income = monthTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0)
    const expense = monthTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
    const savings = income - expense
    const savingsRate = income === 0 ? 0 : Math.round((savings / income) * 100)
    return { income, expense, savings, savingsRate }
  }, [monthTxs])

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>()
    for (const t of monthTxs) {
      if (t.type !== 'expense') continue
      map.set(t.category, (map.get(t.category) ?? 0) + t.amount)
    }
    return [...map.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
  }, [monthTxs])

  const monthBudgets = useMemo(
    () => budgets.filter((b) => b.month === monthKey),
    [budgets, monthKey],
  )

  const totalBudget = monthBudgets.find((b) => b.category === '__total__')?.limitAmount ?? 0

  // Cashflow across distinct recent months
  const cashflowData = useMemo(() => {
    const set = new Set<string>([monthKey, todayISO.slice(0, 7), '2027-01'])
    for (const t of transactions) set.add(t.date.slice(0, 7))
    return [...set]
      .sort()
      .slice(-6)
      .map((mk) => {
        const list = transactions.filter((t) => t.date.startsWith(mk))
        return {
          month: format(parseISO(`${mk}-01`), 'MMM yy'),
          Income: list.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
          Expenses: list.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
        }
      })
  }, [transactions, monthKey, todayISO])

  function openNewTx(presetType: 'income' | 'expense' = 'expense') {
    setEditingTx(null)
    setTxForm({
      type: presetType,
      amount: '',
      category: presetType === 'income' ? 'Salary' : 'Groceries',
      description: '',
      date: todayISO.startsWith(monthKey) ? todayISO : `${monthKey}-01`,
      paymentMethod: 'UPI',
      notes: '',
    })
    setTxModalOpen(true)
  }

  function openEditTx(t: Transaction) {
    setEditingTx(t)
    setTxForm({
      type: t.type,
      amount: String(t.amount),
      category: t.category,
      description: t.description,
      date: t.date,
      paymentMethod: t.paymentMethod ?? 'UPI',
      notes: t.notes ?? '',
    })
    setTxModalOpen(true)
  }

  async function saveTx() {
    const amount = Number(txForm.amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      toast('Enter a valid positive amount', 'error')
      return
    }
    try {
      await data.saveTransaction({
        id: editingTx?.id ?? newUuid(),
        type: txForm.type,
        amount,
        category: txForm.category,
        description: txForm.description.trim() || txForm.category,
        date: txForm.date,
        paymentMethod: txForm.paymentMethod,
        notes: txForm.notes.trim(),
        createdAt: editingTx?.createdAt ?? new Date().toISOString(),
      })
      setTxModalOpen(false)
      toast(editingTx ? 'Transaction updated' : 'Transaction added')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save transaction', 'error')
    }
  }

  async function deleteTx(t: Transaction) {
    const ok = await confirm({
      title: 'Delete transaction?',
      description: `Remove "${t.description}" (${formatCurrency(t.amount, settings.currency)})?`,
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await data.deleteTransaction(t.id)
      toast('Transaction deleted', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete transaction', 'error')
    }
  }

  async function saveBudget() {
    const limitAmount = Number(budgetForm.limitAmount)
    if (!Number.isFinite(limitAmount) || limitAmount <= 0) return
    try {
      await data.saveBudget({
        id: newUuid(),
        month: monthKey,
        category: budgetForm.category,
        limitAmount,
      })
      setBudgetModalOpen(false)
      toast('Monthly budget updated')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save budget', 'error')
    }
  }

  return (
    <PageTransition>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-text-primary">
            Finance &amp; Expense Tracker
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary">
            Track monthly cashflow, savings rate, and spending budgets cleanly.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="field-input w-auto py-1.5 text-xs font-mono"
          />
          <button
            onClick={() => {
              exportTransactionsCSV(transactions)
              toast('Exported finance history as CSV')
            }}
            className="btn-secondary text-xs"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button onClick={() => setBudgetModalOpen(true)} className="btn-secondary text-xs">
            Set Budget
          </button>
          <button onClick={() => openNewTx('expense')} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Entry
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-text-muted">
            <span>Income</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {formatCurrency(totals.income, settings.currency)}
          </div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-text-muted">
            <span>Expenses</span>
            <ArrowUpRight className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {formatCurrency(totals.expense, settings.currency)}
          </div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-text-muted">
            <span>Net Savings</span>
            <PiggyBank className="w-4 h-4 text-accent" />
          </div>
          <div className="text-2xl font-extrabold font-mono text-text-primary mt-1 tabular-nums">
            {formatCurrency(totals.savings, settings.currency)}
          </div>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-text-muted">
            <span>Savings Rate</span>
            <Wallet className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-extrabold font-mono text-text-primary mt-1 tabular-nums">
            {totals.savingsRate}%
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 card p-5 sm:p-6">
          <h3 className="text-base font-bold text-text-primary mb-1">Income vs Expenses</h3>
          <p className="text-xs text-text-secondary mb-4">Monthly cashflow comparison</p>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cashflowData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(val) => formatCurrency(Number(val), settings.currency)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Income" fill="#10B981" radius={[6, 6, 0, 0]} barSize={22} />
                <Bar dataKey="Expenses" fill="#EF4444" radius={[6, 6, 0, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-5 card p-5 sm:p-6">
          <h3 className="text-base font-bold text-text-primary mb-1">Spending Breakdown</h3>
          <p className="text-xs text-text-secondary mb-4">
            Expenses by category for {format(parseISO(`${monthKey}-01`), 'MMMM yyyy')}
          </p>
          {categoryBreakdown.length === 0 ? (
            <p className="text-sm text-text-muted text-center py-16">No expenses logged this month.</p>
          ) : (
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={2}
                    animationDuration={500}
                  >
                    {categoryBreakdown.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatCurrency(Number(val), settings.currency)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Budget Utilization */}
      <section className="card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-text-primary">Monthly Budget Utilization</h3>
            <p className="text-xs text-text-secondary">Stay ahead of your spending caps</p>
          </div>
          <button onClick={() => setBudgetModalOpen(true)} className="btn-secondary text-xs">
            + Add / Edit Cap
          </button>
        </div>

        {totalBudget > 0 && (
          <div className="p-4 rounded-xl bg-surface-muted/50 border border-border-subtle space-y-2">
            <div className="flex justify-between text-sm font-semibold">
              <span>Overall Monthly Budget</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(totals.expense, settings.currency)} /{' '}
                {formatCurrency(totalBudget, settings.currency)}
              </span>
            </div>
            <ProgressBar
              value={Math.min(100, (totals.expense / totalBudget) * 100)}
              color={totals.expense > totalBudget ? '#EF4444' : 'var(--accent)'}
              height={9}
            />
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {monthBudgets
            .filter((b) => b.category !== '__total__')
            .map((b) => {
              const spent = categoryBreakdown.find((c) => c.name === b.category)?.value ?? 0
              const pct = Math.round((spent / b.limitAmount) * 100)
              const over = spent > b.limitAmount
              return (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl border border-border-subtle bg-surface space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-text-primary">{b.category}</span>
                    <span
                      className={cn(
                        'font-mono font-bold',
                        over ? 'text-rose-500' : 'text-text-secondary',
                      )}
                    >
                      {pct}%
                    </span>
                  </div>
                  <ProgressBar
                    value={Math.min(100, pct)}
                    color={over ? '#EF4444' : pct > 80 ? '#F59E0B' : '#10B981'}
                    height={6}
                  />
                  <div className="text-[11px] font-mono text-text-muted flex justify-between">
                    <span>{formatCurrency(spent, settings.currency)} spent</span>
                    <span>Cap {formatCurrency(b.limitAmount, settings.currency)}</span>
                  </div>
                </div>
              )
            })}
        </div>
      </section>

      {/* Transaction History */}
      <section className="card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border-subtle flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-text-primary">Transaction History</h3>
          <div className="inline-flex p-0.5 rounded-lg bg-surface-muted border border-border-subtle">
            {(['all', 'income', 'expense'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTypeFilter(t)}
                className={cn(
                  'px-3 py-1 rounded-md text-xs font-semibold capitalize',
                  typeFilter === t ? 'bg-surface text-accent shadow-xs' : 'text-text-secondary',
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        {filteredTxs.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={<Wallet className="w-6 h-6" />}
              title="No transactions recorded"
              description="Log your income or expenses for this month to see insights."
              action={
                <button onClick={() => openNewTx('expense')} className="btn-primary">
                  <Plus className="w-4 h-4" /> Add Transaction
                </button>
              }
            />
          </div>
        ) : (
          <div className="divide-y divide-border-subtle">
            {filteredTxs.map((t) => (
              <div
                key={t.id}
                className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-surface-muted/35 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={cn(
                      'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                      t.type === 'income'
                        ? 'bg-emerald-500/12 text-emerald-600'
                        : 'bg-rose-500/12 text-rose-600',
                    )}
                  >
                    {t.type === 'income' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-text-primary truncate">
                      {t.description}
                    </div>
                    <div className="text-[11px] text-text-muted flex flex-wrap gap-1.5">
                      <span>{t.category}</span>
                      <span>•</span>
                      <span className="font-mono">
                        {formatDateDisplay(t.date, settings.dateFormat)}
                      </span>
                      {t.paymentMethod && (
                        <>
                          <span>•</span>
                          <span>{t.paymentMethod}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={cn(
                      'font-mono font-bold text-sm tabular-nums',
                      t.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-text-primary',
                    )}
                  >
                    {t.type === 'income' ? '+' : '-'}
                    {formatCurrency(t.amount, settings.currency)}
                  </span>
                  <button
                    onClick={() => openEditTx(t)}
                    className="p-1.5 rounded-lg hover:bg-surface-muted text-text-muted hover:text-text-primary"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void deleteTx(t)}
                    className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Transaction Modal */}
      <Modal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        title={editingTx ? 'Edit Transaction' : 'Add Transaction'}
        footer={
          <>
            <button onClick={() => setTxModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={() => void saveTx()} className="btn-primary">
              Save
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-muted">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() =>
                  setTxForm((f) => ({
                    ...f,
                    type: t,
                    category: t === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
                  }))
                }
                className={cn(
                  'py-2 rounded-lg text-xs font-bold capitalize transition-all',
                  txForm.type === t
                    ? 'bg-surface shadow-xs text-text-primary'
                    : 'text-text-secondary',
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Amount ({settings.currency})</label>
              <input
                autoFocus
                type="number"
                step="0.01"
                className="field-input font-mono"
                value={txForm.amount}
                onChange={(e) => setTxForm((f) => ({ ...f, amount: e.target.value }))}
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="field-label">Date</label>
              <input
                type="date"
                className="field-input"
                value={txForm.date}
                onChange={(e) => setTxForm((f) => ({ ...f, date: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Category</label>
              <select
                className="field-input"
                value={txForm.category}
                onChange={(e) => setTxForm((f) => ({ ...f, category: e.target.value }))}
              >
                {(txForm.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Payment Method</label>
              <select
                className="field-input"
                value={txForm.paymentMethod}
                onChange={(e) => setTxForm((f) => ({ ...f, paymentMethod: e.target.value }))}
              >
                {['UPI', 'Card', 'Bank Transfer', 'Cash', 'Other'].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="field-label">Description</label>
            <input
              className="field-input"
              placeholder="e.g., Weekly groceries"
              value={txForm.description}
              onChange={(e) => setTxForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
        </div>
      </Modal>

      {/* Budget Modal */}
      <Modal
        open={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        title="Set Monthly Budget"
        subtitle={`Applying to ${format(parseISO(`${monthKey}-01`), 'MMMM yyyy')}`}
        maxWidth="max-w-md"
        footer={
          <>
            <button onClick={() => setBudgetModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={() => void saveBudget()} className="btn-primary">
              Save Budget
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="field-label">Category</label>
            <select
              className="field-input"
              value={budgetForm.category}
              onChange={(e) => setBudgetForm((f) => ({ ...f, category: e.target.value }))}
            >
              <option value="__total__">Overall Monthly Budget</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Monthly Limit ({settings.currency})</label>
            <input
              type="number"
              className="field-input font-mono"
              value={budgetForm.limitAmount}
              onChange={(e) => setBudgetForm((f) => ({ ...f, limitAmount: e.target.value }))}
            />
          </div>
        </div>
      </Modal>
    </PageTransition>
  )
}
