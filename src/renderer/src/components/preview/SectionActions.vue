<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useEntryMenuStore } from '../../stores/entry-menu'
import { fileMention } from '../../terminal/mention'
import type { DocumentSelection } from '../../preview/document-selection'
import type { Section } from '../../preview/markdown-sections'
import ModalDialog from '../ui/ModalDialog.vue'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ sections: Section[]; folded: ReadonlySet<string>; path: string; source: string }>()
const emit = defineEmits<{
  ask: [selection: DocumentSelection]
  fold: [section: Section]
  level: [level: number]
  source: [line: number]
}>()
const t = useMessages()
const labels = computed(() => t.value.files.sections)
const selected = shallowRef<Section>()
const result = ref<'copied' | 'failed' | 'inserted' | 'unavailable'>()
const sessions = useEntryMenuStore()
const levels = computed(() => [...new Set(props.sections.map((item) => item.heading.level))].sort())
watch(
  () => props.sections,
  () => {
    selected.value = undefined
  }
)

function show(section: Section) {
  result.value = undefined
  selected.value = section
}
function fold(level: number) {
  selected.value = undefined
  emit('level', level)
}
function jump(section: Section) {
  selected.value = undefined
  emit('source', section.line)
}

function markdown(section: Section) {
  return props.source.slice(section.start, section.end)
}

function ask(section: Section) {
  const quote = markdown(section).trimEnd()
  emit('ask', {
    quote,
    markdown: quote,
    start: section.start,
    end: section.start + quote.length,
    startLine: section.line,
    endLine: section.line + quote.split(/\r\n?|\n/).length - 1
  })
  selected.value = undefined
}
async function copy(section: Section, link = false) {
  const name = encodeURIComponent(props.path.split('/').at(-1)!)
  const fragment =
    section.anchor.startsWith('#') || /^L\d+(-L?\d+)?$/i.test(section.anchor)
      ? 'L' + section.line
      : encodeURIComponent(section.anchor)
  const value = link ? name + '#' + fragment : markdown(section)
  const response = await api.clipboard.writeText(value).catch(() => undefined)
  if (selected.value === section) result.value = response?.ok ? 'copied' : 'failed'
}

/** Fügt nur die sichere Dateierwähnung und Zeilen ein. Kein Dokumenttext und kein Abschicken. */
function insert(section: Section) {
  const name = fileMention(props.path)
  const last =
    section.line +
    markdown(section)
      .trimEnd()
      .split(/\r\n?|\n/).length -
    1
  const reference = name?.endsWith('"')
    ? name.slice(0, -1) + '#L' + section.line + '-' + last + '"'
    : name + '#L' + section.line + '-' + last
  result.value = name && sessions.insertText(reference + ' ') ? 'inserted' : 'unavailable'
}
</script>

<template>
  <Teleport v-for="section in sections" :key="section.heading.id" :to="section.heading.element">
    <button
      type="button"
      class="section-fold"
      :aria-label="labels.fold(section.heading.title)"
      :aria-expanded="!folded.has(section.anchor)"
      :title="labels.fold(section.heading.title)"
      @click="emit('fold', section)"
    >
      <AppIcon name="right" />
    </button>
    <button
      type="button"
      class="section-more"
      :aria-label="labels.actions(section.heading.title)"
      :title="labels.actions(section.heading.title)"
      aria-haspopup="dialog"
      @click="show(section)"
    >
      <AppIcon name="more" />
    </button>
    <span
      v-if="folded.has(section.anchor) && section.descendants"
      class="count"
      role="img"
      :aria-label="labels.hidden(section.descendants)"
      :title="labels.hidden(section.descendants)"
      :data-count="section.descendants"
    ></span>
  </Teleport>
  <ModalDialog
    v-if="selected"
    class="modal-dialog section-dialog"
    :aria-label="labels.actions(selected.heading.title)"
    return-focus
    @close="selected = undefined"
  >
    <header>
      <strong>{{ selected.heading.title }}</strong>
      <button
        type="button"
        class="button quiet square"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="selected = undefined"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <button type="button" class="button copy-section" @click="copy(selected)">{{ labels.copy }}</button>
    <button type="button" class="button copy-section-link" @click="copy(selected, true)">{{ labels.link }}</button>
    <button type="button" class="button section-source" @click="jump(selected)">{{ labels.source }}</button>
    <button type="button" class="button section-session" @click="insert(selected)">{{ labels.session }}</button>
    <button type="button" class="button ask-claude" @click="ask(selected)">{{ t.reviewHandoff.ask }}</button>
    <div class="fold-actions">
      <button type="button" class="button fold-all" @click="fold(1)">{{ labels.all }}</button>
      <button type="button" class="button unfold-all" @click="fold(7)">{{ labels.none }}</button>
    </div>
    <label
      >{{ labels.level }}
      <select class="fold-level" @change="fold(Number(($event.target as HTMLSelectElement).value))">
        <option value="" selected disabled>–</option>
        <option v-for="level in levels" :key="level" :value="level">{{ level }}</option>
      </select>
    </label>
    <span role="status">{{ result ? labels[result] : '' }}</span>
  </ModalDialog>
</template>

<style scoped>
.section-fold,
.section-more {
  color: inherit;
  background: transparent;
  border: 0;
  cursor: pointer;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  vertical-align: middle;
  width: 22px;
  height: 24px;
  opacity: 0.65;
  font-size: 14px;
}
.section-fold {
  position: absolute;
  inset-inline-start: calc(-1 * min(6cqw, 26px));
  top: 0;
  max-width: min(6cqw, 24px);
}
.section-fold[aria-expanded='true'] :deep(svg) {
  transform: rotate(90deg);
}
.section-more {
  margin-inline-start: 4px;
}
.section-fold:hover,
.section-more:hover,
.section-fold:focus-visible,
.section-more:focus-visible {
  opacity: 1;
}
.count::after {
  content: attr(data-count);
  font-size: var(--text-s);
  font-weight: 500;
  vertical-align: middle;
  margin-left: 4px;
}
.section-dialog[open] {
  display: grid;
  gap: 8px;
  padding: 14px;
  width: min(360px, calc(100vw - 28px));
}
.section-dialog header,
.fold-actions,
.section-dialog label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.section-dialog strong {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.section-dialog button {
  white-space: normal;
}
.fold-actions button {
  flex: 1;
}
.section-dialog [role='status'] {
  min-height: 1.5em;
}
</style>
