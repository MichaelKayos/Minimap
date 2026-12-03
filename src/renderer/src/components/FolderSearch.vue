<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import type { FolderList } from '../../../shared/new-session'
import { fuzzyMatches } from '../fuzzy'
import AppIcon from './AppIcon.vue'

/** Suchfeld über die Ordner der Umgebung, wie Cmd+P, nur Ordner. */
const props = defineProps<{
  /** `undefined`, solange die Ordner noch gelesen werden. */
  list?: FolderList | undefined
  environmentName: string
}>()
/** Der gewählte Ordner, relativ zur Umgebung. `''` ist die Umgebung selbst. */
const folder = defineModel<string>({ required: true })

const SHOWN_HITS = 50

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
  return path || `${props.environmentName} (ganze Umgebung)`
}

const hits = computed(() =>
  query.value === undefined || !props.list
    ? []
    : fuzzyMatches(props.list.folders, query.value, SHOWN_HITS)
)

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
      aria-label="Startordner"
      :aria-expanded="listOpen"
      :aria-controls="listOpen && list ? 'folder-hits' : undefined"
      :aria-activedescendant="listOpen && hits.length ? `folder-hit-${highlighted}` : undefined"
      :aria-describedby="listOpen && !hits.length ? 'folder-search-hint' : undefined"
      :aria-invalid="invalid"
      aria-autocomplete="list"
      autocomplete="off"
      spellcheck="false"
      :placeholder="query === undefined ? '' : 'Ordner suchen …'"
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
      <p v-if="!list" id="folder-search-hint" class="hint" role="status">Ordner werden gelesen …</p>
      <template v-else>
        <ul id="folder-hits" role="listbox" aria-label="Passende Startordner">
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
        <p v-if="!hits.length" id="folder-search-hint" class="hint" role="status">Kein Ordner passt.</p>
        <p v-else-if="hits.length === SHOWN_HITS" class="hint">
          Nur die ersten {{ SHOWN_HITS }} Treffer.
        </p>
        <p v-if="list.truncated" class="hint">
          Die Umgebung hat zu viele Ordner. Die tiefsten fehlen in der Suche.
        </p>
      </template>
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
  border: 1px solid #45536b;
  border-radius: 7px;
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
  border-radius: 4px;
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
  font-size: 12px;
}
</style>
