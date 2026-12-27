import { nextTick, ref, watch } from 'vue'
import type { PullRequest } from '../../../shared/pull-requests'
import { priorityGroup, shift } from '../pull-requests/list'
import { usePullRequestsStore } from '../stores/pull-requests'

const dragType = 'application/x-minimap-pr-rank'

export function usePrRanking(rows: () => PullRequest[], favorites = false) {
  const store = usePullRequestsStore()
  const editing = ref<string>()
  const moving = ref<string>()
  const marker = ref<{ id: string; after: boolean }>()
  const changed = ref<string>()
  const peers = (pr: PullRequest) => (favorites ? rows().map((p) => p.id) : priorityGroup(rows(), pr, store.grouped))

  function finish() {
    moving.value = undefined
    marker.value = undefined
  }
  watch([rows, () => store.grouped], () => {
    editing.value = undefined
    changed.value = undefined
    finish()
  })

  async function move(pr: PullRequest, to: number) {
    const ids = shift(peers(pr), pr.id, to)
    if (!ids || !(await store.change({ kind: favorites ? 'favorite-order' : 'rank', ids }))) return
    changed.value = pr.id
    await nextTick()
    const handle = document.getElementById((favorites ? 'favorite-rank-' : 'pr-rank-') + pr.id)
    handle?.focus({ preventScroll: true })
    handle?.scrollIntoView?.({ block: 'nearest' })
  }

  function step(pr: PullRequest, delta: number) {
    void move(pr, peers(pr).indexOf(pr.id) + delta)
  }

  function start(event: DragEvent, pr: PullRequest) {
    const data = event.dataTransfer
    if (!data || peers(pr).length < 2) {
      event.preventDefault()
      return
    }
    moving.value = pr.id
    editing.value = undefined
    data.effectAllowed = 'move'
    data.setData(dragType, pr.id)
    if (event.currentTarget instanceof HTMLElement && event.currentTarget.parentElement)
      data.setDragImage(event.currentTarget.parentElement, 20, 20)
  }

  function over(event: DragEvent, pr: PullRequest) {
    marker.value = undefined
    if (!moving.value || !event.dataTransfer?.types.includes(dragType) || !(event.currentTarget instanceof HTMLElement))
      return
    const ids = peers(pr)
    const from = ids.indexOf(moving.value)
    if (from < 0 || !ids.includes(pr.id)) return
    event.preventDefault()
    const bounds = event.currentTarget.getBoundingClientRect()
    const after = event.clientY >= bounds.top + bounds.height / 2
    const gap = ids.indexOf(pr.id) + Number(after)
    if (gap === from || gap === from + 1) return
    event.dataTransfer.dropEffect = 'move'
    marker.value = { id: pr.id, after }
  }

  function drop(event: DragEvent, pr: PullRequest) {
    event.preventDefault()
    const source = rows().find((p) => p.id === moving.value)
    if (source && marker.value?.id === pr.id && event.dataTransfer?.getData(dragType) === source.id) {
      const ids = peers(pr)
      const gap = ids.indexOf(pr.id) + Number(marker.value.after)
      void move(source, gap - Number(ids.indexOf(source.id) < gap))
    }
    finish()
  }
  return { editing, moving, marker, changed, peers, move, step, start, over, drop, finish }
}
