import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Image as ImageIcon,
  Pin,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { usePlannerData } from '../context/DataContext'
import { useApp } from '../context/AppContext'
import { newUuid } from '../db/supabaseRepository'
import type { VisionCategory, VisionItem } from '../types/models'
import { formatDateDisplay } from '../utils/dates'
import { triggerCelebration } from '../utils/stats'
import { DatePicker } from '../components/ui/DatePicker'
import { Modal } from '../components/ui/Modal'
import { EmptyState, PageTransition } from '../components/ui/MotionPrimitives'
import { cn } from '../utils/cn'

const VISION_CATEGORIES: VisionCategory[] = [
  'Career',
  'Finance',
  'Travel',
  'Health',
  'Personal',
  'Relationships',
  'Lifestyle',
  'Learning',
]

const CARD_COLORS = [
  '#163832',
  '#235347',
  '#0F766E',
  '#B58122',
  '#1E3A5F',
  '#8C4A32',
  '#3A5A40',
  '#4A4E69',
]

export function VisionBoardPage() {
  const { settings, toast, confirm } = useApp()
  const { visionItems, saveVisionItem, deleteVisionItem, phase3Ready } = usePlannerData()

  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Achieved' | VisionCategory>('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<VisionItem | null>(null)
  const [previewItem, setPreviewItem] = useState<VisionItem | null>(null)

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Career' as VisionCategory,
    imageUrl: '',
    targetDate: '2027-12-31',
    color: '#163832',
    whyStatement: '',
    pinned: false,
    achieved: false,
  })

  const filtered = useMemo(() => {
    return visionItems.filter((item) => {
      if (categoryFilter === 'Achieved') return item.achieved
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false
      return true
    })
  }, [visionItems, categoryFilter])

  const achievedCount = visionItems.filter((v) => v.achieved).length

  function openNew() {
    setEditing(null)
    setForm({
      title: '',
      description: '',
      category: 'Career',
      imageUrl: '',
      targetDate: '2027-12-31',
      color: '#163832',
      whyStatement: '',
      pinned: false,
      achieved: false,
    })
    setModalOpen(true)
  }

  function openEdit(item: VisionItem) {
    setEditing(item)
    setForm({
      title: item.title,
      description: item.description,
      category: item.category,
      imageUrl: item.imageUrl ?? '',
      targetDate: item.targetDate ?? '',
      color: item.color,
      whyStatement: item.whyStatement,
      pinned: item.pinned,
      achieved: item.achieved,
    })
    setModalOpen(true)
  }

  function handleImageUpload(file?: File) {
    if (!file) return
    if (file.size > 1_600_000) {
      toast('Please choose an image smaller than 1.6 MB', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setForm((f) => ({ ...f, imageUrl: String(reader.result || '') }))
    reader.readAsDataURL(file)
  }

  async function handleSave() {
    if (!form.title.trim()) {
      toast('Please enter a title for your vision card', 'error')
      return
    }
    const nowIso = new Date().toISOString()
    try {
      await saveVisionItem({
        id: editing?.id ?? newUuid(),
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        imageUrl: form.imageUrl.trim() || undefined,
        targetDate: form.targetDate || undefined,
        color: form.color,
        whyStatement: form.whyStatement.trim(),
        pinned: form.pinned,
        achieved: form.achieved,
        sortOrder: editing?.sortOrder ?? visionItems.length,
        createdAt: editing?.createdAt ?? nowIso,
        updatedAt: nowIso,
      })
      setModalOpen(false)
      if (form.achieved && !editing?.achieved && settings.soundEffects) {
        triggerCelebration('big')
        toast(`✨ Vision achieved: "${form.title.trim()}"!`)
      } else {
        toast(editing ? 'Vision card updated' : 'Added to your Vision Board')
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save vision card', 'error')
    }
  }

  async function toggleAchieved(item: VisionItem) {
    try {
      const next = !item.achieved
      await saveVisionItem({ ...item, achieved: next })
      if (next && settings.soundEffects) {
        triggerCelebration('big')
        toast(`🏆 Vision achieved: "${item.title}"!`)
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update vision card', 'error')
    }
  }

  async function togglePin(item: VisionItem) {
    try {
      await saveVisionItem({ ...item, pinned: !item.pinned })
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to pin card', 'error')
    }
  }

  async function handleDelete(item: VisionItem) {
    const ok = await confirm({
      title: 'Remove vision card?',
      description: `Permanently remove "${item.title}" from your 2027 Vision Board?`,
      confirmLabel: 'Remove',
      destructive: true,
    })
    if (!ok) return
    try {
      await deleteVisionItem(item.id)
      setPreviewItem(null)
      setModalOpen(false)
      toast('Vision card removed', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to remove card', 'error')
    }
  }

  return (
    <PageTransition>
      {/* Hero Header */}
      <section className="card-forest-hero p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <div className="relative z-10 space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#DAF1DE]/80">
            <Sparkles className="w-3.5 h-3.5 text-[#D9A441]" />
            2027 North Star
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Vision Board
          </h1>
          <p className="text-sm text-[#DAF1DE]/80 leading-relaxed">
            Pin career aspirations, travel dreams, financial milestones, and the life you’re building —
            a daily visual reminder of why your habits matter.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm text-center">
            <div className="text-xl font-extrabold font-mono text-white tabular-nums">
              {achievedCount}/{visionItems.length}
            </div>
            <div className="text-[10.5px] text-[#DAF1DE]/75 font-medium">Realized</div>
          </div>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#DAF1DE] hover:bg-white text-[#051F20] font-bold text-sm transition-all active:scale-97 shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Vision
          </button>
        </div>
      </section>

      {!phase3Ready && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            To save Vision Board cards to Supabase, run{' '}
            <code className="font-mono px-1 rounded bg-surface">
              supabase/migrations/20261231000003_phase3_features_and_goal_rls_fix.sql
            </code>{' '}
            in your Supabase SQL Editor, then refresh.
          </p>
        </div>
      )}

      {/* Category Pills */}
      <div className="flex flex-wrap gap-2">
        {(['All', ...VISION_CATEGORIES, 'Achieved'] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all',
              categoryFilter === cat
                ? 'bg-[#163832] dark:bg-[#8EB69B] text-white dark:text-[#051F20] border-transparent shadow-xs'
                : 'bg-surface border-border-subtle text-text-secondary hover:border-border-strong',
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Masonry-Style Visual Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<ImageIcon className="w-6 h-6" />}
          title="Your 2027 canvas is waiting"
          description="Add images, career targets, dream destinations, or personal milestones to inspire daily focus."
          action={
            <button onClick={openNew} className="btn-primary">
              <Plus className="w-4 h-4" /> Add First Vision Card
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => (
            <motion.article
              layout
              key={item.id}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.2 }}
              className="card overflow-hidden flex flex-col group"
            >
              {/* Visual Cover */}
              <div
                onClick={() => setPreviewItem(item)}
                className="relative h-52 overflow-hidden cursor-pointer"
                style={{
                  background: item.imageUrl
                    ? undefined
                    : `linear-gradient(145deg, ${item.color} 0%, #051F20 100%)`,
                }}
              >
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 p-6 flex flex-col justify-end">
                    <Sparkles className="w-8 h-8 text-[#DAF1DE]/35 mb-auto" />
                    {item.whyStatement && (
                      <p className="text-sm italic text-[#DAF1DE]/90 leading-relaxed line-clamp-3">
                        “{item.whyStatement}”
                      </p>
                    )}
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />

                {/* Top badges */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wide bg-black/45 backdrop-blur-md text-white border border-white/15">
                    {item.category}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        void togglePin(item)
                      }}
                      className={cn(
                        'w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md border transition-colors',
                        item.pinned
                          ? 'bg-[#D9A441] text-[#051F20] border-[#D9A441]'
                          : 'bg-black/40 text-white border-white/15 hover:bg-black/60',
                      )}
                      aria-label={item.pinned ? 'Unpin' : 'Pin'}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {item.achieved && (
                  <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[11px] font-bold shadow-sm">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Achieved
                  </div>
                )}
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col gap-3">
                <div className="space-y-1">
                  <h3 className="font-bold text-base text-text-primary leading-snug">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                </div>

                {item.whyStatement && item.imageUrl && (
                  <p className="text-xs italic text-text-muted border-l-2 border-accent pl-2.5 line-clamp-2">
                    “{item.whyStatement}”
                  </p>
                )}

                <div className="flex items-center justify-between pt-3 mt-auto border-t border-border-subtle">
                  <span className="text-[11px] font-mono text-text-muted">
                    {item.targetDate
                      ? formatDateDisplay(item.targetDate, settings.dateFormat)
                      : '2027 Vision'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => void toggleAchieved(item)}
                      className={cn(
                        'p-1.5 rounded-lg transition-colors',
                        item.achieved
                          ? 'text-emerald-600 bg-emerald-500/12'
                          : 'text-text-muted hover:text-emerald-600 hover:bg-emerald-500/10',
                      )}
                      title={item.achieved ? 'Mark in progress' : 'Mark achieved'}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEdit(item)}
                      className="p-1.5 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-muted"
                      title="Edit"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => void handleDelete(item)}
                      className="p-1.5 rounded-lg text-text-muted hover:text-rose-500 hover:bg-rose-500/10"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      )}

      {/* Lightbox Preview */}
      <AnimatePresence>
        {previewItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setPreviewItem(null)}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 w-full max-w-2xl rounded-3xl overflow-hidden bg-surface border border-border-strong shadow-2xl"
            >
              <button
                onClick={() => setPreviewItem(null)}
                className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/50 text-white hover:bg-black/75"
              >
                <X className="w-4 h-4" />
              </button>
              {previewItem.imageUrl ? (
                <img
                  src={previewItem.imageUrl}
                  alt={previewItem.title}
                  className="w-full max-h-[360px] object-cover"
                />
              ) : (
                <div
                  className="h-44 flex items-center justify-center"
                  style={{ background: `linear-gradient(135deg, ${previewItem.color}, #051F20)` }}
                >
                  <Sparkles className="w-12 h-12 text-[#DAF1DE]/45" />
                </div>
              )}
              <div className="p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-accent-soft text-accent">
                    {previewItem.category}
                  </span>
                  {previewItem.targetDate && (
                    <span className="text-xs font-mono text-text-muted">
                      Target: {formatDateDisplay(previewItem.targetDate, settings.dateFormat)}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl font-extrabold text-text-primary">{previewItem.title}</h2>
                {previewItem.description && (
                  <p className="text-sm text-text-secondary leading-relaxed">
                    {previewItem.description}
                  </p>
                )}
                {previewItem.whyStatement && (
                  <blockquote className="border-l-3 border-accent pl-3.5 py-1 italic text-sm text-text-primary">
                    “{previewItem.whyStatement}”
                  </blockquote>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Vision Card' : 'Add to Vision Board'}
        subtitle="Combine an aspiration, target date, and why it matters to you."
        maxWidth="max-w-xl"
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button onClick={() => void handleSave()} className="btn-primary">
              {editing ? 'Save Changes' : 'Add Vision'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="field-label">Title</label>
            <input
              autoFocus
              className="field-input"
              placeholder="e.g., Land Senior Frontend Role or Trip to Kyoto"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Category</label>
              <select
                className="field-input"
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value as VisionCategory }))
                }
              >
                {VISION_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Target Date (optional)</label>
              <DatePicker
                value={form.targetDate}
                allowClear
                onChange={(iso) => setForm((f) => ({ ...f, targetDate: iso }))}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Why This Matters to Me</label>
            <textarea
              className="field-input min-h-[70px]"
              placeholder="The feeling, purpose, or reward behind this aspiration..."
              value={form.whyStatement}
              onChange={(e) => setForm((f) => ({ ...f, whyStatement: e.target.value }))}
            />
          </div>

          <div>
            <label className="field-label">Description (optional)</label>
            <textarea
              className="field-input min-h-[60px]"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>

          <div className="space-y-2">
            <label className="field-label">Cover Image (URL or Upload)</label>
            <div className="flex items-center gap-2">
              <input
                className="field-input flex-1"
                placeholder="Paste https:// image URL or upload →"
                value={form.imageUrl.startsWith('data:') ? '' : form.imageUrl}
                onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
              />
              <label className="btn-secondary text-xs cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" /> Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e.target.files?.[0])}
                />
              </label>
            </div>
            {form.imageUrl && (
              <div className="relative h-28 rounded-xl overflow-hidden border border-border-subtle">
                <img src={form.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, imageUrl: '' }))}
                  className="absolute top-2 right-2 p-1 rounded-full bg-black/60 text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="field-label">Card Theme Color</label>
            <div className="flex flex-wrap gap-2">
              {CARD_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, color: c }))}
                  className={cn(
                    'w-7 h-7 rounded-full border-2 transition-transform',
                    form.color === c ? 'scale-110 border-text-primary' : 'border-transparent',
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="flex items-center gap-2 text-xs font-semibold text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={form.pinned}
                onChange={(e) => setForm((f) => ({ ...f, pinned: e.target.checked }))}
                className="accent-[var(--accent)]"
              />
              Pin to top of board
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={form.achieved}
                onChange={(e) => setForm((f) => ({ ...f, achieved: e.target.checked }))}
                className="accent-[var(--accent)]"
              />
              Already achieved
            </label>
          </div>
        </div>
      </Modal>
    </PageTransition>
  )
}
