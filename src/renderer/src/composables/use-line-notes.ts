import { computed, ref, watch, nextTick, type Ref } from 'vue'
import { lineAnchor } from '../workflow/ticket-notes'
import type { ReviewLine } from '../git-bar/review-files'
import type { useWorktreeReview } from './use-worktree-review'
import type { TicketNotes } from './use-ticket-notes'

type Origin = NonNullable<TicketNotes['origin']>
function locate(lines: ReviewLine[], anchor: Extract<Origin['anchor'], { kind: 'lines' }>) {
  const at = lines.findIndex((row) => row[anchor.side] === anchor.start)
  return at >= 0 && lines[at]?.text === anchor.text.split('\n')[0] ? at : -1
}
export function useLineNotes(
  model: ReturnType<typeof useWorktreeReview>,
  notes: TicketNotes | undefined,
  area: Readonly<Ref<HTMLElement | null>>
) {
  const { current, view } = model
  const rows = computed(() => view.value?.hunks.flatMap((hunk) => hunk.lines) ?? [])
  const indexes = computed(() => new Map(rows.value.map((row, i) => [row, i])))
  const active = ref(0)
  const first = ref(0)
  const revision = computed(() => current.value?.source + ':' + (view.value?.stamp ?? model.head.value))
  watch(rows, (lines) => {
    active.value = first.value = 0
    if (current.value && notes && view.value) notes.patches.set(current.value.source + ':' + current.value.path, lines)
  })
  function originRow(lines: ReviewLine[], anchor: Extract<Origin['anchor'], { kind: 'lines' }>, stamp: string) {
    if (current.value?.path !== anchor.path || revision.value !== stamp) return -1
    return locate(lines, anchor)
  }
  if (notes)
    watch([rows, () => notes.origin] as const, async ([lines, note]) => {
      if (!note || !view.value || note.anchor.kind !== 'lines') return
      const at = originRow(lines, note.anchor, note.revision)
      if (at < 0) {
        notes.originMissing = true
        notes.origin = undefined
        return
      }
      model.fileMode.value = false
      active.value = first.value = at
      notes.origin = undefined
      await focusRow(at)
    })
  async function focusRow(at: number) {
    await nextTick()
    area.value?.querySelector<HTMLButtonElement>('[data-note-row="' + at + '"]')?.focus()
  }
  const index = (row: ReviewLine) => indexes.value.get(row) ?? 0
  const selected = (row: ReviewLine) =>
    index(row) >= Math.min(first.value, active.value) && index(row) <= Math.max(first.value, active.value)
  function open(from: number, to: number) {
    const file = current.value
    const row = rows.value[from]
    if (!file || !row) return
    const side = row.new === null ? 'old' : 'new'
    const anchor = lineAnchor(file.path, rows.value.slice(Math.min(from, to), Math.max(from, to) + 1), side)
    if (anchor) notes?.open(anchor, revision.value)
  }
  function click(row: ReviewLine) {
    active.value = first.value = index(row)
    open(first.value, active.value)
  }
  function move(event: KeyboardEvent, direction: number) {
    const at = active.value + direction
    const target = area.value?.querySelector<HTMLButtonElement>('[data-note-row="' + at + '"]')
    if (!target) return
    active.value = at
    if (!event.shiftKey) first.value = at
    target.focus()
  }
  function range() {
    if (!notes) return
    const selection = window.getSelection()
    if (selection && !selection.isCollapsed && selection.rangeCount) {
      const range = selection.getRangeAt(0)
      const buttons = Array.from(area.value?.querySelectorAll<HTMLButtonElement>('[data-note-row]') ?? [])
      const picked = buttons.filter((button) => range.intersectsNode(button.closest('tr')!))
      if (picked.length) {
        open(Number(picked[0]!.dataset['noteRow']), Number(picked.at(-1)!.dataset['noteRow']))
        return
      }
    }
    open(first.value, active.value)
  }
  return { index, selected, click, active, move, range }
}
