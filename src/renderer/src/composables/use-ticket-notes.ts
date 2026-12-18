import { computed, ref, reactive, shallowReactive, shallowRef, watch, onScopeDispose } from 'vue'
import type { TicketChanges } from './use-ticket-changes'
import type { ReviewLine } from '../git-bar/review-files'
import type { Ticket } from '../../../shared/workflow/model'
import type { ReviewNote, ReviewNoteChange, ReviewNotes } from '../../../shared/workflow/review-notes'
import { useReviewWritesStore } from '../stores/review-writes'
import { api } from '../app/api'
import { staleReviewAnchor } from '../../../shared/workflow/review-notes'
import { draftKey, lineAnchor } from '../workflow/ticket-notes'

type Editor = {
  anchor: ReviewNote['anchor']
  revision: string
  text: string
  existing?: ReviewNote | undefined
  /** Die ID der neuen Notiz, einmal vergeben: Ein erneuter Versuch legt sie nicht doppelt an. */
  id?: string | undefined
}
const empty = (): ReviewNotes => ({ notes: [], journal: [] })

/** Eigene Warteschlange pro Ticket. Eine weitere Eingabe folgt der vom Hauptprozess vergebenen Version. */
function noteSession(path: string) {
  const writes = useReviewWritesStore()
  const state = shallowRef(empty())
  const error = ref<'changed' | 'unavailable' | 'invalid'>()
  let pending = Promise.resolve(true)
  async function run(change?: ReviewNoteChange) {
    try {
      const reply = change ? await writes.changeReviewNotes({ path, change }) : await api.workflow.reviewNotes(path)
      if (!reply) return false
      if ('reason' in reply) {
        error.value = reply.reason
        return false
      }
      state.value = reply
      error.value = undefined
      return true
    } catch {
      error.value = 'unavailable'
      return false
    }
  }
  function enqueue(work: () => Promise<boolean>) {
    pending = pending.then(work)
    return pending
  }
  const reload = () => enqueue(() => run())
  if (path) void reload()
  const editor = shallowRef<Editor>()
  const drafts = new Map<string, Editor>()
  let timer: ReturnType<typeof setTimeout> | undefined

  async function removeDraft(item: Editor, existing: ReviewNote) {
    if (!(await run({ kind: 'remove', id: existing.id, version: existing.version }))) return false
    item.existing = undefined
    return true
  }
  async function editDraft(item: Editor, existing: ReviewNote, text: string) {
    const result = await run({ kind: 'edit', id: existing.id, version: existing.version, text })
    if (result) item.existing = state.value.notes.find((n) => n.id === existing.id)
    return result
  }
  async function createDraft(item: Editor, text: string) {
    const id = (item.id ??= crypto.randomUUID())
    const result = await run({
      kind: 'create',
      id,
      note: { kind: 'draft', text, revision: item.revision, anchor: item.anchor }
    })
    if (!result) return false
    item.existing = state.value.notes.find((n) => n.id === id)
    // Lag die Notiz schon vor (verlorene Antwort), folgt der neuere Text als Änderung.
    return item.existing && item.existing.text !== text ? sync(item, text) : true
  }
  async function sync(item: Editor, text: string): Promise<boolean> {
    const existing = item.existing
    if (existing && existing.kind !== 'draft') return true
    if (!text.trim()) return existing ? removeDraft(item, existing) : true
    if (existing?.text === text) return true
    return existing ? editDraft(item, existing, text) : createDraft(item, text)
  }
  function flush() {
    clearTimeout(timer)
    const item = editor.value
    if (!item) return pending
    const text = item.text
    return enqueue(() => sync(item, text))
  }
  function open(anchor: ReviewNote['anchor'], revision: string, editing?: ReviewNote) {
    void flush()
    const key = draftKey(anchor, revision)
    const existing =
      editing ?? state.value.notes.find((n) => n.kind === 'draft' && draftKey(n.anchor, n.revision) === key)
    const item = existing && existing.kind !== 'draft' ? undefined : drafts.get(key)
    editor.value = item ?? shallowReactive({ anchor, revision, existing, text: existing?.text ?? '' })
    if (!existing || existing.kind === 'draft') drafts.set(key, editor.value)
  }
  function input(text: string) {
    if (!editor.value) return
    editor.value.text = text
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), 250)
  }
  function close() {
    void flush()
    editor.value = undefined
  }
  async function save() {
    const item = editor.value
    if (!item?.text.trim()) return false
    if (!(await flush())) return false
    const note = item.existing
    if (!note) return false
    const { id, version } = note
    const ok = await enqueue(() =>
      run(
        note.kind === 'draft'
          ? { kind: 'publish', id, version, as: 'note' }
          : { kind: 'edit', id, version, text: item.text }
      )
    )
    if (ok) {
      drafts.delete(draftKey(item.anchor, item.revision))
      if (editor.value === item) editor.value = undefined
    }
    return ok
  }
  async function remove(note: ReviewNote) {
    if (editor.value?.existing?.id === note.id) {
      clearTimeout(timer)
      editor.value = undefined
    }
    const ok = await enqueue(() => run({ kind: 'remove', id: note.id, version: note.version }))
    if (ok) drafts.delete(draftKey(note.anchor, note.revision))
    return ok
  }
  return reactive({
    state,
    error,
    editor,
    open,
    close,
    save,
    input,
    flush,
    remove,
    reload,
    change: (change: ReviewNoteChange) => enqueue(() => run(change))
  })
}

