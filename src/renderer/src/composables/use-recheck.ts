import { computed, reactive, ref, shallowRef, watch } from 'vue'
import type { Ticket } from '../../../shared/workflow/model'
import type { ReturnSnapshot } from '../../../shared/workflow/return-history'
import { correctionRows, newAnswers } from '../../../shared/workflow/recheck'
import type { TicketNotes } from './use-ticket-notes'
import type { TicketChanges } from './use-ticket-changes'
import { api } from '../app/api'
import { useReviewChatStore } from '../stores/review-chat'

export function useRecheck(
  ticket: () => Ticket,
  notes: TicketNotes,
  changes: TicketChanges,
  mode: 'review' | 'preview' = 'review'
) {
  const entries = shallowRef<ReturnSnapshot[]>([])
  const latest = computed(() => entries.value.at(-1))
  const original = computed(() => entries.value.find((entry) => entry.original)?.original)
  const loading = ref(true)
  const unavailable = ref(false)
  const files = shallowRef<string[] | null>(null)
  const chat = useReviewChatStore()
  watch(
    [() => ticket().path, () => ticket().hash] as const,
    async ([path], _, cleanup) => {
      let active = true
      cleanup(() => {
        active = false
      })
      loading.value = true
      entries.value = []
      unavailable.value = false
      const history = await api.workflow.returnHistory(path).catch(() => ({ reason: 'unavailable' }))
      if (!active) return
      loading.value = false
      if (history && 'entries' in history) entries.value = history.entries
      else unavailable.value = !!history
    },
    { immediate: true }
  )
  const answers = computed(() => {
    const current = chat.thread(ticket().path)
    if (!latest.value || !current) return []
    const saved = latest.value.chat?.reference
    if (saved && (saved.environment !== current.reference.environment || saved.threadId !== current.reference.threadId))
      return []
    return newAnswers(latest.value, current.messages)
  })
  const rows = computed(() => (latest.value ? correctionRows(entries.value, notes.notes, ticket().comments) : []))
  const ready = computed(() => rows.value.filter((row) => row.note.status === 'ready'))
  const done = computed(() => rows.value.filter((row) => row.note.status === 'done'))
  const open = computed(() => rows.value.filter((row) => row.note.status !== 'ready' && row.note.status !== 'done'))
  const failed = ref(false)
  const busy = ref(false)
  watch(rows, async (all) => {
    if (mode === 'preview') return
    const targets = all.filter((row) => row.report).map(({ note }) => ({ id: note.id, version: note.version }))
    if (targets.length) failed.value = !(await notes.change({ kind: 'correct', targets }))
  })
  watch(
    [latest, () => changes.details, () => changes.selected?.path] as const,
    async ([previous, details, worktree], _, cleanup) => {
      let active = true
      cleanup(() => {
        active = false
      })
      files.value = null
      if (!previous?.code?.complete || previous.code.worktree !== worktree || !details?.head) return
      const result = await api.workflow
        .recheckFiles({ path: ticket().path, id: previous.id, head: details.head })
        .catch(() => null)
      if (active) files.value = result
    }
  )
  async function confirm(id?: string) {
    if (busy.value) return false
    const targets = ready.value
      .filter((row) => !id || id === row.note.id)
      .map(({ note }) => ({ id: note.id, version: note.version }))
    if (!targets.length) return false
    busy.value = true
    failed.value = !(await notes.change({ kind: 'confirm', targets }))
    busy.value = false
    return !failed.value
  }
  async function undo() {
    if (!notes.lastConfirmation || busy.value) return false
    busy.value = true
    failed.value = !(await notes.change({ kind: 'undoConfirm', targets: notes.lastConfirmation }))
    busy.value = false
    return !failed.value
  }
  return reactive({
    latest,
    loading,
    original,
    answers,
    files,
    ready,
    open,
    done,
    confirm,
    undo,
    busy,
    failed,
    unavailable,
    undoable: computed(
      () =>
        !!notes.lastConfirmation?.length &&
        notes.lastConfirmation.every(
          (target) => !latest.value?.notes.some((note) => note.id === target.id && note.version >= target.version)
        )
    )
  })
}
export type Recheck = ReturnType<typeof useRecheck>
