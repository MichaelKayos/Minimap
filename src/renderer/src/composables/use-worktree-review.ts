import { computed, ref, shallowRef, watch } from 'vue'
import { api } from '../app/api'
import { reviewFiles, type ReviewFile, contextGaps } from '../git-bar/review-files'
import type { WorktreeDetails } from '../../../shared/git/worktree-details'
import type { ReviewDiff } from '../../../shared/git/review-diff'
import { reportError } from '../errors/report-error'

interface ReviewInput {
  worktree: string
  initial?: Pick<ReviewFile, 'path' | 'source'> | undefined
  details?: WorktreeDetails | undefined
}
type Answer = Awaited<ReturnType<typeof api.git.worktreeText>>

export function useWorktreeReview(props: ReviewInput) {
  const files = shallowRef<ReviewFile[]>([])
  const head = ref('')
  const index = ref(0)
  const current = computed(() => files.value[index.value])
  const patch = shallowRef<ReviewDiff>()
  const text = shallowRef<Answer>()
  const fileMode = ref(false)
  const showFile = computed(() => fileMode.value && !!current.value && current.value.change !== 'deleted')
  const view = computed(() => (patch.value && 'hunks' in patch.value ? patch.value : undefined))
  const content = computed(() => (text.value && 'text' in text.value ? text.value.text : undefined))
  const gaps = computed(() => {
    const file = current.value
    if (!file || !view.value || !content.value) return []
    // Offene Zeilen dürfen nicht als unveränderter Kontext des Commits erscheinen.
    if (
      file.source === 'committed' &&
      files.value.some((other) => other.source === 'open' && (other.path === file.path || other.from === file.path))
    )
      return []
    return contextGaps(view.value, content.value)
  })
  const reason = computed(() => {
    const value = showFile.value ? text.value : patch.value
    return value && 'reason' in value ? value.reason : undefined
  })

  watch(
    [() => props.worktree, () => props.details, () => props.initial?.path, () => props.initial?.source] as const,
    async ([path, details], _, cleanup) => {
      const initial = props.initial
      let live = true
      cleanup(() => {
        live = false
      })
      files.value = []
      patch.value = undefined
      head.value = ''
      try {
        const result = details ?? (await api.git.worktreeDetails({ path }))
        if (!live) return
        if ('reason' in result) {
          patch.value = { reason: result.reason === 'unknown' ? 'unknown-worktree' : 'unreadable' }
          return
        }
        const list = reviewFiles(result)
        const at = initial ? list.findIndex((file) => file.path === initial.path && file.source === initial.source) : 0
        if (at < 0 || !list.length) {
          patch.value = { reason: result.files === null ? 'unknown-base' : 'unreadable' }
          return
        }
        head.value = result.head?.slice(0, 8) ?? ''
        index.value = at
        files.value = list
      } catch (error) {
        if (live) patch.value = { reason: 'unreadable' }
        reportError('Dateiliste des Worktrees lesen', error)
      }
    },
    { immediate: true }
  )

  watch(
    current,
    async (file, _, cleanup) => {
      text.value = undefined
      if (!file) return
      patch.value = undefined
      let live = true
      cleanup(() => {
        live = false
      })
      const input = { path: props.worktree, file: file.path, source: file.source }
      try {
        const [diff, read] = await Promise.all([
          api.git.reviewDiff(input),
          file.change === 'deleted' ? undefined : api.git.worktreeText(input)
        ])
        if (live) {
          patch.value = diff
          text.value = read
        }
      } catch (error) {
        if (live) text.value = patch.value = { reason: 'unreadable' }
        reportError('Prüfdiff lesen', error)
      }
    },
    { immediate: true }
  )
  return { files, head, index, current, view, gaps, reason, content, fileMode, showFile }
}