function referencedLines(rows: ReviewLine[], file: string, notes: ReviewNote[]) {
  const anchors = notes.flatMap(({ anchor }) => (anchor.kind === 'lines' && anchor.path === file ? [anchor] : []))
  return rows.filter((row) =>
    anchors.some((anchor) => {
      const n = row[anchor.side]
      return n !== null && n >= anchor.start && n <= anchor.end
    })
  )
}

/** Auch beim unmittelbaren Einstieg in den Notizreiter die ursprüngliche Seite prüfen.
 * Nur die betroffenen Dateien und dort nur die Zeilen der Bezüge merken. */
function inspectAnchors(
  notes: () => ReviewNote[],
  changes: () => TicketChanges | undefined,
  patches: Map<string, ReviewLine[]>
) {
  const references = computed(() => {
    const referenced = new Map<string, { source: 'open' | 'committed'; file: string }>()
    for (const note of notes()) {
      if (note.anchor.kind !== 'lines') continue
      const source = note.revision.startsWith('open:') ? 'open' : 'committed'
      referenced.set(source + ':' + note.anchor.path, { source, file: note.anchor.path })
    }
    return referenced
  })
  watch(
    [() => changes()?.details, references] as const,
    async ([details, files], _, cleanup) => {
      const path = changes()?.selected?.path
      if (!details || !path) return
      let live = true
      cleanup(() => {
        live = false
      })
      for (const [key, input] of files) {
        const result = await api.git.reviewDiff({ path, ...input }).catch(() => undefined)
        if (!live) return
        if (!result) continue
        const rows = 'reason' in result ? [] : result.hunks.flatMap((h) => h.lines)
        patches.set(key, referencedLines(rows, input.file, notes()))
      }
    },
    { immediate: true }
  )
}

export function useTicketNotes(ticket: () => Ticket | undefined, changes?: () => TicketChanges | undefined) {
  const patches = shallowReactive(new Map<string, ReviewLine[]>())
  const session = shallowRef(noteSession(ticket()?.path ?? ''))
  watch(
    () => ticket()?.path,
    (path) => {
      patches.clear()
      void session.value.flush()
      session.value = noteSession(path ?? '')
    },
    { flush: 'sync' }
  )
  onScopeDispose(() => void session.value.flush())
  const notes = computed(() => session.value.state.notes)
  const journal = computed(() => session.value.state.journal)
  if (changes) inspectAnchors(() => notes.value, changes, patches)
  function stale(note: ReviewNote) {
    const anchor = note.anchor
    if (anchor.kind !== 'lines') return false
    const lines = patches.get(note.revision.split(':')[0] + ':' + anchor.path)
    if (!lines) return false
    const range = lines.filter((line) => {
      const n = line[anchor.side]
      return n !== null && n >= anchor.start && n <= anchor.end
    })
    return staleReviewAnchor(anchor, lineAnchor(anchor.path, range, anchor.side) ?? null)
  }
  const selection = computed(() =>
    notes.value.filter((n) => n.status !== 'done' && (n.kind === 'draft' || n.kind === 'objection'))
  )
  return reactive({
    origin: shallowRef<ReviewNote>(),
    originMissing: ref(false),
    notes,
    journal,
    lastConfirmation: computed(() => session.value.state.lastConfirmation),
    selection,
    stale,
    patches,
    editor: computed(() => session.value.editor),
    error: computed(() => session.value.error),
    open: (anchor: ReviewNote['anchor'], revision?: string) =>
      session.value.open(anchor, revision || ticket()?.hash || 'ticket'),
    edit: (note: ReviewNote) => session.value.open(note.anchor, note.revision, note),
    input: (text: string) => session.value.input(text),
    close: () => session.value.close(),
    save: () => session.value.save(),
    remove: (note: ReviewNote) => session.value.remove(note),
    change: (change: ReviewNoteChange) => session.value.change(change),
    flush: () => session.value.flush(),
    reload: () => session.value.reload()
  })
}
export type TicketNotes = ReturnType<typeof useTicketNotes>
