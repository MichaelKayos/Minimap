import { computed, ref, shallowRef, watch, reactive } from 'vue'
import { api } from '../app/api'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useReviewChatStore } from '../stores/review-chat'
import { reviewBugs } from '../../../shared/workflow/review-bug'
import type { ReviewNote } from '../../../shared/workflow/review-notes'
import type { PointEvidence } from '../../../shared/workflow/point-evidence'
import {
  handoffItems,
  chooseItem,
  prepareHandoff,
  linkOf,
  type HandoffItem
} from '../../../shared/workflow/review-handoff'
import { noteLabel } from '../../../shared/workflow/review-write'
import { currentLanguage, m } from './use-i18n'

function suggest(items: HandoffItem[]) {
  const words = m().workflow.handoff
  const actions = items.filter((item) => item.kind === 'bug' || item.kind === 'note')
  if (actions.length === 1 && actions[0]?.kind === 'bug') return words.repair(actions[0].bug.number)
  if (actions.length) return words.task
  return items.length ? words.evidence : ''
}
function label(item: HandoffItem) {
  const { handoff, delivery, ticketNotes } = m().workflow
  switch (item.kind) {
    case 'bug':
      return { title: handoff.bug + ' #' + item.bug.number, text: item.bug.title }
    case 'proof':
      return {
        title: handoff.proof + ' · ' + item.proof.anchorKey + ' · ' + item.proof.revision,
        text: item.proof.text
      }
    case 'asset':
      return { title: handoff.attachment, text: item.asset.name }
    case 'note': {
      const kind = item.note.kind === 'draft' ? delivery.draft : ticketNotes[item.note.kind]
      return { title: kind + ' · ' + noteLabel(item.note, currentLanguage()), text: item.note.text }
    }
  }
}

export function useTicketHandoff(path: string, notes: () => ReviewNote[], returning: boolean) {
  const board = useWorkflowStateStore()
  const chat = useReviewChatStore()
  const files = shallowRef<PointEvidence[]>([])
  const loading = ref(returning)
  const failed = ref(false)
  const bugs = reviewBugs(board.tickets, path)
  const items = computed(() => handoffItems(notes(), bugs, files.value))
  const selected = ref<string[]>([])
  const linked = ref(false)
  const edited = ref<string>()
  const picked = computed(() => items.value.filter((item) => selected.value.includes(item.key)))
  const task = computed({
    get: () => edited.value ?? suggest(picked.value),
    set: (value: string) => {
      edited.value = value
    }
  })
  const current = computed(() => {
    const value = chat.thread(path)
    if (!value || chat.failed.has(path) || value.pending || (value.chatId && !value.participants)) return undefined
    return linkOf(value)
  })
  const available = computed(() => !!current.value)
  const rows = computed(() =>
    items.value.map((item) => ({ ...item, ...label(item), checked: selected.value.includes(item.key) }))
  )
  const preview = computed(() => rows.value.filter((item) => item.checked))
  function choose(key: string, checked: boolean) {
    if (!checked) linked.value = false
    selected.value = chooseItem(items.value, selected.value, key, checked)
  }
  function action() {
    const handoff = prepareHandoff(items.value, selected.value, linked.value ? current.value : undefined)
    const ids = picked.value.filter((item) => item.kind === 'note').map((item) => item.key)
    return { kind: 'return' as const, task: task.value.trim(), selected: ids, ...(handoff && { handoff }) }
  }
  function reconcile() {
    linked.value = false
    const present = new Set(items.value.map((item) => item.key))
    selected.value = selected.value.filter((key) => present.has(key))
  }
  async function load() {
    const result = await api.workflow.pointEvidence(path).catch(() => undefined)
    failed.value = !!result && 'reason' in result
    files.value = result && 'entries' in result ? result.entries : []
    selected.value = items.value.filter((item) => item.selected).map((item) => item.key)
    loading.value = false
  }
  if (returning) void load()
  watch(
    () => JSON.stringify(current.value),
    () => {
      linked.value = false
    }
  )
  return reactive({
    rows,
    preview,
    task,
    linked,
    available,
    loading,
    failed,
    choose,
    action,
    reconcile,
    setLinked: (active: boolean) => {
      linked.value = active
    }
  })
}
export type TicketHandoff = ReturnType<typeof useTicketHandoff>
