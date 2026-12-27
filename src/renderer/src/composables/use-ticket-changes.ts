import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { reviewVersion } from '../preview/review-anchor'
import { ticketWorktrees, changeSummary, patchVersion } from '../../../shared/git/ticket-changes'
import type { WorktreeDetails } from '../../../shared/git/worktree-details'
import { withoutReviewArtifacts } from '../../../shared/git/review-artifacts'
import type { Ticket } from '../../../shared/workflow/model'
import { api } from '../app/api'
import { useWorkflowSessionsStore } from '../stores/workflow-sessions'
import { useRepositoryState } from './use-repository-state'
import { useFileAcceptance } from './use-file-acceptance'
import { m } from './use-i18n'

type Summary = ReturnType<typeof changeSummary> | { reason: 'no-worktree' | 'choose' | 'loading' | 'unreadable' }

function summaryLabel(summary: Summary) {
  const { gitBar, environment } = m()
  const words = gitBar.review
  if (!('reason' in summary)) return words.total(gitBar.details.files(summary.files), summary.added, summary.deleted)
  switch (summary.reason) {
    case 'no-worktree':
      return words.noWorktree
    case 'choose':
      return words.chooseWorktree
    case 'loading':
      return environment.worktree.details.reading
    case 'incomplete':
      return words.incomplete
    case 'unknown-base':
    case 'unreadable':
      return words.reason[summary.reason]
  }
}

/** Die Statusliste enthält keine Zeilenzahlen. Nur offene Dateien benötigen einen weiteren Vergleich. */
export async function withOpenLines(path: string, details: WorktreeDetails, live: () => boolean) {
  const stamps: (string | null)[] = []
  const counts = new Map<string, { added: number; deleted: number }>()
  for (const file of details.uncommitted ?? []) {
    if (!live()) return
    const patch = await api.git.reviewDiff({ path, file: file.path, source: 'open' })
    if ('reason' in patch || patch.binary) {
      stamps.push(null)
      continue
    }
    stamps.push(patch.stamp ?? null)
    const lines = patch.hunks.flatMap((hunk) => hunk.lines)
    counts.set(file.path, {
      added: lines.filter((line) => line.kind === 'added').length,
      deleted: lines.filter((line) => line.kind === 'removed').length
    })
  }
  const version = await patchVersion(path, details, stamps, reviewVersion)
  return { total: changeSummary(details, counts), ...version, partial: !!version.partialFingerprint }
}

async function readDetails(path: string) {
  const result = await api.git.worktreeDetails({ path })
  if (!result.ok) return { reason: result.reason === 'unknown' ? 'no-worktree' : 'unreadable' } as const
  if (!result.files || !result.head) return { reason: 'unknown-base' } as const
  return result
}

/** Eigener Lesestand pro Ticketansicht, unabhängig vom Worktree unter dem Session-Raster. */
export function useTicketSummary(ticket: () => Ticket | undefined) {
  const { worktrees: repositoryTrees } = useRepositoryState()
  const sessions = useWorkflowSessionsStore()
  const worktrees = computed(() => {
    const value = ticket()
    return value ? ticketWorktrees(value, repositoryTrees.value, sessions.findSession) : []
  })
  const choice = ref('')
  const selected = computed(() =>
    worktrees.value.length === 1 ? worktrees.value[0] : worktrees.value.find((item) => item.path === choice.value)
  )
  const read = ref(0)
  const refresh = () => read.value++
  const fingerprint = ref<string>()
  const partialFingerprint = ref<string>()
  const partial = computed(() => !!partialFingerprint.value)
  const details = shallowRef<WorktreeDetails>()
  const summary = shallowRef<Summary>({ reason: 'no-worktree' })
  const label = computed(() => summaryLabel(summary.value))
  async function loadDetails(path: string, live: () => boolean) {
    summary.value = { reason: 'loading' }
    try {
      const result = await readDetails(path)
      if (!live()) return
      if ('reason' in result) {
        summary.value = result
        return
      }
      // Urteil, Belege und Review-Bugs im Worktree sind Minimaps eigene Prüfartefakte (Q73):
      // Sie sind weder offener Code noch Teil des geprüften Stands.
      const current = ticket()
      const reviewed = current ? withoutReviewArtifacts(result, current.path) : result
      details.value = reviewed
      const total = await withOpenLines(path, reviewed, live)
      if (live() && total) {
        fingerprint.value = total.fingerprint
        partialFingerprint.value = total.partialFingerprint
        summary.value = total.total
      }
    } catch {
      if (live()) summary.value = { reason: details.value ? 'incomplete' : 'unreadable' }
    }
  }
  const select = (path: string) => {
    choice.value = path
  }
  watch(
    () => ticket()?.path,
    () => select(''),
    { flush: 'sync' }
  )
  watch(
    [selected, () => ticket()?.path, repositoryTrees, () => worktrees.value.length, read] as const,
    async ([tree], _, cleanup) => {
      let live = true
      cleanup(() => {
        live = false
      })
      details.value = undefined
      fingerprint.value = undefined
      partialFingerprint.value = undefined
      if (!tree) {
        summary.value = { reason: worktrees.value.length ? 'choose' : 'no-worktree' }
        return
      }
      if (!tree.base) {
        summary.value = { reason: 'unknown-base' }
        return
      }
      await loadDetails(tree.path, () => live)
    },
    { immediate: true }
  )
  return { worktrees, selected, details, summary, label, select, refresh, fingerprint, partialFingerprint, partial }
}

export function useTicketChanges(ticket: () => Ticket | undefined) {
  const state = useTicketSummary(ticket)
  const review = useFileAcceptance(
    ticket,
    () => state.selected.value?.path,
    () => state.details.value
  )
  const progress = computed(() => review.progress)
  return reactive({ ...state, review, progress })
}
export type TicketChanges = ReturnType<typeof useTicketChanges>
