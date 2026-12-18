import { computed, ref, watch, onBeforeUnmount, type Ref } from 'vue'
import { fileKey, matches, nextOpen } from '../git-bar/file-acceptance'
import type { FileAcceptance } from './use-file-acceptance'
import type { useWorktreeReview } from './use-worktree-review'
import type { ReviewPosition } from '../../../shared/git/file-review'
import type { ReviewFile } from '../git-bar/review-files'

export function useReviewNavigation(
  model: ReturnType<typeof useWorktreeReview>,
  review: FileAcceptance | undefined,
  scrollArea: Readonly<Ref<HTMLElement | null>>,
  initial?: Pick<ReviewFile, 'source' | 'path'>
) {
  const { files, index, current, fileMode, view } = model
  const saved = review?.position
  const query = ref(saved?.query ?? '')
  const filter = ref<ReviewPosition['filter']>(saved?.filter ?? 'all')
  const group = ref<ReviewPosition['group']>(saved?.group ?? 'file')
  const found = computed(() =>
    review
      ? matches(
          files.value,
          { query: query.value, filter: filter.value, group: group.value },
          review.status,
          review.group
        )
      : files.value
  )
  const at = computed(() => (current.value ? found.value.indexOf(current.value) : -1))
  const next = computed(() =>
    review && current.value
      ? nextOpen(
          matches(files.value, { query: query.value, filter: 'all', group: group.value }, review.status, review.group),
          current.value,
          review.status,
          found.value
        )
      : undefined
  )
  const stamp = computed(() => view.value?.stamp)
  function select(file: ReviewFile) {
    index.value = files.value.indexOf(file)
  }
  function reset() {
    query.value = ''
    filter.value = 'all'
  }
  if (saved && review) {
    const chosen = initial ?? saved
    const file = files.value.find((entry) => fileKey(entry) === fileKey(chosen))
    if (file) {
      select(file)
      if (!found.value.includes(file)) reset()
      if (fileKey(file) === fileKey(saved)) fileMode.value = saved.fileMode
    }
  }
  // Nur eine neue Suche wechselt die Auswahl. Bestätigen darf den offenen Diff nie verlassen.
  watch([query, filter], () => {
    const first = found.value[0]
    if (first && at.value < 0) select(first)
  })

  let timer: ReturnType<typeof setTimeout> | undefined
  function remember() {
    clearTimeout(timer)
    timer = undefined
    const file = current.value
    if (!review || !file || !stamp.value) return
    review.remember({
      path: file.path,
      source: file.source,
      stamp: stamp.value,
      scroll: Math.max(0, scrollArea.value?.scrollTop ?? 0),
      fileMode: fileMode.value,
      query: query.value,
      filter: filter.value,
      group: group.value
    })
  }
  function scrolled() {
    if (!review) return
    clearTimeout(timer)
    timer = setTimeout(remember, 150)
  }
  let restore = saved
  watch(
    [view, fileMode, query, filter, group],
    () => {
      if (!stamp.value || !current.value) return
      if (restore && scrollArea.value && restore.stamp === stamp.value && fileKey(restore) === fileKey(current.value))
        scrollArea.value.scrollTop = restore.scroll
      restore = null
      remember()
    },
    { flush: 'post' }
  )
  onBeforeUnmount(() => {
    if (timer) remember()
  })
  return { query, filter, group, found, at, next, stamp, scrolled, select }
}
