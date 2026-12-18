<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useManualStore } from '../../stores/manual'
import { useMessages } from '../../composables/use-i18n'
import { useKeys } from '../../composables/use-keys'
import { useDocumentFind } from '../../composables/use-document-find'
import type { OutlineEntry } from '../../preview/document-outline'

const props = defineProps<{ body: HTMLElement | null; entries: OutlineEntry[]; html: string; active: boolean }>()
const emit = defineEmits<{ reveal: [target: HTMLElement] }>()
const manual = useManualStore()
const messages = useMessages()
const labels = computed(() => messages.value.documentFind)
const field = useTemplateRef<HTMLInputElement>('query')
const { opened, open, close, step, options, headings, issue, limited, results, index, current, marks } =
  useDocumentFind(props, (element) => emit('reveal', element))
const status = computed(() => {
  if (issue.value) return labels.value[issue.value]
  return labels.value.count(current.value ? index.value + 1 : 0, results.value.length, limited.value)
})
const switches = ['caseSensitive', 'word', 'regex'] as const
function start() {
  open()
  void nextTick(() => {
    field.value?.focus()
    field.value?.select()
  })
}
function enter(event: KeyboardEvent) {
  if (headings.value) close(false)
  else step(event.shiftKey ? -1 : 1)
}
watch(
  () => props.active || manual.visible,
  (active) => {
    if (!active) opened.value = false
  }
)
useKeys(
  {
    'document-find': ({ target }) => {
      if (!props.active || !props.body) return false
      if (target instanceof Element && target !== document.body && !target.closest('.file-preview')) return false
      if (target instanceof Element && target.closest('.cm-editor,dialog')) return false
      start()
      return true
    }
  },
  { capture: true }
)
</script>
<template>
  <div
    v-if="opened"
    class="document-find"
    role="search"
    :aria-label="labels.title"
    @keydown.esc.prevent.stop="close(true)"
  >
    <div class="find-line">
      <input
        ref="query"
        v-model="options.query"
        maxlength="512"
        :aria-label="labels.title"
        :placeholder="headings ? labels.headings : labels.title"
        @keydown.enter.prevent="enter"
        @keydown.down.prevent="step(1)"
        @keydown.up.prevent="step(-1)"
      />
      <button class="button small" type="button" :aria-label="labels.previous" :disabled="!current" @click="step(-1)">
        ↑
      </button>
      <button class="button small" type="button" :aria-label="labels.next" :disabled="!current" @click="step(1)">
        ↓
      </button>
      <button class="button small" type="button" :aria-label="labels.close" @click="close(false)">×</button>
    </div>
    <div class="find-line options">
      <button
        type="button"
        class="button small"
        :aria-pressed="headings"
        @click="
          headings = !headings;
          field?.focus()
        "
      >
        {{ labels.headings }}
      </button>
      <button
        v-for="name in switches"
        :key="name"
        class="button small"
        type="button"
        :disabled="headings"
        :title="labels[name]"
        :aria-label="labels[name]"
        :aria-pressed="options[name]"
        @click="options[name] = !options[name]"
      >
        {{ labels.short[name] }}
      </button>
    </div>
    <div class="find-status" role="status">
      {{ status }} <span v-if="current?.level">{{ labels.heading(current.level, current.title ?? '') }}</span>
    </div>
  </div>
  <div v-if="opened" class="find-marks" aria-hidden="true">
    <i
      v-for="mark in marks"
      :key="mark.i"
      :class="{ current: mark.i === index }"
      :style="{ top: 100 * mark.position + '%' }"
    ></i>
  </div>
</template>
<style scoped>
.document-find {
  position: absolute;
  inset: 6px 12px auto auto;
  z-index: 5;
  width: min(350px, calc(100% - 24px));
  max-height: 90%;
  overflow: auto;
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  padding: 8px;
  display: grid;
  gap: 6px;
  font-size: var(--text-s);
}
.find-line {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.find-line input {
  flex: 1;
  min-width: 0;
  font: inherit;
  color: inherit;
  background: var(--base);
  border: 1px solid var(--line);
  padding: 6px;
  border-radius: var(--radius-s);
}
.find-line.options {
  flex-wrap: wrap;
}
.find-line [aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
}
.find-status {
  overflow-wrap: anywhere;
}
.find-marks {
  position: absolute;
  right: 2px;
  inset-block: 0;
  width: 6px;
  z-index: 4;
  pointer-events: none;
}
.find-marks i {
  position: absolute;
  width: 100%;
  height: 2px;
  background: var(--amber);
}
.find-marks .current {
  background: var(--accent);
  height: 4px;
}
</style>
<style>
::highlight(document-matches) {
  background-color: var(--find-match);
  color: var(--find-match-text);
}
::highlight(document-current) {
  background-color: var(--find-current);
  color: var(--find-current-text);
}
</style>
