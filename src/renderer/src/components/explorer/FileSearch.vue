<script setup lang="ts">
import { measureAfterPaint } from '../../shell/performance'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { MAX_SEARCH_FILES } from '../../../../shared/explorer'
import { queryPieces } from '../../explorer/fuzzy'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { visibleName } from '../../terminal/mention'
import { SHOWN_FILE_HITS, type FileHit } from '../../search/file-index'
import {
  activeHitId,
  countNote,
  enterOutcome,
  folderLabel,
  highlightedIndex,
  isSearching,
  pendingEnterAfter,
  scrollKey,
  searchHint,
  searchKey,
  steppedChoice
} from '../../search/file-search-logic'
import { nameParts } from '../../search/name-parts'
import type { SearchRequest, SearchState } from '../../search/search-messages'
import AppIcon from '../frame/AppIcon.vue'
import FileGlyph from './FileGlyph.vue'
import LoadingNotice from '../frame/LoadingNotice.vue'
import ModalDialog from '../dialogs/ModalDialog.vue'
import { reportError } from '../../shell/report-error'
import { api } from '../../app/api'

/**
 * Die Suche nach Dateinamen, wie Cmd+P in VS Code. Bei jedem Öffnen liest die
 * App die Dateien neu. Dateinamen sind nicht vertrauenswürdig.
 */
const emit = defineEmits<{ close: []; open: [path: string] }>()

const query = ref('')
const state = shallowRef<SearchState>()
/** Der Arbeits-Thread der Suche ist ausgefallen. */
const failed = ref(false)
const t = useMessages()
const current = computed(() => (state.value?.input === query.value ? state.value : undefined))
const hits = computed(() => current.value?.hits ?? [])
const pieces = computed(() => queryPieces(query.value))
const labeledHits = computed(() => hits.value.map((hit) => ({ hit, name: nameParts(hit.name, pieces.value) })))
/**
 * Mit den Pfeiltasten gewählt. Kommen weitere Dateien dazu, bleibt die
 * Markierung bei dieser Datei, sonst beim besten Treffer.
 */
const chosen = ref<string>()
const highlighted = computed(() => highlightedIndex(hits.value, chosen.value))
const hint = computed(() => searchHint(failed.value, state.value, current.value))
const activeDescendant = computed(() => activeHitId(hits.value.length, highlighted.value))
const busy = computed(() => isSearching(failed.value, current.value))
/** Solange Treffer kommen: neue Eingabe, oder die Dateien werden noch gelesen. */
const loadingLabel = computed(() =>
  hint.value === 'updating' || hint.value === 'reading' ? t.value.files.fileSearch[hint.value] : undefined
)
/** Wie viele Treffer; fehlt, solange keine zur Eingabe da sind. */
const countText = computed(() => {
  const note = countNote(current.value)
  if (note === 'firstHits') return t.value.files.fileSearch.firstHits(SHOWN_FILE_HITS)
  return note ? t.value.files.fileSearch.fileCount(hits.value.length) : undefined
})
/** Enter kam, bevor die Treffer zur Eingabe da waren. */
let enterPending = false
let queryStartedAt: number | undefined

const field = useTemplateRef('field')
const list = useTemplateRef('list')

// Die Markierung bleibt zu sehen, auch nach neuer Eingabe oder neuen Dateien.
// Sonst öffnete Enter eine Datei außerhalb des Blicks. Ohne Änderung an ihr
// bleibt, wohin der Nutzer gescrollt hat.
watch(
  () => scrollKey(state.value?.input, highlighted.value, hits.value),
  () => list.value?.children[highlighted.value]?.scrollIntoView({ block: 'nearest' }),
  { flush: 'post' }
)

let worker: Worker | undefined
const ask = (request: SearchRequest): void => worker?.postMessage(request)

watch(query, (input) => {
  queryStartedAt = performance.now()
  chosen.value = undefined
  enterPending = false
  ask({ kind: 'query', input })
})

function pick(hit: FileHit): void {
  if (current.value) emit('open', hit.path)
}

