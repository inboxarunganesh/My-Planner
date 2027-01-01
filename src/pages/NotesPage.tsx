import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { addDays, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import {
  Activity,
  Bold,
  BookOpenText,
  CalendarDays,
  Folder,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Pin,
  Plus,
  Quote,
  Save,
  Search,
  Sparkles,
  Trash2,
  Underline,
  Utensils,
} from 'lucide-react'
import { newUuid } from '../db/supabaseRepository'
import { usePlannerData } from '../context/DataContext'
import { useApp } from '../context/AppContext'
import type { DailyReflection, MoodType, Note } from '../types/models'
import { formatDateDisplay } from '../utils/dates'
import { EmptyState, PageTransition } from '../components/ui/MotionPrimitives'
import { DatePicker } from '../components/ui/DatePicker'
import { NutritionLogTab } from '../components/journal/NutritionLogTab'
import { DailyProgressTab } from '../components/journal/DailyProgressTab'
import { cn } from '../utils/cn'

const MOODS: Array<{ id: MoodType; label: string; emoji: string }> = [
  { id: 'great', label: 'Great', emoji: '😄' },
  { id: 'good', label: 'Good', emoji: '🙂' },
  { id: 'neutral', label: 'Okay', emoji: '😐' },
  { id: 'tired', label: 'Tired', emoji: '😴' },
  { id: 'stressed', label: 'Stressed', emoji: '😓' },
]

const EMPTY_REFLECTION: DailyReflection = {
  accomplished: '',
  learned: '',
  improve: '',
  grateful: '',
  tomorrowFocus: '',
}

type JournalTab = 'journal' | 'nutrition' | 'progress'

export function NotesPage() {
  const { settings, todayISO, toast, confirm } = useApp()
  const { notes, saveNote, deleteNote } = usePlannerData()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = (searchParams.get('tab') as JournalTab) || 'journal'
  const [activeTab, setActiveTab] = useState<JournalTab>(
    ['journal', 'nutrition', 'progress'].includes(initialTab) ? initialTab : 'journal',
  )

  function switchTab(next: JournalTab) {
    setActiveTab(next)
    setSearchParams(next === 'journal' ? {} : { tab: next }, { replace: true })
  }

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [folderFilter, setFolderFilter] = useState('All')
  const [showCalendarHistory, setShowCalendarHistory] = useState(false)

  // Active editor fields
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(todayISO)
  const [folder, setFolder] = useState('Daily Journal')
  const [tagsText, setTagsText] = useState('')
  const [type, setType] = useState<'note' | 'journal'>('journal')
  const [pinned, setPinned] = useState(false)
  const [mood, setMood] = useState<MoodType>('good')
  const [reflection, setReflection] = useState<DailyReflection>(EMPTY_REFLECTION)
  const editorRef = useRef<HTMLDivElement>(null)
  const [dirty, setDirty] = useState(false)

  const selectedNote = notes.find((n) => n.id === selectedId) ?? null

  useEffect(() => {
    if (!selectedId && notes.length > 0) {
      loadNoteIntoEditor(notes[0])
    }
  }, [notes.length])

  function loadNoteIntoEditor(n: Note) {
    setSelectedId(n.id)
    setTitle(n.title)
    setDate(n.date)
    setFolder(n.folder)
    setTagsText(n.tags.join(', '))
    setType(n.type)
    setPinned(n.pinned)
    setMood(n.mood ?? 'good')
    setReflection(n.reflection ?? EMPTY_REFLECTION)
    setDirty(false)
    if (editorRef.current) {
      editorRef.current.innerHTML = n.content || ''
    }
  }

  useEffect(() => {
    if (editorRef.current && selectedNote) {
      if (editorRef.current.innerHTML !== selectedNote.content && !dirty) {
        editorRef.current.innerHTML = selectedNote.content || ''
      }
    }
  }, [selectedId])

  const folders = useMemo(() => {
    const set = new Set<string>(['Daily Journal', 'Quick Notes', 'Learning'])
    for (const n of notes) set.add(n.folder)
    return ['All', ...Array.from(set)]
  }, [notes])

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase()
    return notes
      .filter((n) => {
        if (folderFilter !== 'All' && n.folder !== folderFilter) return false
        if (
          q &&
          !n.title.toLowerCase().includes(q) &&
          !n.plainText.toLowerCase().includes(q) &&
          !n.tags.some((t) => t.toLowerCase().includes(q))
        ) {
          return false
        }
        return true
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
        return b.updatedAt.localeCompare(a.updatedAt)
      })
  }, [notes, folderFilter, search])

  const journalDates = useMemo(() => {
    const s = new Set<string>()
    for (const n of notes) if (n.type === 'journal') s.add(n.date)
    return s
  }, [notes])

  async function createNew(kind: 'note' | 'journal', forDate = todayISO) {
    try {
      const nowIso = new Date().toISOString()
      const newNote: Note = {
        id: newUuid(),
        title: kind === 'journal' ? `Daily Reflection — ${formatDateDisplay(forDate, settings.dateFormat)}` : 'Untitled Note',
        content: '',
        plainText: '',
        type: kind,
        date: forDate,
        folder: kind === 'journal' ? 'Daily Journal' : 'Quick Notes',
        tags: kind === 'journal' ? ['Reflection'] : [],
        pinned: false,
        mood: kind === 'journal' ? 'good' : undefined,
        reflection: kind === 'journal' ? { ...EMPTY_REFLECTION } : undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      const saved = await saveNote(newNote)
      loadNoteIntoEditor(saved)
      toast(kind === 'journal' ? 'New journal entry created' : 'New note created')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create entry', 'error')
    }
  }

  async function saveCurrent() {
    if (!selectedId) return
    try {
      const html = editorRef.current?.innerHTML ?? ''
      const plain = editorRef.current?.textContent ?? ''
      const tags = tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      const saved = await saveNote(
        {
          id: selectedId,
          title: title.trim() || 'Untitled',
          content: html,
          plainText: plain,
          type,
          date,
          folder: folder.trim() || 'Quick Notes',
          tags,
          pinned,
          mood: type === 'journal' ? mood : undefined,
          reflection: type === 'journal' ? reflection : undefined,
          createdAt: selectedNote?.createdAt ?? new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        selectedNote?.type,
      )
      setSelectedId(saved.id)
      setDirty(false)
      toast('Saved to cloud')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save entry', 'error')
    }
  }

  async function deleteCurrent() {
    if (!selectedNote) return
    const ok = await confirm({
      title: 'Delete note?',
      description: `Permanently delete "${selectedNote.title}"?`,
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    try {
      await deleteNote(selectedNote.id, selectedNote.type)
      setSelectedId(null)
      toast('Note deleted', 'info')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to delete entry', 'error')
    }
  }

  function execFormat(command: string, value?: string) {
    editorRef.current?.focus()
    document.execCommand(command, false, value)
    setDirty(true)
  }

  // Mini journal history calendar for current month
  const calMonth = parseISO(date || todayISO)
  const calDays = useMemo(() => {
    const s = startOfWeek(startOfMonth(calMonth), { weekStartsOn: settings.weekStartsOn })
    const e = endOfWeek(endOfMonth(calMonth), { weekStartsOn: settings.weekStartsOn })
    const list: Date[] = []
    let c = s
    while (c <= e) {
      list.push(c)
      c = addDays(c, 1)
    }
    return list
  }, [calMonth.getMonth(), calMonth.getFullYear(), settings.weekStartsOn])

  return (
    <PageTransition>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-text-primary">
            Notes &amp; Journal
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary">
            Reflections, daily nutrition log, and mind–body progress tracking.
          </p>
        </div>

        {activeTab === 'journal' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowCalendarHistory((v) => !v)}
              className={cn('btn-secondary text-xs', showCalendarHistory && 'border-accent text-accent')}
            >
              <CalendarDays className="w-3.5 h-3.5" /> Journal History
            </button>
            <button onClick={() => void createNew('note')} className="btn-secondary text-xs">
              <Plus className="w-3.5 h-3.5" /> Quick Note
            </button>
            <button onClick={() => void createNew('journal')} className="btn-primary text-xs">
              <Sparkles className="w-3.5 h-3.5" /> Daily Journal
            </button>
          </div>
        )}
      </div>

      {/* Section Tabs: Journal & Notes | Nutrition Log | Daily Progress */}
      <div className="inline-flex flex-wrap p-1 rounded-2xl bg-surface-muted border border-border-subtle gap-1">
        {(
          [
            { id: 'journal', label: 'Journal & Notes', icon: BookOpenText },
            { id: 'nutrition', label: 'Nutrition Log', icon: Utensils },
            { id: 'progress', label: 'Daily Progress', icon: Activity },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={cn(
                'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all',
                active
                  ? 'bg-[#163832] dark:bg-[#8EB69B] text-white dark:text-[#051F20] shadow-xs'
                  : 'text-text-secondary hover:text-text-primary hover:bg-surface/60',
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {activeTab === 'nutrition' && <NutritionLogTab />}
      {activeTab === 'progress' && <DailyProgressTab />}

      {activeTab === 'journal' && (
      <>
      {/* Calendar Journal History Strip */}
      {showCalendarHistory && (
        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold">{format(calMonth, 'MMMM yyyy')} Journal History</h3>
            <span className="text-[11px] text-text-muted">Dots mark dates with journal entries</span>
          </div>
          <div className="grid grid-cols-7 gap-1 max-w-md">
            {calDays.map((d) => {
              const iso = format(d, 'yyyy-MM-dd')
              const hasJournal = journalDates.has(iso)
              const inMonth = d.getMonth() === calMonth.getMonth()
              return (
                <button
                  key={iso}
                  onClick={() => {
                    const match = notes.find((n) => n.date === iso && n.type === 'journal')
                    if (match) loadNoteIntoEditor(match)
                    else void createNew('journal', iso)
                  }}
                  className={cn(
                    'h-9 rounded-lg text-xs font-mono flex flex-col items-center justify-center transition-colors',
                    !inMonth && 'opacity-30',
                    hasJournal
                      ? 'bg-accent-soft text-accent font-bold border border-accent-border'
                      : 'hover:bg-surface-muted text-text-secondary',
                  )}
                >
                  <span>{d.getDate()}</span>
                  {hasJournal && <span className="w-1 h-1 rounded-full bg-accent mt-0.5" />}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <div className="lg:col-span-4 card p-4 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, tags..."
              className="field-input pl-8 py-1.5 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {folders.map((f) => (
              <button
                key={f}
                onClick={() => setFolderFilter(f)}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors',
                  folderFilter === f
                    ? 'bg-accent text-white border-accent'
                    : 'bg-surface border-border-subtle text-text-secondary hover:border-border-strong',
                )}
              >
                <Folder className="w-3 h-3" /> {f}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {filteredNotes.length === 0 ? (
              <p className="text-xs text-text-muted text-center py-8">No matching notes.</p>
            ) : (
              filteredNotes.map((n) => (
                <button
                  key={n.id}
                  onClick={() => loadNoteIntoEditor(n)}
                  className={cn(
                    'w-full text-left p-3 rounded-xl border transition-all',
                    selectedId === n.id
                      ? 'bg-accent-soft border-accent-border'
                      : 'bg-surface-muted/35 border-border-subtle hover:bg-surface-muted',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm text-text-primary line-clamp-1">
                      {n.title}
                    </div>
                    {n.pinned && <Pin className="w-3.5 h-3.5 text-accent shrink-0" />}
                  </div>
                  <p className="text-xs text-text-muted line-clamp-2 mt-1">
                    {n.plainText || n.reflection?.accomplished || 'Empty entry...'}
                  </p>
                  <div className="flex items-center justify-between text-[10.5px] font-mono text-text-muted mt-2">
                    <span>{formatDateDisplay(n.date, settings.dateFormat)}</span>
                    <span className="capitalize px-1.5 py-0.5 rounded bg-surface">
                      {n.type}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Editor */}
        <div className="lg:col-span-8 card p-5 sm:p-6 space-y-4">
          {!selectedId ? (
            <EmptyState
              icon={<BookOpenText className="w-6 h-6" />}
              title="Select or create an entry"
              description="Write quick notes or fill out your daily reflection template."
              action={
                <button onClick={() => void createNew('journal')} className="btn-primary">
                  <Plus className="w-4 h-4" /> New Journal Entry
                </button>
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border-subtle">
                <div className="flex items-center gap-2">
                  <select
                    value={type}
                    onChange={(e) => {
                      setType(e.target.value as 'note' | 'journal')
                      setDirty(true)
                    }}
                    className="field-input w-auto py-1 text-xs font-semibold"
                  >
                    <option value="journal">Daily Journal</option>
                    <option value="note">Note</option>
                  </select>
                  <DatePicker
                    value={date}
                    onChange={(iso) => {
                      setDate(iso)
                      setDirty(true)
                    }}
                    className="w-[158px]"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setPinned((p) => !p)
                      setDirty(true)
                    }}
                    className={cn(
                      'p-2 rounded-lg border transition-colors',
                      pinned
                        ? 'bg-accent-soft border-accent text-accent'
                        : 'border-border-subtle text-text-muted hover:text-text-primary',
                    )}
                    title={pinned ? 'Unpin note' : 'Pin note'}
                  >
                    <Pin className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => void deleteCurrent()}
                    className="p-2 rounded-lg border border-border-subtle text-rose-500 hover:bg-rose-500/10"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => void saveCurrent()} className="btn-primary text-xs">
                    <Save className="w-3.5 h-3.5" /> {dirty ? 'Save*' : 'Saved'}
                  </button>
                </div>
              </div>

              <input
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  setDirty(true)
                }}
                placeholder="Entry title..."
                className="w-full text-xl sm:text-2xl font-display font-extrabold bg-transparent border-0 outline-none text-text-primary placeholder:text-text-muted"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={folder}
                  onChange={(e) => {
                    setFolder(e.target.value)
                    setDirty(true)
                  }}
                  placeholder="Folder name..."
                  className="field-input py-1.5 text-xs"
                />
                <input
                  value={tagsText}
                  onChange={(e) => {
                    setTagsText(e.target.value)
                    setDirty(true)
                  }}
                  placeholder="Tags (comma separated)..."
                  className="field-input py-1.5 text-xs"
                />
              </div>

              {type === 'journal' && (
                <div className="space-y-4 p-4 rounded-xl bg-surface-muted/45 border border-border-subtle">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                      Daily Reflection Template
                    </span>
                    <div className="flex items-center gap-1">
                      {MOODS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setMood(m.id)
                            setDirty(true)
                          }}
                          title={m.label}
                          className={cn(
                            'px-2 py-1 rounded-lg text-sm transition-all border',
                            mood === m.id
                              ? 'bg-surface border-accent scale-105 shadow-xs'
                              : 'border-transparent opacity-65 hover:opacity-100',
                          )}
                        >
                          {m.emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(
                      [
                        ['accomplished', 'What did I accomplish today?'],
                        ['learned', 'What did I learn today?'],
                        ['improve', 'What could I improve?'],
                        ['grateful', 'What am I grateful for?'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <label className="field-label">{label}</label>
                        <textarea
                          className="field-input bg-surface min-h-[68px] text-xs"
                          value={reflection[key]}
                          onChange={(e) => {
                            setReflection((r) => ({ ...r, [key]: e.target.value }))
                            setDirty(true)
                          }}
                        />
                      </div>
                    ))}
                    <div className="md:col-span-2">
                      <label className="field-label">What should I focus on tomorrow?</label>
                      <textarea
                        className="field-input bg-surface min-h-[60px] text-xs"
                        value={reflection.tomorrowFocus}
                        onChange={(e) => {
                          setReflection((r) => ({ ...r, tomorrowFocus: e.target.value }))
                          setDirty(true)
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Rich Text Formatting Toolbar */}
              <div className="border border-border-subtle rounded-xl overflow-hidden">
                <div className="flex flex-wrap items-center gap-1 p-2 bg-surface-muted/60 border-b border-border-subtle">
                  {[
                    { icon: Bold, label: 'Bold', cmd: 'bold' },
                    { icon: Italic, label: 'Italic', cmd: 'italic' },
                    { icon: Underline, label: 'Underline', cmd: 'underline' },
                    { icon: Heading2, label: 'Heading', cmd: 'formatBlock', val: 'H2' },
                    { icon: List, label: 'Bullet List', cmd: 'insertUnorderedList' },
                    { icon: ListOrdered, label: 'Numbered List', cmd: 'insertOrderedList' },
                    { icon: Quote, label: 'Quote', cmd: 'formatBlock', val: 'BLOCKQUOTE' },
                  ].map((b) => (
                    <button
                      key={b.label}
                      type="button"
                      onClick={() => execFormat(b.cmd, b.val)}
                      title={b.label}
                      className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-surface transition-colors"
                    >
                      <b.icon className="w-4 h-4" />
                    </button>
                  ))}
                </div>
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={() => setDirty(true)}
                  data-placeholder="Write freely — ideas, learnings, quotes, meeting notes..."
                  className="rte-content p-4 bg-surface"
                />
              </div>
            </>
          )}
        </div>
      </div>
      </>
      )}
    </PageTransition>
  )
}
