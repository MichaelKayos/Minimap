<script setup lang="ts">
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
import { visibleName } from '../mention'
import { SHOWN_FILE_HITS, type FileHit } from '../search/file-index'
import type { SearchRequest, SearchState } from '../search/search-messages'

/**
 * Die Suche nach Dateinamen, wie Cmd+P in VS Code. Bei jedem Öffnen liest die
 * App die Dateien neu. Dateinamen sind nicht vertrauenswürdig.
 */
const emit = defineEmits<{ close: []; open: [path: string] }>()

const query = ref('')
const state = shallowRef<SearchState>()
const failure = ref('')
const hits = computed(() => state.value?.hits ?? [])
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
  chosen.value = undefined
  enterPending = false
  ask({ kind: 'query', input })
})

function pick(hit: FileHit): void {
  emit('open', hit.path)
}

/** Öffnet nur, was zur Eingabe passt, nicht einen Treffer von davor. */
function enter(): void {
  const current = state.value?.input === query.value
  const hit = hits.value[highlighted.value]
  if (current && hit) pick(hit)
  else enterPending = !current || !state.value?.done
}

function received(next: SearchState): void {
  state.value = next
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

function keydown(event: KeyboardEvent): void {
  if (event.isComposing) return
  if (event.key === 'Escape') {
    // Esc schließt nur die Suche, nicht auch die Vorschau darunter.
    event.stopPropagation()
    event.preventDefault()
    emit('close')
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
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
    console.error('Arbeits-Thread der Suche:', event.message)
    failure.value = 'Die Suche ist ausgefallen.'
  }
  unsubscribe = window.minimap.onFileList((chunk) => {
    if (chunk.searchId !== searchId) return
    ask({ kind: 'files', ...chunk })
  })
  window.minimap.startFileSearch(searchId)
})
onBeforeUnmount(() => {
  window.minimap.stopFileSearch()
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
    aria-label="Datei suchen"
    @cancel.prevent="$emit('close')"
    @mousedown="pressed"
    @click="clicked"
    @keydown="keydown"
  >
    <div class="box">
      <input
        ref="field"
        v-model="query"
        type="text"
        role="combobox"
        aria-label="Dateiname"
        aria-expanded="true"
        aria-controls="file-hits"
        :aria-activedescendant="hits.length ? `file-hit-${highlighted}` : undefined"
        autocomplete="off"
        spellcheck="false"
        placeholder="Datei suchen …"
      />
      <div class="results">
        <ul id="file-hits" ref="list" role="listbox" aria-label="Treffer">
          <li
            v-for="(hit, index) in hits"
            :id="`file-hit-${index}`"
            :key="hit.path"
            role="option"
            :aria-selected="index === highlighted"
            :class="{ highlighted: index === highlighted }"
            :title="visibleName(hit.path)"
            @click="pick(hit)"
          >
            <bdi class="name">{{ visibleName(hit.name) }}</bdi>
            <bdi v-if="hit.folder !== undefined" class="folder">{{
              visibleName(hit.folder) || './'
            }}</bdi>
          </li>
        </ul>
      </div>
      <p v-if="failure" class="hint" role="alert">{{ failure }}</p>
      <p v-else-if="!state?.done" class="hint" role="status">Dateien werden gelesen …</p>
      <p v-else-if="!hits.length && state.input === query" class="hint" role="status">
        Keine Datei passt.
      </p>
      <p v-if="state?.more" class="hint">Nur die ersten {{ SHOWN_FILE_HITS }} Treffer.</p>
      <p v-if="state?.unreadable" class="hint">
        Nicht lesbare Ordner: {{ state.unreadable }}. Ihre Dateien fehlen in der Suche.
      </p>
      <p v-if="state?.truncated" class="hint">
        Die Umgebung hat mehr als {{ MAX_SEARCH_FILES.toLocaleString('de') }} Dateien. Die tiefsten
        fehlen in der Suche.
      </p>
    </div>
  </dialog>
</template>

<style scoped>
/* Oben in der Mitte, wie in VS Code. */
.file-search {
  width: min(600px, calc(100vw - 32px));
  margin-top: 48px;
  padding: 0;
  color: #cccccc;
  background: #252526;
  border: 1px solid #5a5a5a;
  border-radius: 8px;
  box-shadow: 0 12px 40px #000c;
}

.file-search::backdrop {
  background: #0004;
}

.box {
  padding: 6px;
}

input {
  width: 100%;
  box-sizing: border-box;
  padding: 5px 8px;
  font: inherit;
  color: inherit;
  background: #3c3c3c;
  border: 1px solid #007fd4;
  border-radius: 4px;
  outline: none;
}

.results {
  max-height: min(440px, calc(100vh - 180px));
  overflow: auto;
}

ul {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 2px 8px;
  white-space: nowrap;
  cursor: pointer;
}

li:hover {
  background: #2a2d2e;
}

li.highlighted {
  color: #ffffff;
  background: #04395e;
}

.name,
.folder {
  overflow: hidden;
  text-overflow: ellipsis;
}

.name {
  flex-shrink: 0;
  max-width: 100%;
}

.folder {
  min-width: 0;
  font-size: 12px;
  opacity: 0.65;
}

.hint {
  margin: 0;
  padding: 3px 8px;
  color: #9d9d9d;
  font-size: 12px;
}
</style>
