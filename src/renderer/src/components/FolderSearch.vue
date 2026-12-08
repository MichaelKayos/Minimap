<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { FolderList } from '../../../shared/new-session'
import { fuzzyMatches } from '../fuzzy'
import { useMessages } from '../i18n'
import AppIcon from './AppIcon.vue'
import LoadingNotice from './LoadingNotice.vue'

/** Suchfeld über die Ordner der Umgebung, wie Cmd+P, nur Ordner. */
const props = defineProps<{
  /** `undefined`, solange die Ordner noch gelesen werden. */
  list?: FolderList | undefined
  environmentName: string
}>()
/** Der gewählte Ordner, relativ zur Umgebung. `''` ist die Umgebung selbst. */
const folder = defineModel<string>({ required: true })

const SHOWN_HITS = 50
const t = useMessages()

/** Die Eingabe, solange man sucht. `undefined` heißt: Es wird nicht gesucht. */
const query = ref<string>()
const highlighted = ref(0)
const invalid = ref(false)
/** Mit den Pfeiltasten gewählt. Dann zählt der Treffer auch ohne Eingabe. */
let moved = false
const focused = ref(false)
const listOpen = computed(() => focused.value && query.value !== undefined)
const field = useTemplateRef('field')
const options = useTemplateRef('options')

function label(path: string): string {
  return path || t.value.files.folderSearch.wholeEnvironment(props.environmentName)
}

const hits = computed(() =>
  query.value === undefined || !props.list
    ? []
    : fuzzyMatches(props.list.folders, query.value, SHOWN_HITS)
)

/** Wie das Feld auf die offene Liste zeigt: auf die Treffer, den markierten oder den Hinweis. */
const listAria = computed((): { controls?: string | undefined; activeDescendant?: string; describedBy?: string } => {
  if (!listOpen.value) return {}
  // Treffer gibt es nur mit gelesener Liste.
  if (hits.value.length) return { controls: 'folder-hits', activeDescendant: `folder-hit-${highlighted.value}` }
  return { controls: props.list ? 'folder-hits' : undefined, describedBy: 'folder-search-hint' }
})
/** Der Hinweis unter den Treffern, sobald die Ordner gelesen sind: keiner passt, oder es sind nur die ersten. */
const hitsHint = computed(() => {
  if (!props.list) return undefined
  if (!hits.value.length) return 'none'
  return hits.value.length === SHOWN_HITS ? 'first' : undefined
})
const placeholder = computed(() => (query.value === undefined ? '' : t.value.files.folderSearch.placeholder))

watch(query, () => {
  highlighted.value = 0
  moved = false
  invalid.value = false
})

function open(): void {
  query.value ??= ''
}

function close(): void {
  query.value = undefined
}

function escape(event: KeyboardEvent): void {
  if (!listOpen.value || event.isComposing) return
  event.preventDefault()
  event.stopPropagation()
  close()
}

function pick(path: string): void {
  folder.value = path
  close()
}

async function move(step: number): Promise<void> {
  if (query.value === undefined) return open()
  const count = hits.value.length
  if (!count) return
  highlighted.value = (highlighted.value + step + count) % count
  moved = true
  await nextTick()
  options.value?.[highlighted.value]?.scrollIntoView({ block: 'nearest' })
}

function enter(): void {
  if (query.value === undefined) return open()
  const hit = hits.value[highlighted.value]
  if (hit !== undefined) pick(hit)
}

/**
 * Beendet eine Suche: Wer etwas eingegeben oder mit den Pfeiltasten gewählt
 * hat, meint den markierten Treffer. `false`, wenn die Suche nichts findet.
 * Dann bleibt die Eingabe stehen, und der alte Ordner gilt nicht.
 */
function resolve(): boolean {
  if (!query.value && !moved) {
    close()
    return true
  }
  const hit = hits.value[highlighted.value]
  if (hit === undefined) return false
  pick(hit)
  return true
}

// Schon beim Verlassen: Ein Klick auf „Starten“ nimmt dem Feld zuerst den
// Fokus. So steht vor dem Start sichtbar da, welcher Ordner gilt.
function blur(): void {
  focused.value = false
  resolve()
}

/** Vor dem Start. Bleibt die Suche offen, zeigt das Feld warum. */
function settle(): boolean {
  const settled = resolve()
  invalid.value = !settled
  if (!settled) field.value?.focus()
  return settled
}

defineExpose({ settle })
</script>

<template>
  <div class="search">
    <input
      ref="field"
      :value="query ?? label(folder)"
      type="text"
      role="combobox"
      :aria-label="t.files.folderSearch.field"
      :aria-expanded="listOpen"
      :aria-controls="listAria.controls"
      :aria-activedescendant="listAria.activeDescendant"
      :aria-describedby="listAria.describedBy"
      :aria-invalid="invalid"
      aria-autocomplete="list"
      autocomplete="off"
      spellcheck="false"
      :placeholder="placeholder"
      @input="query = ($event.target as HTMLInputElement).value"
      @focus="focused = true; ($event.target as HTMLInputElement).select()"
      @click="open"
      @blur="blur"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter.exact.prevent="!$event.isComposing && enter()"
      @keydown.esc="escape"
    />
    <!-- Ohne „prevent“ nähme der Klick dem Feld den Fokus, und die Liste ginge zu. -->
    <div v-if="listOpen" class="results" @mousedown.prevent>
      <LoadingNotice v-if="!list" id="folder-search-hint" class="hint" :label="t.files.folderSearch.reading" />
      <ul v-else id="folder-hits" role="listbox" :aria-label="t.files.folderSearch.hits">
        <li
          v-for="(hit, index) in hits"
          :key="hit"
          ref="options"
          :id="`folder-hit-${index}`"
          role="option"
          :aria-selected="index === highlighted"
          :class="{ highlighted: index === highlighted }"
          @click="pick(hit)"
        >
          <AppIcon name="folder" /> <span class="hit-name">{{ label(hit) }}</span>
        </li>
      </ul>
      <p v-if="hitsHint === 'none'" id="folder-search-hint" class="hint" role="status">{{ t.files.folderSearch.noMatch }}</p>
      <p v-else-if="hitsHint === 'first'" class="hint">
        {{ t.files.folderSearch.firstHits(SHOWN_HITS) }}
      </p>
      <p v-if="list?.truncated" class="hint">
        {{ t.files.folderSearch.tooManyFolders }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.search {
  position: relative;
}

input {
  width: 100%;
  box-sizing: border-box;
}

/* Über den Feldern darunter. */
.results {
  position: absolute;
  z-index: 1;
  top: 100%;
  right: 0;
  left: 0;
  max-height: min(220px, 35vh);
  margin-top: 4px;
  overflow: auto;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

ul {
  margin: 0;
  padding: 4px;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 8px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.hit-name {
  min-width: 0;
  overflow-wrap: anywhere;
}

li:hover {
  background: var(--hover);
}

li.highlighted {
  color: var(--accent);
  background: var(--selected);
}

.hint {
  margin: 0;
  padding: 3px 8px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
