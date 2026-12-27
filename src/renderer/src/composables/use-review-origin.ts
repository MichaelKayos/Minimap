import { computed, nextTick, ref, watch, shallowRef, useTemplateRef, type Ref } from 'vue'
import { useReviewChatStore } from '../stores/review-chat'
import type { Ticket } from '../../../shared/workflow/model'
import type { ReviewNote } from '../../../shared/workflow/review-notes'
import type { ExtraChange } from '../../../shared/workflow/extra-changes'
import type { useReviewOverview } from './use-review-overview'

/** Beim Wechsel aus dem Prüfchat die Notiz oder ihre ursprüngliche Diff-Zeile fokussieren. */
export function useReviewOrigin(
  props: { ticket: Ticket },
  state: ReturnType<typeof useReviewOverview>,
  tab: Ref<'overview' | 'changes' | 'notes' | 'runbook'>,
  extraFile: Ref<ExtraChange | undefined>
) {
  const { changes, notes, guide } = state
  const chat = useReviewChatStore()
  const root = useTemplateRef<HTMLElement>('reviewRoot')
  const initial = shallowRef<{ path: string; source: 'open' | 'committed' }>()
  function showOrigin(note: ReviewNote) {
    if (note.anchor.kind !== 'lines' || !changes.details) return false
    extraFile.value = undefined
    notes.originMissing = false
    notes.origin = note
    initial.value = { path: note.anchor.path, source: note.revision.startsWith('open:') ? 'open' : 'committed' }
    tab.value = 'changes'
    return true
  }
  function missingOrigin(note: ReviewNote) {
    const current = notes.notes.find((item) => item.id === note.id)
    if (!current && !notes.error && !notes.journal.length) return
    return current?.version !== note.version
  }
  async function focusNote(note: ReviewNote) {
    tab.value = 'notes'
    await nextTick()
    const target = Array.from(root.value?.querySelectorAll<HTMLElement>('[data-note-id]') ?? []).find(
      (item) => item.dataset['noteId'] === note.id
    )
    target?.focus()
  }
  const loading = computed(() => 'reason' in changes.summary && changes.summary.reason === 'loading')
  const unavailable = ref(false)
  watch([() => props.ticket.path, () => notes.journal] as const, ([path]) => void chat.refresh(path), {
    immediate: true
  })
  watch(
    [() => chat.origin, () => notes.notes, () => changes.summary] as const,
    async ([origin]) => {
      if (!origin || origin.path !== props.ticket.path) return
      const { note, line } = origin
      if (line && loading.value) return
      const missing = missingOrigin(note)
      if (missing === undefined) return
      if (guide.active) guide.leave()
      chat.origin = undefined
      unavailable.value = missing
      if (line && showOrigin(note)) return
      await focusNote(note)
    },
    { immediate: true }
  )
  watch(tab, (next) => {
    if (next !== 'changes') {
      extraFile.value = undefined
      initial.value = undefined
      notes.origin = undefined
      notes.originMissing = false
    }
  })

  return { chat, root, initial, unavailable }
}
