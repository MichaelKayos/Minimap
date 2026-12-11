<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue'
import { referenceKey, type InboxReference } from '../../agent-inbox/threads'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'

type Row = { reference: InboxReference; label: string }
const props = defineProps<{ inline?: boolean }>()
const selection = defineModel<InboxReference[]>({ required: true })
const t = useMessages()
const workflow = useWorkflowStateStore()
const opened = ref(false)
const query = ref('')
const id = useId()
const trigger = useTemplateRef('trigger')
const search = useTemplateRef('search')
const options = useTemplateRef('options')
const rows = computed<Row[]>(() => [
  ...(workflow.config?.epics ?? []).map(({ id, title }): Row => ({ reference: { kind: 'epic', id }, label: title })),
  ...workflow.features.flatMap(({ id, path, title }): Row[] => [
    { reference: { kind: 'feature', path }, label: title },
    ...workflow.ticketsOf(id).map((ticket): Row => ({
      reference: { kind: 'ticket', path: ticket.path },
      label: `#${ticket.number} ${ticket.title}`
    }))
  ])
])
const matches = computed(() => {
  const lower = (value: string) => value.toLocaleLowerCase(currentLocale())
  const term = lower(query.value.trim())
  return rows.value.filter(({ label, reference }) => lower(`${label} ${referenceKey(reference)}`).includes(term))
})

function key(reference: InboxReference): string {
  return `${reference.kind}:${referenceKey(reference)}`
}

function selected(reference: InboxReference): boolean {
  return selection.value.some((entry) => key(entry) === key(reference))
}

function toggle(reference: InboxReference): void {
  selection.value = selected(reference)
    ? selection.value.filter((entry) => key(entry) !== key(reference))
    : [...selection.value, reference]
}

async function open(): Promise<void> {
  opened.value = !opened.value
  if (opened.value) {
    await nextTick()
    search.value?.focus()
  }
}

function focusIndex(key: string, current: number, count: number): number {
  if (key === 'ArrowDown') return current + 1
  return current < 0 ? count - 1 : current - 1
}

function move(event: KeyboardEvent): void {
  const buttons = Array.from(options.value?.querySelectorAll('button') ?? [])
  const at = buttons.findIndex((button) => button === event.target)
  const next = focusIndex(event.key, at, buttons.length)
  if (next < 0) search.value?.focus()
  else buttons[Math.min(next, buttons.length - 1)]?.focus()
}

function escape(event: KeyboardEvent): void {
  if (!opened.value) return
  event.stopPropagation()
  event.preventDefault()
  opened.value = false
  trigger.value?.focus()
}

function chooseFirst(): void {
  const first = matches.value[0]
  if (first) toggle(first.reference)
}

function summary(): string {
  if (!props.inline) return t.value.inbox.chatWrites.reference
  return selection.value.length
    ? t.value.inbox.chatWrites.referenceCount(selection.value.length)
    : t.value.inbox.chatWrites.emptyReferences
}
</script>

<template>
  <div class="reference-picker" :class="{ inline }" @keydown.esc="escape">
    <button
      ref="trigger"
      class="button"
      :class="{ quiet: !inline }"
      type="button"
      :aria-expanded="opened"
      :aria-controls="id"
      @click="open"
    >
      {{ summary() }}
    </button>
    <div v-if="opened" :id="id" class="reference-options">
      <input
        ref="search"
        v-model="query"
        type="search"
        :aria-label="t.inbox.chatWrites.referenceSearch"
        :placeholder="t.inbox.chatWrites.referencePlaceholder"
        @keydown.up.prevent="move"
        @keydown.down.prevent="move"
        @keydown.enter.prevent.stop="chooseFirst"
      />
      <ul
        ref="options"
        :aria-label="t.inbox.chatWrites.references"
        @keydown.up.prevent="move"
        @keydown.down.prevent="move"
      >
        <li v-for="row in matches" :key="key(row.reference)" :class="{ ticket: row.reference.kind === 'ticket' }">
          <button type="button" :aria-pressed="selected(row.reference)" @click="toggle(row.reference)">
            <span>{{ row.label }}</span>
            <small v-if="row.reference.kind !== 'ticket'">{{ t.inbox.references[row.reference.kind] }}</small>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.reference-picker {
  position: relative;
}
.inline > button {
  display: flex;
  width: 100%;
  justify-content: space-between;
}
.reference-options {
  position: absolute;
  z-index: 3;
  inset-block-end: 100%;
  inset-inline-end: 0;
  width: min(320px, 70vw);
  border: 1px solid var(--line);
  background: var(--surface);
  padding: 8px;
  border-radius: 8px;
}
.inline .reference-options {
  position: static;
  width: 100%;
}
.reference-options input {
  width: 100%;
}
ul {
  max-height: 220px;
  overflow: auto;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}
li.ticket {
  padding-inline-start: 16px;
}
li button {
  display: flex;
  gap: 8px;
  justify-content: space-between;
  width: 100%;
  text-align: start;
  padding: 5px 8px;
}
li button[aria-pressed='true'] {
  background: var(--selection);
}
small {
  color: var(--muted);
}
</style>
