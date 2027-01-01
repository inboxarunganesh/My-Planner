import { useRef, useState } from 'react'
import {
  Cloud,
  Database,
  Download,
  LogOut,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { newUuid } from '../db/supabaseRepository'
import {
  exportCalendarAsICS,
  exportEventsCSV,
  exportGoalsCSV,
  exportHabitsCSV,
  exportSnapshotAsJSON,
  exportTasksCSV,
  exportTransactionsCSV,
  parseBackupJSON,
} from '../db/exportImport'
import { useAuth } from '../context/AuthContext'
import { usePlannerData } from '../context/DataContext'
import { useApp } from '../context/AppContext'
import {
  ACCENT_PRESETS,
  type CurrencyCode,
  type DateFormatOption,
  type ThemeMode,
} from '../types/models'
import { PageTransition } from '../components/ui/MotionPrimitives'
import { cn } from '../utils/cn'

const CAT_COLORS = ['#163832', '#0F766E', '#235347', '#10B981', '#D9A441', '#059669', '#C25638', '#EF4444', '#475569']

export function SettingsPage() {
  const { settings, updateSettings, toast, confirm } = useApp()
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const {
    categories,
    events,
    birthdays,
    reminders,
    habits,
    habitLogs,
    goals,
    tasks,
    notes,
    transactions,
    budgets,
    visionItems,
    countdowns,
    weeklyReflections,
    nutritionItems,
    nutritionLogs,
    dailyProgressLogs,
    saveCategory,
    deleteCategory,
    importBackup,
    clearAllData,
    refresh,
  } = usePlannerData()

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace')
  const [newCatName, setNewCatName] = useState('')
  const [newCatColor, setNewCatColor] = useState('#163832')
  const [busy, setBusy] = useState(false)

  function handleProfileImage(file?: File) {
    if (!file) return
    if (file.size > 1_200_000) {
      toast('Image must be smaller than 1.2 MB', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      void updateSettings({ profileImage: String(reader.result || '') })
      toast('Profile image updated')
    }
    reader.readAsDataURL(file)
  }

  async function handleImport(file?: File) {
    if (!file) return
    setBusy(true)
    try {
      const payload = await parseBackupJSON(file)
      const count = await importBackup(payload, importMode)
      toast(`Imported ${count} records to Supabase (${importMode} mode)`)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to import JSON backup', 'error')
    } finally {
      setBusy(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function addCategory() {
    if (!newCatName.trim()) return
    try {
      await saveCategory({
        id: newUuid(),
        name: newCatName.trim(),
        color: newCatColor,
        icon: 'Star',
        scope: 'all',
        isDefault: false,
      })
      setNewCatName('')
      toast('Category added')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to add category', 'error')
    }
  }

  async function handleSignOut() {
    const res = await signOut()
    if (res.error) toast(res.error, 'error')
    else navigate('/login', { replace: true })
  }

  return (
    <PageTransition className="max-w-4xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-text-primary">
          Settings &amp; Personalization
        </h1>
        <p className="text-xs sm:text-sm text-text-secondary">
          Customize your profile, theme, accent color, regional format, categories, and cloud backups.
        </p>
      </div>

      {/* Profile & Account */}
      <section className="card p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-text-primary">Profile &amp; Account</h2>
          <button
            onClick={() => void handleSignOut()}
            className="btn-secondary text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {settings.profileImage ? (
            <img
              src={settings.profileImage}
              alt={settings.profileName}
              className="w-16 h-16 rounded-full object-cover border border-border-strong shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-accent-soft text-accent font-display font-extrabold text-xl flex items-center justify-center shrink-0">
              {(settings.profileName || user?.email || 'U').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="flex-1 space-y-2">
            <div>
              <label className="field-label mb-0.5">Display Name</label>
              <input
                className="field-input max-w-xs"
                value={settings.profileName}
                onChange={(e) => void updateSettings({ profileName: e.target.value })}
              />
            </div>
            {user?.email && (
              <p className="text-xs text-text-muted">
                Signed in as <span className="font-mono text-text-secondary">{user.email}</span>
              </p>
            )}
          </div>
          <label className="btn-secondary text-xs cursor-pointer self-start sm:self-center">
            <Upload className="w-3.5 h-3.5" /> Upload Photo
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleProfileImage(e.target.files?.[0])}
            />
          </label>
        </div>
      </section>

      {/* Appearance */}
      <section className="card p-6 space-y-5">
        <h2 className="text-base font-bold text-text-primary">Appearance</h2>
        <div>
          <label className="field-label">Theme</label>
          <div className="grid grid-cols-3 gap-2 max-w-sm">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor },
              ] as Array<{ id: ThemeMode; label: string; icon: typeof Sun }>
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => void updateSettings({ theme: t.id })}
                className={cn(
                  'flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-semibold transition-all',
                  settings.theme === t.id
                    ? 'bg-accent-soft border-accent text-accent'
                    : 'bg-surface border-border-subtle text-text-secondary hover:border-border-strong',
                )}
              >
                <t.icon className="w-4 h-4" />
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label">Accent Color</label>
          <div className="flex flex-wrap gap-2.5">
            {ACCENT_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => void updateSettings({ accentColor: p.id })}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all',
                  settings.accentColor === p.id
                    ? 'border-text-primary bg-surface-muted'
                    : 'border-border-subtle hover:border-border-strong',
                )}
              >
                <span className="w-4 h-4 rounded-full" style={{ backgroundColor: p.light }} />
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Date, Time & Preferences */}
      <section className="card p-6 space-y-4">
        <h2 className="text-base font-bold text-text-primary">Regional &amp; Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="field-label">Timezone</label>
            <select
              className="field-input"
              value={settings.timezone}
              onChange={(e) => void updateSettings({ timezone: e.target.value })}
            >
              <option value="Asia/Kolkata">India Standard Time (Asia/Kolkata)</option>
              <option value="UTC">UTC</option>
              <option value="America/New_York">Eastern Time (US)</option>
              <option value="America/Los_Angeles">Pacific Time (US)</option>
              <option value="Europe/London">London (GMT/BST)</option>
              <option value="Asia/Singapore">Singapore (SGT)</option>
            </select>
          </div>
          <div>
            <label className="field-label">Week Starts On</label>
            <select
              className="field-input"
              value={settings.weekStartsOn}
              onChange={(e) =>
                void updateSettings({ weekStartsOn: Number(e.target.value) as 0 | 1 })
              }
            >
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
            </select>
          </div>
          <div>
            <label className="field-label">Date Format</label>
            <select
              className="field-input"
              value={settings.dateFormat}
              onChange={(e) =>
                void updateSettings({ dateFormat: e.target.value as DateFormatOption })
              }
            >
              <option value="DD MMM YYYY">31 Dec 2027</option>
              <option value="MMM DD, YYYY">Dec 31, 2027</option>
              <option value="DD/MM/YYYY">31/12/2027</option>
              <option value="YYYY-MM-DD">2027-12-31</option>
            </select>
          </div>
          <div>
            <label className="field-label">Time Format</label>
            <select
              className="field-input"
              value={settings.timeFormat}
              onChange={(e) =>
                void updateSettings({ timeFormat: e.target.value as '12h' | '24h' })
              }
            >
              <option value="12h">12-hour (AM/PM)</option>
              <option value="24h">24-hour</option>
            </select>
          </div>
          <div>
            <label className="field-label">Currency</label>
            <select
              className="field-input"
              value={settings.currency}
              onChange={(e) =>
                void updateSettings({ currency: e.target.value as CurrencyCode })
              }
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={settings.notificationsEnabled}
              onChange={(e) => void updateSettings({ notificationsEnabled: e.target.checked })}
              className="accent-[var(--accent)]"
            />
            Enable reminder notifications
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={settings.soundEffects}
              onChange={(e) => void updateSettings({ soundEffects: e.target.checked })}
              className="accent-[var(--accent)]"
            />
            Celebrate milestones with confetti
          </label>
        </div>
      </section>

      {/* Manage Categories */}
      <section className="card p-6 space-y-4">
        <h2 className="text-base font-bold text-text-primary">Manage Categories</h2>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <div
              key={c.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-border-subtle bg-surface-muted/50 text-xs font-semibold"
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
              <span>{c.name}</span>
              {!c.isDefault && (
                <button
                  onClick={async () => {
                    try {
                      await deleteCategory(c.id)
                      toast('Category removed', 'info')
                    } catch (err) {
                      toast(err instanceof Error ? err.message : 'Failed to delete category', 'error')
                    }
                  }}
                  className="text-text-muted hover:text-rose-500"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <input
            className="field-input w-48"
            placeholder="New category name..."
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void addCategory()}
          />
          <div className="flex gap-1.5">
            {CAT_COLORS.slice(0, 6).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setNewCatColor(c)}
                className={cn(
                  'w-6 h-6 rounded-full border-2',
                  newCatColor === c ? 'border-text-primary scale-110' : 'border-transparent',
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <button onClick={() => void addCategory()} className="btn-primary text-xs">
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
      </section>

      {/* Cloud Storage & Backups */}
      <section className="card p-6 space-y-5">
        <div className="flex items-start gap-3">
          <Database className="w-5 h-5 text-accent shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-text-primary">Cloud Data &amp; Backups</h2>
            <p className="text-xs text-text-secondary">
              Synced securely to your private Supabase PostgreSQL account with Row Level Security enabled.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => {
              exportSnapshotAsJSON({
                categories,
                events,
                birthdays,
                reminders,
                habits,
                habitLogs,
                goals,
                tasks,
                notes,
                transactions,
                budgets,
                visionItems,
                countdowns,
                weeklyReflections,
                nutritionItems,
                nutritionLogs,
                dailyProgressLogs,
                settings: [settings],
              })
              toast('Full JSON backup downloaded')
            }}
            className="btn-primary justify-start py-3"
          >
            <Download className="w-4 h-4" /> Export Full Backup (JSON)
          </button>

          <div className="flex items-center gap-2">
            <select
              value={importMode}
              onChange={(e) => setImportMode(e.target.value as 'replace' | 'merge')}
              className="field-input w-28 py-2.5 text-xs"
            >
              <option value="replace">Replace</option>
              <option value="merge">Merge</option>
            </select>
            <button
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="btn-secondary flex-1 py-3"
            >
              <Upload className="w-4 h-4" /> {busy ? 'Importing…' : 'Import JSON'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleImport(e.target.files?.[0])}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase text-text-muted">Export Reports &amp; Calendar</div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                exportCalendarAsICS(events, birthdays)
                toast('Exported calendar (.ics)')
              }}
              className="btn-secondary text-xs"
            >
              Calendar (.ics)
            </button>
            <button onClick={() => exportEventsCSV(events)} className="btn-secondary text-xs">
              Events CSV
            </button>
            <button onClick={() => exportTasksCSV(tasks)} className="btn-secondary text-xs">
              Tasks CSV
            </button>
            <button
              onClick={() => exportHabitsCSV(habits, habitLogs)}
              className="btn-secondary text-xs"
            >
              Habits CSV
            </button>
            <button onClick={() => exportGoalsCSV(goals)} className="btn-secondary text-xs">
              Goals CSV
            </button>
            <button
              onClick={() => exportTransactionsCSV(transactions)}
              className="btn-secondary text-xs"
            >
              Finance CSV
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-border-subtle flex flex-wrap items-center gap-3">
          <button
            onClick={async () => {
              await refresh()
              toast('Cloud data refreshed', 'info')
            }}
            className="btn-secondary text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Cloud Data
          </button>

          <button
            onClick={async () => {
              const ok = await confirm({
                title: 'Clear all your cloud planner data?',
                description:
                  'This will permanently delete all of your events, birthdays, reminders, habits, goals, tasks, notes, journal entries, transactions, and budgets from your Supabase account. Export a JSON backup first!',
                confirmLabel: 'Clear My Data',
                destructive: true,
              })
              if (!ok) return
              try {
                await clearAllData()
                toast('All personal records cleared', 'info')
              } catch (err) {
                toast(err instanceof Error ? err.message : 'Failed to clear data', 'error')
              }
            }}
            className="btn-ghost text-xs text-rose-600 hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear All My Data
          </button>
        </div>

        <div className="p-4 rounded-xl bg-emerald-500/8 border border-emerald-500/20 flex items-start gap-3">
          <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-xs text-text-secondary leading-relaxed">
            <strong>Connected to Supabase:</strong> Every change saves straight to your private
            PostgreSQL database and syncs across all your signed-in devices.
          </p>
        </div>
      </section>
    </PageTransition>
  )
}
