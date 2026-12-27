<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { createEditorSession } from '../../composables/use-editor-session'
import type { MarkdownBlock } from '../../preview/markdown-blocks'
import { applyTask, taskLists, type TaskChange, type TaskList, type TaskMarker } from '../../preview/document-tasks'

const props = defineProps<{
  body: HTMLElement | null
  source: string | undefined
  session: ReturnType<typeof createEditorSession>
  blocks: MarkdownBlock[] | undefined
  edit: ((change: TaskChange) => boolean | undefined) | undefined
}>()
const { model } = props.session
const { draft } = model
const messages = useMessages()
const labels = computed(() => messages.value.tasks)
const writable = computed(() => {
  const latest = model.latest.value
  return (
    model.editing.value &&
    !model.notice.value &&
    !model.saving.value &&
    latest?.kind === 'text' &&
    !latest.readOnly &&
    !latest.truncated &&
    props.source === draft.value
  )
})
function changeOne(change: TaskChange) {
  if (!writable.value) return
  const next = applyTask(draft.value, change)
  if (next === undefined || props.edit?.(change)) return
  props.session.input(next)
}
const undo = shallowRef<{ change: TaskChange; expected: string }>()
const groups = shallowRef<{ host: HTMLElement; done: number; total: number; offsets: number[] }[]>([])
let focus: number | undefined

function toggle(task: TaskMarker) {
  const { input, offset, value } = task
  const checked = value !== ' '
  if (!writable.value || draft.value[offset] !== value || input.checked === checked) {
    input.checked = checked
    return
  }
  const to = checked ? ' ' : 'x'
  const change = { offset, from: value, to }
  const expected = applyTask(draft.value, change)
  if (expected === undefined) return
  if (document.activeElement === input) focus = offset
  undo.value = { expected, change: { offset, from: to, to: value } }
  changeOne(change)
}

function revert() {
  const previous = undo.value
  if (!previous || !writable.value || previous.expected !== draft.value) return
  focus = previous.change.offset
  undo.value = undefined
  changeOne(previous.change)
}

function attach(group: TaskList, signal: AbortSignal) {
  const host = group.list.ownerDocument.createElement('li')
  host.setAttribute('role', 'presentation')
  host.className = 'task-progress'
  group.list.append(host)
  for (const task of group.tasks) {
    const { input, offset, line } = task
    input.disabled = !writable.value
    input.checked = task.value !== ' '
    input.setAttribute('aria-label', labels.value.at(line))
    input.addEventListener('change', () => toggle(task), { signal })
    if (focus === offset && writable.value) {
      input.focus({ preventScroll: true })
      focus = undefined
    }
  }
  return {
    host,
    done: group.tasks.filter((task) => task.value !== ' ').length,
    total: group.tasks.length,
    offsets: group.tasks.map((task) => task.offset)
  }
}

watch(
  [() => props.body, () => props.blocks, () => props.source, writable, labels],
  ([body, blocks, source], _, cleanup) => {
    const article = body?.querySelector<HTMLElement>('article[data-profile="file"]')
    if (!article || !blocks || source === undefined) return
    const controller = new AbortController()
    const lists = taskLists(article, source, blocks)
    const rows = lists.map((list) => attach(list, controller.signal))
    groups.value = rows
    cleanup(() => {
      controller.abort()
      for (const { host } of rows) host.remove()
      for (const list of lists) for (const task of list.tasks) task.input.disabled = true
      groups.value = []
    })
  },
  { immediate: true, flush: 'post' }
)
const undoAt = computed(() =>
  undo.value?.expected === draft.value && writable.value ? undo.value?.change.offset : undefined
)
</script>
<template>
  <Teleport v-for="(group, index) in groups" :key="index" :to="group.host">
    <span class="task-count">{{ labels.progress(group.done, group.total) }}</span>
    <progress :value="group.done" :max="group.total" :aria-label="labels.progress(group.done, group.total)" />
    <button
      v-if="undoAt !== undefined && group.offsets.includes(undoAt)"
      type="button"
      class="button task-undo"
      @click="revert"
    >
      {{ labels.undo }}
    </button>
  </Teleport>
</template>
<style scoped>
.task-count {
  color: var(--reader-text, var(--text));
  font-size: var(--text-s);
}
progress {
  width: 7em;
  max-width: 35%;
}
.task-undo {
  font-size: var(--text-s);
  padding: 2px 6px;
}
</style>
