import { computed, inject, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { reviewUndo } from './use-review-undo'
import { api } from '../app/api'
import { useEditingStore } from '../stores/editing'
import type { DocumentChange, DocumentDiff } from '../preview/document-diff'
import { reviewText, revertChange, changeAnchor } from '../preview/review-change'
import { mergeMarkdown } from '../preview/markdown-merge'

export interface ReviewContext {
  path: string
  diskHash: string | null
  diff: DocumentDiff
  change: DocumentChange | undefined
}

export function useChangeReview(props: ReviewContext, replace: (text: string) => void) {
  const editing = useEditingStore()
  const busy = ref(false)
  const problem = ref<'changed' | 'failed' | 'overlap' | 'quote'>()
  const message = ref<'oneDone' | 'allDone' | 'reverted' | 'undone' | 'commented'>()
  const undo = inject(reviewUndo, shallowRef())
  const reviewed = ref(new Set<DocumentChange>())
  const checked = computed(() => !!props.change && reviewed.value.has(props.change))
  let active = true
  onScopeDispose(() => {
    active = false
  })
  watch(
    () => props.diff,
    () => {
      reviewed.value.clear()
    }
  )

  async function run(task: () => Promise<void>) {
    if (busy.value) return
    busy.value = true
    problem.value = undefined
    message.value = undefined
    try {
      await task()
    } catch {
      problem.value = 'failed'
    } finally {
      busy.value = false
    }
  }

  async function previous(path: string) {
    const list = await editing.history({ action: 'list', path })
    if ('reason' in list) return undefined
    const reviewed = list.entries.find((entry) => entry.path === path && entry.kind === 'review')
    if (!reviewed) return { id: null, text: undefined }
    const result = await editing.history({ action: 'open', path, id: reviewed.id })
    if ('reason' in result || result.text === undefined) return undefined
    return { id: reviewed.id, text: result.text }
  }

  async function approve(all: boolean) {
    const { path, change, diff } = props
    if (!change) return
    const last = await previous(path)
    if (!last) {
      problem.value = 'failed'
      return
    }
    const next = all ? diff.right.join('\n') : reviewText(diff, change)
    const combined =
      !all && last.text !== undefined
        ? mergeMarkdown(diff.left.join('\n'), last.text, next)
        : { text: next, conflicts: 0 }
    if (combined.conflicts) {
      problem.value = 'overlap'
      return
    }
    if (!active || diff !== props.diff) {
      problem.value = 'changed'
      return
    }
    const result = await editing.history({
      action: 'checkpoint',
      kind: 'review',
      path,
      text: combined.text,
      expected: last.id
    })
    if ('reason' in result) {
      problem.value = 'failed'
      return
    }
    if (diff !== props.diff) return
    if (all) reviewed.value = new Set(diff.changes)
    else reviewed.value.add(change)
    message.value = all ? 'allDone' : 'oneDone'
  }

  async function revert(backward: boolean) {
    const { path, diskHash, change, diff } = props
    const current = diff.right.join('\n')
    const previous = undo.value
    if (!diskHash || (backward && previous?.after !== current)) {
      problem.value = 'changed'
      return
    }
    const ok = await api.preview.markdownCurrent({ path, expectedHash: diskHash })
    if (!active || !ok || props.diskHash !== diskHash || props.diff !== diff || props.change !== change) {
      problem.value = 'changed'
      return
    }
    if (backward && previous) {
      replace(previous.before)
      undo.value = undefined
      message.value = 'undone'
    } else if (change) {
      const after = revertChange(diff, change)
      undo.value = { before: current, after }
      replace(after)
      message.value = 'reverted'
    }
  }

  async function comment(body: string) {
    const { change, diff, path } = props
    if (!change) return
    const anchor = await changeAnchor(diff, change)
    if (!anchor) {
      problem.value = 'quote'
      return
    }
    if (!active || diff !== props.diff || change !== props.change) {
      problem.value = 'changed'
      return
    }
    const saved = await editing.saveReviewNote({ action: 'create', kind: 'comment', path, body, anchor })
    if ('reason' in saved) {
      if (saved.reason !== 'cancelled') problem.value = 'failed'
      return
    }
    message.value = 'commented'
  }
  return {
    busy,
    problem,
    message,
    checked,
    undo,
    approve: (all: boolean) => run(() => approve(all)),
    revert: (backward: boolean) => run(() => revert(backward)),
    comment: (body: string) => run(() => comment(body))
  }
}