/** Öffnet nur, was zur Eingabe passt, nicht einen Treffer von davor. */
function enter(): void {
  const outcome = enterOutcome(hits.value[highlighted.value], current.value)
  if ('open' in outcome) pick(outcome.open)
  else enterPending = outcome.pending
}

function received(next: SearchState): void {
  state.value = next
  if (next.input === query.value && queryStartedAt !== undefined && (next.done || next.hits.length)) {
    measureAfterPaint('minimap.search.results', queryStartedAt)
    queryStartedAt = undefined
  }
  const pending = pendingEnterAfter(enterPending, next, query.value)
  if (pending === 'open') {
    enterPending = false
    enter()
  } else if (pending === 'drop') enterPending = false
}

function move(step: number): void {
  const choice = steppedChoice(hits.value, highlighted.value, step)
  if (choice !== undefined) chosen.value = choice
}

function keydown(event: KeyboardEvent): void {
  const { action, swallowed } = searchKey({
    key: event.key,
    isComposing: event.isComposing,
    repeat: event.repeat,
    inField: event.target === field.value
  })
  if (!swallowed) return
  event.preventDefault()
  if (action === 'close') {
    // Esc schließt nur die Suche, nicht auch die Vorschau darunter.
    event.stopPropagation()
    emit('close')
  } else if (action === 'next') move(1)
  else if (action === 'previous') move(-1)
  else if (action === 'enter') enter()
}

// Der Fokus bleibt im Feld, auch bei einem Klick auf Treffer, Hinweise oder den
// Rand. Sonst käme Esc auch bei der Ansicht darunter an.
function pressed(event: MouseEvent): void {
  if (event.target !== field.value) event.preventDefault()
}

/** Ein Klick neben das Fenster trifft den Dialog selbst. */
function clicked(event: MouseEvent): void {
  if (event.target === event.currentTarget) emit('close')
}

let unsubscribe: (() => void) | undefined
/** Trennt die Stücke dieser Suche von denen einer früheren. */
const searchId = Date.now()

