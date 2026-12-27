import { computed, reactive, ref, shallowRef, watch } from 'vue'
import type { Ticket } from '../../../shared/workflow/model'
import type { WorktreeDetails } from '../../../shared/git/worktree-details'
import type { FileReview, ReviewPosition } from '../../../shared/git/file-review'
import { useReviewWritesStore } from '../stores/review-writes'
import { api } from '../app/api'
import { reviewFiles, type ReviewFile } from '../git-bar/review-files'
import { fileKey, criterionIndex, type FileStatus } from '../git-bar/file-acceptance'
import { reportError } from '../errors/report-error'

type Version = FileReview['accepted'][number]

/** Nur bereits bestätigte oder zuletzt geöffnete Fassungen beim Wiedereinstieg nachlesen. */
async function verify(worktree: string, files: ReviewFile[], state: FileReview, live: () => boolean) {
  const wanted = new Set(state.accepted.map(fileKey))
  if (state.position) wanted.add(fileKey(state.position))
  const stamps = new Map<string, string>()
  for (const file of files) {
    if (!live()) break
    const key = fileKey(file)
    if (!wanted.has(key)) continue
    const patch = await api.git.reviewDiff({ path: worktree, file: file.path, source: file.source })
    if ('stamp' in patch && patch.stamp) stamps.set(key, patch.stamp)
  }
  return stamps
}

export function useFileAcceptance(
  ticket: () => Ticket | undefined,
  path: () => string | undefined,
  details: () => WorktreeDetails | undefined
) {
  const writes = useReviewWritesStore()
  const ready = ref(false)
  const files = computed(() => {
    const data = details()
    return data ? reviewFiles(data) : []
  })
  const versions = reactive(new Map<string, string>())
  const accepted = reactive(new Map<string, Version>())
  const position = shallowRef<ReviewPosition | null>(null)
  const scope = computed(() => ({ ticket: ticket()?.path ?? '', worktree: path() ?? '' }))
  const failed = ref(false)
  /** Gespeicherte Abnahmen nicht lesbar: Dann schreibt nichts darüber, bis ein neuer Stand sie liest. */
  const unavailable = ref(false)
  function status(file: ReviewFile): FileStatus {
    const key = fileKey(file)
    const saved = accepted.get(key)
    if (!saved) return 'open'
    return versions.get(key) === saved.stamp ? 'accepted' : 'changed'
  }
  const count = computed(() => files.value.filter((file) => status(file) === 'accepted').length)
  const progress = computed(() => ({
    ready: ready.value,
    total: files.value.length,
    accepted: count.value,
    position: position.value
  }))

  function reset() {
    ready.value = false
    position.value = null
    versions.clear()
    accepted.clear()
    failed.value = false
    unavailable.value = false
  }
  /** Übernimmt den gelesenen Stand; die zuletzt geöffnete Datei nur, wenn sie unverändert ist. */
  function adopt(saved: FileReview, stamps: Map<string, string>) {
    for (const [key, stamp] of stamps) versions.set(key, stamp)
    for (const item of saved.accepted) accepted.set(fileKey(item), item)
    if (saved.position && stamps.get(fileKey(saved.position)) === saved.position.stamp) position.value = saved.position
  }

  watch(
    [files, () => scope.value.ticket, path] as const,
    async ([list, id, worktree], _, cleanup) => {
      let live = true
      cleanup(() => {
        live = false
      })
      reset()
      if (!list.length || !id || !worktree) return
      try {
        const saved = await api.git.fileReview({ ticket: id, worktree })
        if (!live) return
        if (saved && 'reason' in saved) {
          unavailable.value = true
          return
        }
        if (!saved) return
        const stamps = await verify(worktree, list, saved, () => live)
        if (live) adopt(saved, stamps)
      } catch (error) {
        reportError('Dateiprüfung lesen', error)
        if (live) unavailable.value = true
      } finally {
        if (live) ready.value = true
      }
    },
    { immediate: true }
  )

  function save() {
    if (!ready.value || unavailable.value) return
    const state = { accepted: [...accepted.values()].map((entry) => ({ ...entry })), position: position.value }
    void writes.saveFileReview({ ...scope.value, state }).then(
      (ok) => {
        failed.value = ok === false
      },
      (error) => {
        failed.value = true
        reportError('Dateiprüfung merken', error)
      }
    )
  }
  function toggle(file: ReviewFile) {
    const key = fileKey(file)
    const stamp = versions.get(key)
    if (!stamp || !ready.value || unavailable.value) return
    if (status(file) === 'accepted') accepted.delete(key)
    else accepted.set(key, { path: file.path, source: file.source, stamp })
    save()
  }
  function remember(next: ReviewPosition) {
    const key = fileKey(next)
    versions.set(key, next.stamp)
    position.value = next
    save()
  }
  const groups = computed(() => {
    const value = ticket()
    const index = new Map<string, number>()
    if (value)
      for (const file of files.value) {
        const at = criterionIndex(value, file)
        index.set(fileKey(file), at < 0 ? value.criteria.length : at)
      }
    return index
  })
  const group = (file: ReviewFile) => groups.value.get(fileKey(file)) ?? 0
  const heading = (file: ReviewFile) => ticket()?.criteria[group(file)]?.label
  return reactive({ ready, failed, unavailable, position, status, progress, toggle, remember, group, heading })
}
export type FileAcceptance = ReturnType<typeof useFileAcceptance>
