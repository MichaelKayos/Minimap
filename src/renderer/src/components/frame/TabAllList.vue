<script setup lang="ts">
/**
 * „Alle Tabs“ rechts in der Leiste (app-rahmen/99, Plan Entscheidung 11, Clickdummy `prototype/tabs/TabLeiste.vue`,
 * gebaut wie `WorkspaceSwitcher.vue`): Der Knopf öffnet eine Liste mit Suchfeld, der Fokus steht darin. Jede Zeile
 * nennt Titel und „braucht dich“ als Wort, der vordere Tab ist ausgezeichnet. ↑/↓ wandern im Kreis, Enter bringt den
 * Tab nach vorn und schließt die Liste, Esc schließt sie und gibt den Fokus an den Knopf zurück, ein Klick daneben
 * schließt sie auch. Die Suche: `frame/tab-list.ts`.
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useDomEvent } from '../../composables/use-dom-event'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { useOverlay } from '../../composables/use-overlay'
import { cycleHit, tabHits } from '../../frame/tab-list'
import AppIcon from '../ui/AppIcon.vue'
import TabStatus from './TabStatus.vue'

/** Eine Zeile: der Tab mit Titel, Name für Vorleser und „braucht dich“. */
interface ListRow {
  id: number
  kind: 'workspace' | 'loose' | 'kept'
  title: string
  label: string
  needs: number
  front: boolean
}

const props = defineProps<{ rows: readonly ListRow[]; anchor: HTMLElement | null }>()
/** `keyboard`: mit Enter gewählt; dann bekommt der Tab in der Leiste den Fokus. */
const emit = defineEmits<{ show: [id: number, keyboard: boolean] }>()
/** Offen; der Knopf „Alle Tabs“ (`anchor`) steht in der Leiste neben „+“. */
const open = defineModel<boolean>('open', { required: true })

const t = useMessages()
const query = ref('')
const hit = ref(0)
const place = ref({ top: 0, right: 0 })
const panel = useTemplateRef('panel')
const search = useTemplateRef('search')
useOverlay('picker', () => open.value)

const hits = computed(() => tabHits(props.rows, query.value, currentLocale()))
const optionId = (id: number): string => `all-tabs-${id}`
const active = computed(() => hits.value[hit.value])

/** Unter dem Knopf, rechtsbündig; die Suche leer, markiert ist der vordere Tab. */
async function opened(): Promise<void> {
  const box = props.anchor?.getBoundingClientRect()
  place.value = { top: (box?.bottom ?? 0) + 2, right: Math.max(4, window.innerWidth - (box?.right ?? 0)) }
  query.value = ''
  await nextTick()
  hit.value = Math.max(
    0,
    hits.value.findIndex(({ front }) => front)
  )
  search.value?.focus({ preventScroll: true })
}

function close(returnFocus: boolean): void {
  open.value = false
  if (returnFocus) props.anchor?.focus()
}

function choose(row: ListRow | undefined, keyboard: boolean): void {
  if (!row) return
  close(false)
  emit('show', row.id, keyboard)
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') close(true)
  else if (event.key === 'ArrowDown' || event.key === 'ArrowUp')
    hit.value = cycleHit(hit.value, event.key === 'ArrowDown' ? 1 : -1, hits.value.length)
  else if (event.key === 'Enter') choose(active.value, true)
  else return
  event.preventDefault()
  event.stopPropagation()
}

/** Ein Klick daneben schließt; der auf den Knopf schaltet selbst. */
function outside(event: PointerEvent): void {
  const target = event.target as Node
  if (open.value && !panel.value?.contains(target) && !props.anchor?.contains(target)) close(false)
}

useDomEvent('window', 'pointerdown', outside, { capture: true })
watch(open, (now) => void (now && opened()), { immediate: true })
watch(query, () => (hit.value = 0))
// Die markierte Zeile bleibt in der rollenden Liste zu sehen, sofort.
watch(
  () => open.value && active.value?.id,
  (id) => {
    if (id !== false && id !== undefined)
      panel.value?.querySelector(`#${optionId(id)}`)?.scrollIntoView?.({ block: 'nearest' })
  },
  { flush: 'post' }
)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      ref="panel"
      class="picker-popover tab-all-list"
      role="dialog"
      :aria-label="t.tabs.allTabs"
      :style="{ top: `${place.top}px`, right: `${place.right}px` }"
      @keydown="onKeydown"
    >
      <input
        ref="search"
        class="tab-all-search"
        v-model="query"
        type="search"
        autocomplete="off"
        role="combobox"
        :aria-label="t.tabs.search"
        :placeholder="t.tabs.search"
        aria-expanded="true"
        aria-controls="all-tabs-results"
        aria-autocomplete="list"
        :aria-activedescendant="active ? optionId(active.id) : undefined"
      />
      <ul id="all-tabs-results" class="tab-all-options" role="listbox" :aria-label="t.tabs.allTabs">
        <li
          v-for="(row, index) in hits"
          :id="optionId(row.id)"
          :key="row.id"
          class="tab-all-option"
          role="option"
          :aria-selected="index === hit"
          :aria-current="row.front || undefined"
          :aria-label="row.label"
          :class="{ hit: index === hit }"
          @click="choose(row, false)"
        >
          <AppIcon v-if="row.kind === 'workspace'" class="tab-all-icon" name="split" />
          <span class="tab-all-title truncate" :class="{ loose: row.kind === 'loose', current: row.front }">{{
            row.title
          }}</span>
          <TabStatus v-if="row.needs" :count="row.needs" />
        </li>
        <li v-if="!hits.length" class="tab-all-option tab-all-empty" role="presentation">{{ t.tabs.noHits }}</li>
      </ul>
    </div>
  </Teleport>
</template>

<style scoped>
/* Fläche, Rahmen und Ecken wie die Bibliothek der Workspaces: `.picker-popover` (`styles/components.css`). */
.tab-all-list {
  width: min(340px, calc(100vw - 16px));
  padding: 6px;
}

.tab-all-search {
  box-sizing: border-box;
  width: 100%;
  margin-bottom: 6px;
}

.tab-all-options {
  max-height: min(360px, calc(100dvh - 120px));
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.tab-all-option {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  padding: 0 8px;
  border-radius: var(--radius-s);
  font-size: var(--text-m);
}

.tab-all-option.hit {
  background: var(--selected);
}

.tab-all-icon {
  flex: none;
  width: 14px;
  height: 14px;
}

.tab-all-title {
  flex: 1;
  min-width: 0;
}

.tab-all-title.loose {
  font-style: italic;
}

.tab-all-title.current {
  font-weight: 600;
}

.tab-all-empty {
  color: var(--muted);
}
</style>
