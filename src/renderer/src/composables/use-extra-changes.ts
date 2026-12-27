import { computed, reactive, ref, shallowRef, watch, type Ref } from 'vue'
import { useReviewWritesStore } from '../stores/review-writes'
import { api } from '../app/api'
import { fileKey } from '../git-bar/file-acceptance'
import { reviewFiles } from '../git-bar/review-files'
import type { TicketChanges } from './use-ticket-changes'
import type { TicketNotes } from './use-ticket-notes'
import type { Ticket } from '../../../shared/workflow/model'
import type { Assignment } from '../../../shared/workflow/assignment'
import { extraChanges, type ExtraChoice, type ExtraScope } from '../../../shared/workflow/extra-changes'

type Target = Pick<ExtraChoice, 'path' | 'source'>

async function stampOf(scope: ExtraScope, file: Target) {
  const patch = await api.git.reviewDiff({ path: scope.worktree, file: file.path, source: file.source })
  return patch && 'stamp' in patch ? patch.stamp : undefined
}

/**
 * Übernimmt die gespeicherten Entscheidungen, deren Datei noch denselben Stand hat. `false`: Die Entscheidungen
 * sind nicht lesbar.
 */
async function restoreDecisions(
  snapshot: ExtraScope,
  currentKeys: () => Set<string>,
  live: () => boolean,
  apply: (key: string, decision: ExtraChoice['decision']) => void
) {
  const saved = await api.workflow.extraChoices(snapshot)
  if ('reason' in saved) return false
  const current = currentKeys()
  for (const item of saved) {
    if (!live()) return true
    if (!current.has(fileKey(item))) continue
    const stamp = await stampOf(snapshot, item)
    if (live() && stamp === item.stamp) apply(fileKey(item), item.decision)
  }
  return true
}

export function useExtraChanges(
  ticket: () => Ticket,
  assignment: Readonly<Ref<{ original: Assignment | null } | undefined>>,
  changes: TicketChanges,
  notes: TicketNotes
) {
  const writes = useReviewWritesStore()
  const report = computed(() =>
    extraChanges(
      changes.details ? reviewFiles(changes.details) : [],
      assignment.value?.original ?? null,
      notes.notes,
      ticket().comments
    )
  )
  const scope = computed(() => {
    const head = changes.details?.head
    const worktree = changes.selected?.path
    if (!head || !worktree || !assignment.value) return
    return {
      ticket: ticket().path,
      assignment: assignment.value.original?.hash || ticket().hash || 'unknown',
      head,
      worktree
    }
  })
  const decisions = reactive(new Map<string, ExtraChoice['decision']>())
  const items = computed(() => report.value.items.map((item) => ({ ...item, decision: decisions.get(fileKey(item)) })))
  const open = computed(() => items.value.filter((item) => item.decision !== 'accept'))
  const suggestions = computed(() => report.value.suggestions)
  const ready = ref(false)
  const busy = shallowRef<string>()
  const failed = ref(false)

  watch(
    scope,
    async (snapshot, _, cleanup) => {
      let live = true
      cleanup(() => {
        live = false
      })
      decisions.clear()
      busy.value = undefined
      failed.value = false
      ready.value = false
      if (!snapshot) return
      try {
        const currentKeys = () => new Set(items.value.map(fileKey))
        const apply = (key: string, decision: ExtraChoice['decision']) => decisions.set(key, decision)
        const readable = await restoreDecisions(snapshot, currentKeys, () => live, apply)
        // Nicht lesbar ist nicht leer: keine Entscheidung zeigen, die dann überschrieben würde.
        if (!readable && live) failed.value = true
      } catch {
        if (live) failed.value = true
      } finally {
        if (live) ready.value = true
      }
    },
    { immediate: true, flush: 'sync' }
  )

  /** Sichert die Entscheidung mit dem Stand der Datei. `undefined`: Inzwischen gilt ein anderer Stand. */
  async function persist(snapshot: ExtraScope, file: Target, decision: ExtraChoice['decision']) {
    const stamp = await stampOf(snapshot, file)
    if (snapshot !== scope.value) return undefined
    if (!stamp) return false
    const choice = { path: file.path, source: file.source, stamp, decision }
    const saved = await writes.chooseExtra({ ...snapshot, choice })
    if (snapshot !== scope.value) return undefined
    return !!saved
  }
  async function choose(file: Target, decision: ExtraChoice['decision']) {
    const snapshot = scope.value
    if (!snapshot || busy.value || !ready.value) return false
    const key = fileKey(file)
    busy.value = key
    failed.value = false
    try {
      const saved = await persist(snapshot, file, decision)
      if (saved === undefined) return false
      if (!saved) {
        failed.value = true
        return false
      }
      if (decision === 'clear') decisions.delete(key)
      else decisions.set(key, decision)
      return true
    } catch {
      if (snapshot === scope.value) failed.value = true
      return false
    } finally {
      if (snapshot === scope.value) busy.value = undefined
    }
  }
  return reactive({ items, open, suggestions, ready, busy, failed, choose })
}
export type ExtraChanges = ReturnType<typeof useExtraChanges>
