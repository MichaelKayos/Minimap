<script setup lang="ts">
/**
 * Die Arbeitsstände des Projekts in der Seitenleiste (M15, Ticket 53; Clickdummy `side` und
 * `documentList`): Suche und Zustandsfilter oben, darunter je Stand Name und eine Zeile mit
 * Zustand als Wort, Verknüpfungen und letzter Änderung. Die Liste ist ein Tabstopp: ↑/↓, Pos1
 * und Ende wandern, Enter oder ein Klick öffnet den Stand im Editor. Ohne Treffer steht ein
 * Wort: keine Stände oder keine passenden. „Archiv“ zeigt und durchsucht nur archivierte Stände
 * (Ticket 57); die reguläre Liste nennt sie nie.
 */
import { computed, ref, useId, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { focusNextEntry } from '../../menus/roving-focus'
import { emptyKind, FILTER_STATES, type StateFilter, type WorkContextRow } from '../../work-contexts/list'

const props = defineProps<{ rows: readonly WorkContextRow[]; total: number }>()
const emit = defineEmits<{ open: [id: string] }>()
const query = defineModel<string>('query', { required: true })
const state = defineModel<StateFilter>('state', { required: true })
const archive = defineModel<boolean>('archive', { default: false })

const t = useMessages()
const id = useId()
const list = useTemplateRef('list')
const focusedKey = ref<string>()

/** Die eine Tab-Stelle: zuletzt fokussiert, sonst der offene Stand, sonst die erste Zeile. */
const tabKey = computed(() => {
  const keys = props.rows.map((row) => row.id)
  if (focusedKey.value && keys.includes(focusedKey.value)) return focusedKey.value
  return props.rows.find((row) => row.current)?.id ?? keys[0]
})
const emptyText = computed(() =>
  archive.value && !props.total
    ? t.value.workContextLifecycle.emptyArchive
    : t.value.workContexts[emptyKind(props.total)]
)
defineExpose({ focusList })

const items = (): HTMLElement[] => [...(list.value?.querySelectorAll<HTMLElement>('li[data-key]') ?? [])]

/** Pfeile, Pos1 und Ende ohne Umschalttasten wandern über die Zeilen; Enter hört die Zeile selbst. */
function onArrows(event: KeyboardEvent): void {
  const modified = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
  const row = (event.target as HTMLElement).closest<HTMLElement>('li[data-key]')
  if (row && !modified) focusNextEntry(event, items(), row)
}

function onFocusin(event: FocusEvent): void {
  const key = (event.target as HTMLElement).closest<HTMLElement>('li[data-key]')?.dataset['key']
  if (key !== undefined) focusedKey.value = key
}

/** Der Fokus auf die Tab-Stelle der Liste, ohne Zeile ins Suchfeld. */
function focusList(): void {
  const row = list.value?.querySelector<HTMLElement>('li[tabindex="0"]')
  if (row) row.focus()
  else list.value?.parentElement?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
}
</script>

<template>
  <div class="work-context-list">
    <div class="filters">
      <input
        v-model="query"
        type="search"
        :aria-label="t.workContexts.search"
        :placeholder="t.workContexts.searchPlaceholder"
      />
      <select v-if="!archive" v-model="state" :aria-label="t.workContexts.stateFilter">
        <option value="all">{{ t.workContexts.allStates }}</option>
        <option v-for="option in FILTER_STATES" :key="option" :value="option">
          {{ t.workContexts.states[option] }}
        </option>
      </select>
      <button type="button" class="button small" :aria-pressed="archive" @click="archive = !archive">
        {{ t.workContextLifecycle.archive }}
      </button>
    </div>
    <div ref="list" class="scroller" @keydown="onArrows" @focusin="onFocusin">
      <p v-if="!rows.length" class="side-empty" role="status">{{ emptyText }}</p>
      <ul
        v-else
        :id="id"
        class="side-items"
        :aria-label="archive ? t.workContextLifecycle.archiveList : t.workContexts.list"
      >
        <li
          v-for="row in rows"
          :key="row.id"
          :data-key="row.id"
          class="side-row entry"
          :class="{ current: row.current }"
          :tabindex="row.id === tabKey ? 0 : -1"
          :aria-current="row.current ? 'page' : undefined"
          @click="emit('open', row.id)"
          @keydown.enter.exact.prevent="emit('open', row.id)"
        >
          <span class="title">{{ row.title }}</span>
          <span class="meta"
            ><template v-if="row.workPackage">{{ t.workflow.features.workPackage.open }} · </template
            ><span class="state">{{ row.stateWord }}</span> · {{ row.detail }}</span
          >
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.work-context-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

/* Das Suchfeld über die ganze Breite, darunter Zustand und Archiv: In der schmalen Leiste bleibt so jedes Wort lesbar. */
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 0 16px 8px;
}

.filters input {
  flex: 1 1 100%;
  min-width: 0;
}

.filters select {
  flex: 1 1 auto;
  min-width: 0;
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

/* Wie die anderen leeren Listen der Seitenleiste: ein Wort auf der Linie bei 16 px. */
.side-empty {
  margin: 0;
  padding: 18px 16px;
  color: var(--muted);
  font-size: var(--text-m);
}

/* Zwei Zeilen: Name, darunter Zustand, Verknüpfungen und letzte Änderung (Clickdummy). */
.entry {
  display: grid;
  gap: 2px;
  padding: 6px 8px;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.title,
.meta {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.title {
  font-size: var(--text-m);
  font-weight: 600;
}

.meta {
  color: var(--muted);
  font-size: var(--text-s);
}

.state {
  color: var(--text);
}
</style>