onMounted(() => {
  field.value!.focus()
  worker = new Worker(new URL('../../search/search.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<SearchState>) => received(data)
  worker.onerror = (event) => {
    reportError('Arbeits-Thread der Suche', event.message)
    enterPending = false
    failed.value = true
  }
  unsubscribe = api.search.onFiles((chunk) => {
    if (chunk.searchId !== searchId) return
    ask({ kind: 'files', ...chunk })
  })
  api.search.start(searchId)
})
onBeforeUnmount(() => {
  api.search.stop()
  unsubscribe?.()
  worker?.terminate()
})
</script>

<template>
  <!--
    Ein modales <dialog>: Was dahinter liegt, ist so lange nicht bedienbar, auch
    das Terminal.
  -->
  <!-- `return-focus`: Beim Schließen geht der Fokus dorthin zurück, wo er vorher war. -->
  <ModalDialog
    kind="search"
    return-focus
    class="file-search"
    :aria-label="t.files.fileSearch.label"
    @close="$emit('close')"
    @mousedown="pressed"
    @click="clicked"
    @keydown="keydown"
  >
    <div class="box">
      <div class="search-input-line">
        <svg class="icon" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="8.5" cy="8.5" r="4.7" />
          <path d="m12 12 4 4" />
        </svg>
        <input
          ref="field"
          v-model="query"
          type="text"
          role="combobox"
          :aria-label="t.files.fileSearch.field"
          aria-expanded="true"
          aria-controls="file-hits"
          aria-autocomplete="list"
          :aria-activedescendant="activeDescendant"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t.files.fileSearch.placeholder"
        />
        <button class="close" type="button" :aria-label="t.files.fileSearch.close" @click="$emit('close')">
          <AppIcon name="close" />
        </button>
      </div>
      <div class="results" :aria-busy="busy">
        <ul id="file-hits" ref="list" role="listbox" :aria-label="t.files.fileSearch.hits">
          <li
            v-for="({ hit, name }, index) in labeledHits"
            :id="`file-hit-${index}`"
            :key="hit.path"
            role="option"
            :aria-selected="index === highlighted"
            :class="{ highlighted: index === highlighted }"
            :title="visibleName(hit.path)"
            @click="pick(hit)"
          >
            <FileGlyph :name="hit.name" />
            <span class="hit-label">
              <bdi class="name">
                <template v-for="({ text, match }, part) in name" :key="part">
                  <mark v-if="match">{{ text }}</mark><template v-else>{{ text }}</template>
                </template>
              </bdi>
              <bdi v-if="hit.folder !== undefined" class="folder">{{ folderLabel(hit.folder) }}</bdi>
            </span>
          </li>
        </ul>
      </div>
      <p v-if="hint === 'failed'" class="hint" role="alert">{{ t.files.fileSearch.failed }}</p>
      <LoadingNotice v-else-if="loadingLabel" class="hint" :label="loadingLabel" />
      <p v-else-if="hint === 'noMatch'" class="hint" role="status">
        {{ t.files.fileSearch.noMatch }}
      </p>
      <p v-if="state?.unreadable" class="hint">
        {{ t.files.fileSearch.unreadable(state.unreadable) }}
      </p>
      <p v-if="state?.truncated" class="hint">
        {{ t.files.fileSearch.tooManyFiles(MAX_SEARCH_FILES, MAX_SEARCH_FILES.toLocaleString(currentLocale())) }}
      </p>
      <footer class="search-footer">
        <span v-if="countText">{{ countText }}</span>
        <span
          ><kbd>↑</kbd> <kbd>↓</kbd> {{ t.files.fileSearch.choose }} · <kbd>Enter</kbd> {{ t.files.fileSearch.open }} ·
          <kbd>Esc</kbd> {{ t.files.fileSearch.dismiss }}</span
        >
      </footer>
    </div>
  </ModalDialog>
</template>

<style scoped>
.file-search {
  width: min(580px, calc(100vw - 22px));
  --offset-top: min(15dvh, 110px);
  max-height: calc(100dvh - var(--offset-top) - 12px);
  margin: var(--offset-top) auto auto;
  padding: 0;
  color: var(--text);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
}

.file-search::backdrop {
  background: var(--backdrop);
}

.search-input-line {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 13px;
  color: var(--accent);
  border-bottom: 1px solid var(--line);
}

.search-input-line:has(input:focus-visible) {
  border-bottom-color: var(--line-hover);
}

input {
  flex: 1;
  min-width: 0;
  /* Ohne den Rahmen der Felder (styles/fields.css): Die Zeile ist das Feld. */
  min-height: 0;
  padding: 7px 0;
  border-radius: 0;
  font: inherit;
  color: var(--text);
  background: transparent;
  border: 0;
  outline: none;
}

input::placeholder {
  color: var(--muted);
}

.icon {
  flex: none;
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.45;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.close {
  display: grid;
  place-items: center;
  flex: none;
  width: 30px;
  height: 30px;
  padding: 0;
  color: var(--muted);
  background: transparent;
  border: 0;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.close:hover {
  color: var(--text);
  background: var(--hover);
}

.results {
  max-height: min(340px, 48vh);
  padding: 5px;
  overflow: auto;
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 9px;
  white-space: nowrap;
  border-radius: var(--radius-m);
  cursor: pointer;
}

li:hover {
  background: var(--hover);
}

li.highlighted {
  background: var(--selected);
}

.hit-label {
  display: grid;
  min-width: 0;
}

.name,
.folder {
  overflow: hidden;
  text-overflow: ellipsis;
}

.folder {
  color: var(--muted);
  font-size: var(--text-s);
}

mark {
  color: var(--accent);
  background: transparent;
  font-weight: 750;
}

.hint {
  margin: 0;
  padding: 5px 13px 10px;
  color: var(--muted);
  font-size: var(--text-s);
}

.search-footer {
  display: flex;
  justify-content: space-between;
  gap: 4px 8px;
  flex-wrap: wrap;
  padding: 8px 12px;
  color: var(--muted);
  border-top: 1px solid var(--line);
  font-size: var(--text-s);
}

.search-footer > :last-child {
  margin-inline-start: auto;
}

kbd {
  padding: 1px 5px;
  border: 1px solid var(--field-line);
  border-radius: var(--radius-s);
  font: inherit;
}
</style>
