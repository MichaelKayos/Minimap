<script setup lang="ts">
import { measureAfterPaint } from '../performance'
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useTemplateRef,
  watch
} from 'vue'
import { MAX_SEARCH_FILES } from '../../../shared/explorer'
import { queryPieces } from '../fuzzy'
import { currentLocale, useMessages } from '../i18n'
import { visibleName } from '../mention'
import { SHOWN_FILE_HITS, type FileHit } from '../search/file-index'
import type { SearchRequest, SearchState } from '../search/search-messages'
import AppIcon from './AppIcon.vue'
import FileGlyph from './FileGlyph.vue'
import LoadingNotice from './LoadingNotice.vue'
import { reportError } from '../report-error'
import { api } from '../app/api'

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
const current = computed(() => state.value?.input === query.value ? state.value : undefined)
const hits = computed(() => current.value?.hits ?? [])
const pieces = computed(() => queryPieces(query.value))
const labeledHits = computed(() => hits.value.map((hit) => ({ hit, name: nameParts(hit.name) })))
/**
 * Mit den Pfeiltasten gewählt. Kommen weitere Dateien dazu, bleibt die
 * Markierung bei dieser Datei, sonst beim besten Treffer.
 */
const chosen = ref<string>()
const highlighted = computed(() =>
  Math.max(0, hits.value.findIndex(({ path }) => path === chosen.value))
)
/** Enter kam, bevor die Treffer zur Eingabe da waren. */
let enterPending = false
let queryStartedAt: number | undefined

const dialog = useTemplateRef('dialog')
const field = useTemplateRef('field')
const list = useTemplateRef('list')

// Die Markierung bleibt zu sehen, auch nach neuer Eingabe oder neuen Dateien.
// Sonst öffnete Enter eine Datei außerhalb des Blicks. Ohne Änderung an ihr
// bleibt, wohin der Nutzer gescrollt hat.
watch(
  () => [state.value?.input, highlighted.value, hits.value[highlighted.value]?.path].join('\0'),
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
  const hit = hits.value[highlighted.value]
  if (hit) pick(hit)
  else enterPending = !current.value?.done
}

function received(next: SearchState): void {
  state.value = next
  if (next.input === query.value && queryStartedAt !== undefined && (next.done || next.hits.length)) {
    measureAfterPaint('minimap.search.results', queryStartedAt)
    queryStartedAt = undefined
  }
  if (!enterPending || next.input !== query.value) return
  if (next.hits.length) {
    enterPending = false
    enter()
  } else if (next.done) enterPending = false
}

function move(step: number): void {
  const count = hits.value.length
  if (count) chosen.value = hits.value[(highlighted.value + step + count) % count]!.path
}

function nameParts(filename: string): { text: string; match: boolean }[] {
  const name = visibleName(filename).normalize('NFC')
  const lower = name.toLowerCase()
  // Ein Unicode-Zeichen kann beim Kleinschreiben länger werden.
  if (!pieces.value.length || lower.length !== name.length) return [{ text: name, match: false }]
  const positions = new Set<number>()
  for (const piece of pieces.value) {
    const contiguous = lower.indexOf(piece)
    if (contiguous !== -1) {
      for (let offset = 0; offset < piece.length; offset++) positions.add(contiguous + offset)
      continue
    }
    // Ein Stück kann im Pfad passen. Nur Stücke markieren, die im Namen passen.
    const found: number[] = []
    let from = 0
    for (let index = 0; index < piece.length; index++) {
      const position = lower.indexOf(piece[index]!, from)
      if (position === -1) break
      found.push(position)
      from = position + 1
    }
    if (found.length === piece.length) found.forEach((position) => positions.add(position))
  }
  const parts: { text: string; match: boolean }[] = []
  let offset = 0
  for (const character of name) {
    const match = positions.has(offset)
    const last = parts.at(-1)
    if (last?.match === match) last.text += character
    else parts.push({ text: character, match })
    offset += character.length
  }
  return parts
}

function keydown(event: KeyboardEvent): void {
  if (event.isComposing) return
  if (event.key === 'Escape') {
    // Esc schließt nur die Suche, nicht auch die Vorschau darunter.
    event.stopPropagation()
    event.preventDefault()
    emit('close')
    return
  }
  if (event.target !== field.value) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    move(event.key === 'ArrowDown' ? 1 : -1)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    if (!event.repeat) enter()
  }
}

// Der Fokus bleibt im Feld, auch bei einem Klick auf Treffer, Hinweise oder den
// Rand. Sonst käme Esc auch bei der Ansicht darunter an.
function pressed(event: MouseEvent): void {
  if (event.target !== field.value) event.preventDefault()
}

/** Ein Klick neben das Fenster trifft den Dialog selbst. */
function clicked(event: MouseEvent): void {
  if (event.target === dialog.value) emit('close')
}

let unsubscribe: (() => void) | undefined
/** Trennt die Stücke dieser Suche von denen einer früheren. */
const searchId = Date.now()

onMounted(() => {
  dialog.value!.showModal()
  field.value!.focus()
  worker = new Worker(new URL('../search/search.worker.ts', import.meta.url), { type: 'module' })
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
  // Gibt den Fokus dorthin zurück, wo er vorher war.
  dialog.value?.close()
})
</script>

<template>
  <!--
    Ein modales <dialog>: Was dahinter liegt, ist so lange nicht bedienbar, auch
    das Terminal.
  -->
  <dialog
    ref="dialog"
    class="file-search"
    :aria-label="t.files.fileSearch.label"
    @cancel.prevent="$emit('close')"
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
          :aria-activedescendant="hits.length ? `file-hit-${highlighted}` : undefined"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t.files.fileSearch.placeholder"
        />
        <button class="close" type="button" :aria-label="t.files.fileSearch.close" @click="$emit('close')">
          <AppIcon name="close" />
        </button>
      </div>
      <div class="results" :aria-busy="!failed && !current?.done">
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
              <bdi v-if="hit.folder !== undefined" class="folder">{{ visibleName(hit.folder) || './' }}</bdi>
            </span>
          </li>
        </ul>
      </div>
      <p v-if="failed" class="hint" role="alert">{{ t.files.fileSearch.failed }}</p>
      <LoadingNotice v-else-if="state && !current" class="hint" :label="t.files.fileSearch.updating" />
      <LoadingNotice v-else-if="!current?.done" class="hint" :label="t.files.fileSearch.reading" />
      <p v-else-if="!hits.length" class="hint" role="status">
        {{ t.files.fileSearch.noMatch }}
      </p>
      <p v-if="state?.unreadable" class="hint">
        {{ t.files.fileSearch.unreadable(state.unreadable) }}
      </p>
      <p v-if="state?.truncated" class="hint">
        {{ t.files.fileSearch.tooManyFiles(MAX_SEARCH_FILES, MAX_SEARCH_FILES.toLocaleString(currentLocale())) }}
      </p>
      <footer class="search-footer">
        <span v-if="current">{{ current.more ? t.files.fileSearch.firstHits(SHOWN_FILE_HITS) : t.files.fileSearch.fileCount(hits.length) }}</span>
        <span><kbd>↑</kbd> <kbd>↓</kbd> {{ t.files.fileSearch.choose }} · <kbd>Enter</kbd> {{ t.files.fileSearch.open }} · <kbd>Esc</kbd> {{ t.files.fileSearch.dismiss }}</span>
      </footer>
    </div>
  </dialog>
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
  padding: 7px 0;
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
