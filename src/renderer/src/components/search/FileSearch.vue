<script setup lang="ts">
import { measureAfterPaint } from '../../util/performance'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { MAX_SEARCH_FILES } from '../../../../shared/explorer'
import { queryPieces } from '../../util/fuzzy'
import { useFileFeed } from '../../composables/use-file-feed'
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
import type { SearchState } from '../../search/search-messages'
import FileGlyph from '../explorer/FileGlyph.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import MarkedText from './MarkedText.vue'
import SearchDialog from './SearchDialog.vue'

/**
 * Die Auswahl einer Datei nach ihrem Namen, für Canvas und Ticket-Referenzen;
 * die Suche der App findet Dateien über denselben Index (`use-file-feed.ts`,
 * suche/04). Bei jedem Öffnen liest die App die Dateien neu. Dateinamen sind
 * nicht vertrauenswürdig.
 */
const emit = defineEmits<{ close: []; open: [path: string] }>()

const query = ref('')
const {
  state,
  failed,
  query: ask
} = useFileFeed({
  received,
  failed: () => {
    enterPending = false
  }
})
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

const dialog = useTemplateRef('dialog')
const list = useTemplateRef('list')

// Die Markierung bleibt zu sehen, auch nach neuer Eingabe oder neuen Dateien.
// Sonst öffnete Enter eine Datei außerhalb des Blicks. Ohne Änderung an ihr
// bleibt, wohin der Nutzer gescrollt hat.
watch(
  () => scrollKey(state.value?.input, highlighted.value, hits.value),
  () => list.value?.children[highlighted.value]?.scrollIntoView({ block: 'nearest' }),
  { flush: 'post' }
)

watch(query, (input) => {
  queryStartedAt = performance.now()
  chosen.value = undefined
  enterPending = false
  ask(input)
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

/** Nach `useFileFeed`, das `state` schon gesetzt hat. */
function received(next: SearchState): void {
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
    inField: dialog.value?.isField(event.target) ?? false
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
</script>

<template>
  <SearchDialog
    ref="dialog"
    v-model="query"
    class="file-search"
    :aria-label="t.files.fileSearch.label"
    :field-label="t.files.fileSearch.field"
    controls="file-hits"
    :active-descendant="activeDescendant"
    :placeholder="t.files.fileSearch.placeholder"
    :close-label="t.files.fileSearch.close"
    @close="$emit('close')"
    @keydown="keydown"
  >
    <template #icon>
      <svg class="line-icon" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="8.5" cy="8.5" r="4.7" />
        <path d="m12 12 4 4" />
      </svg>
    </template>
    <div class="results" :aria-busy="busy">
      <ul id="file-hits" ref="list" role="listbox" :aria-label="t.files.fileSearch.hits">
        <li
          v-for="({ hit, name }, index) in labeledHits"
          :id="`file-hit-${index}`"
          :key="hit.path"
          role="option"
          class="hit"
          :aria-selected="index === highlighted"
          :class="{ highlighted: index === highlighted }"
          :title="visibleName(hit.path)"
          @click="pick(hit)"
        >
          <FileGlyph :name="hit.name" />
          <span class="hit-label">
            <MarkedText class="name" :parts="name" />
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
        ><kbd class="key-hint">↑</kbd> <kbd class="key-hint">↓</kbd> {{ t.files.fileSearch.choose }} ·
        <kbd class="key-hint">Enter</kbd> {{ t.files.fileSearch.open }} · <kbd class="key-hint">Esc</kbd>
        {{ t.files.fileSearch.dismiss }}</span
      >
    </footer>
  </SearchDialog>
</template>

<style scoped>
.file-search {
  width: min(580px, calc(100vw - 22px));
}

.results {
  max-height: min(340px, 48vh);
}

.hit {
  padding: 7px 9px;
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

.hint {
  padding: 5px 13px 10px;
}

.search-footer {
  justify-content: space-between;
  gap: 4px 8px;
  flex-wrap: wrap;
  padding: 8px 12px;
  color: var(--muted);
  font-size: var(--text-s);
}

.search-footer > :last-child {
  margin-inline-start: auto;
}
</style>
