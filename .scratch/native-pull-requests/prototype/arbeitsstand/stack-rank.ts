import { computed, nextTick, ref, watch } from 'vue'

interface Candidate {
  id: number
  name: string
  merged: boolean
  stage: number
}

const dragType = 'application/x-minimap-pr-rank'

// Die Reihenfolge gehört zur Übersicht. Arbeitsstand, Favoriten und Branch-Basis bleiben unabhängig.
export function useStackRank<T extends Candidate>(all: () => T[], filtered: () => T[], board: () => boolean) {
  const order = ref<number[]>([])
  const active = computed(() => {
    const open = all().filter((p) => !p.merged)
    const previous = new Map(order.value.map((id, i) => [id, i]))
    const index = (pr: T) => previous.get(pr.id) ?? previous.size
    return open.sort((a, b) => index(a) - index(b))
  })
  const ranks = computed(() => new Map(active.value.map((p, i) => [p.id, i + 1])))
  const rows = computed(() => {
    const visible = new Set(filtered().map((p) => p.id))
    return [...active.value.filter((p) => visible.has(p.id)), ...filtered().filter((p) => p.merged)]
  })
  const editing = ref<number>()
  const moving = ref<number>()
  const marker = ref<{ id: number; after: boolean }>()
  const feedback = ref('')
  function peers(pr: T) {
    return rows.value.filter((p) => !p.merged && (!board() || p.stage === pr.stage))
  }
  function finish() {
    moving.value = undefined
    marker.value = undefined
  }
  watch([filtered, board], () => {
    editing.value = undefined
    finish()
    feedback.value = ''
  })
  function move(pr: T, position: number) {
    const group = peers(pr)
    const from = group.indexOf(pr)
    if (from < 0 || position === from || position < 0 || position >= group.length) return
    const slots = new Set(group.map((p) => p.id))
    group.splice(from, 1)
    group.splice(position, 0, pr)
    // Nur sichtbare Plätze neu besetzen. Verdeckte PRs behalten ihren absoluten Rang.
    let index = 0
    order.value = active.value.map((p) => (slots.has(p.id) ? group[index++]!.id : p.id))
    feedback.value = pr.name + ' · Rang ' + ranks.value.get(pr.id) + ' von ' + active.value.length
    nextTick(() => {
      const grip = document.getElementById('rank-' + pr.id)
      grip?.focus({ preventScroll: true })
      grip?.scrollIntoView({ block: 'nearest' })
    })
  }
  function step(pr: T, delta: number) {
    move(pr, peers(pr).indexOf(pr) + delta)
  }
  function start(event: DragEvent, pr: T) {
    if (!event.dataTransfer || pr.merged || peers(pr).length < 2) {
      event.preventDefault()
      return
    }
    editing.value = undefined
    moving.value = pr.id
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData(dragType, String(pr.id))
    const row = (event.currentTarget as HTMLElement).closest('.item')
    if (row) event.dataTransfer.setDragImage(row, 20, 20)
  }
  function over(event: DragEvent, pr: T) {
    marker.value = undefined
    if (moving.value === undefined || pr.merged || !event.dataTransfer?.types.includes(dragType)) return
    const group = peers(pr)
    const from = group.findIndex((p) => p.id === moving.value)
    if (from < 0) return
    event.preventDefault()
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const after = event.clientY >= bounds.top + bounds.height / 2
    const gap = group.indexOf(pr) + Number(after)
    if (gap === from || gap === from + 1) return
    event.dataTransfer.dropEffect = 'move'
    marker.value = { id: pr.id, after }
  }
  function drop(event: DragEvent, pr: T) {
    event.preventDefault()
    const group = peers(pr)
    const from = group.findIndex((p) => p.id === moving.value)
    if (from !== -1 && marker.value?.id === pr.id && event.dataTransfer?.getData(dragType) === String(moving.value)) {
      const gap = group.indexOf(pr) + Number(marker.value.after)
      move(group[from]!, gap - Number(from < gap))
    }
    finish()
  }
  return { ranks, rows, editing, moving, marker, feedback, peers, move, step, start, over, drop, finish }
}
