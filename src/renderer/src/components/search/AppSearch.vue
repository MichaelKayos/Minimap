<script setup lang="ts">
/**
 * Die Suche der App (suche/02, Plan `.scratch/suche/specs/app-suche.md`): ein
 * Overlay über allem, Eingabe oben, Treffer in Gruppen, Filter-Reiter im Fuß.
 * Rahmen und Eingabezeile teilt sie mit der Dateisuche (`SearchDialog.vue`).
 * Was sie findet, liefern die Quellen (`use-search-sources.ts`).
 */
import { computed, useTemplateRef, watch } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useAppSearch } from '../../composables/use-app-search'
import { useInvestigation } from '../../composables/use-investigation'
import { activeHitId, appSearchKey, opensBeside } from '../../search/app-search-keys'
import { cycleTab, type SearchGroup, type SearchHit, type SearchTab } from '../../search/app-search'
import { useEnvironmentStore } from '../../stores/environment'
import AppIcon from '../ui/AppIcon.vue'
import SearchDialog from './SearchDialog.vue'
import SearchGroupHead from './SearchGroupHead.vue'
import SearchHitRow from './SearchHitRow.vue'

const props = defineProps<{ tab: SearchTab }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const environments = useEnvironmentStore()
const search = useAppSearch(props.tab)
const navigation = useInvestigation()
const canSearchLogs = computed(
  () => search.tab.value === 'text' && environments.environment && navigation.available('harnessDetails')
)
async function findLogs() {
  const term = search.query.value
  emit('close')
  await navigation.open('harnessDetails', term, 'search')
}
const { input, highlighted } = search
const dialog = useTemplateRef('dialog')
const list = useTemplateRef('list')

const placeholder = computed(() => {
  const folder = environments.environment?.name
  return folder ? t.value.search.placeholder(folder) : t.value.search.placeholderStart
})
const activeDescendant = computed(() => activeHitId(search.hits.value.length, highlighted.value))
/** Der Platz jedes Treffers in der Liste über alle Gruppen. */
const indexOf = computed(() => new Map(search.hits.value.map((hit, index) => [hit, index])))
const at = (hit: SearchHit): number => indexOf.value.get(hit) ?? -1
/** Der Name einer Gruppe; eine Gruppe je Datei (Reiter „Text“) hat stattdessen ihren Kopf. */
const groupName = (group: SearchGroup): string => (group.head ? '' : t.value.search.groups[group.id])
/** Der Hinweis unter den Treffern: Stand der Textsuche oder „Nichts passt“. */
const notice = computed((): { text: string; alert: boolean } | undefined => {
  const words = t.value.search
  const text = search.text.value
  if (text?.kind === 'failed')
    return { text: text.reason === 'rg-missing' ? words.textMissing : words.textFailed, alert: true }
  if (text?.kind === 'busy') return { text: words.textBusy, alert: false }
  if (text?.kind === 'found')
    return { text: words.textFound(text.lines, text.files, text.chats, text.more), alert: false }
  return search.noMatch.value ? { text: words.noMatch(search.query.value), alert: false } : undefined
})

// Die Markierung bleibt im Blick, auch nach neuer Eingabe.
watch(activeDescendant, (id) => id && list.value?.querySelector(`#${id}`)?.scrollIntoView({ block: 'nearest' }), {
  flush: 'post'
})

type KeyAction = NonNullable<ReturnType<typeof appSearchKey>['action']>
const openHighlighted = (where: 'here' | 'beside'): void =>
  void search.open(search.hits.value[highlighted.value], where)
const stepTab = (step: 1 | -1): void => search.chooseTab(cycleTab(search.tabs.value, search.tab.value, step))
const keyActions: Record<KeyAction, () => void> = {
  close: () => emit('close'),
  next: () => search.move(1),
  previous: () => search.move(-1),
  'next-tab': () => stepTab(1),
  'previous-tab': () => stepTab(-1),
  'sessions-tab': () => search.startOver('sessions'),
  'files-tab': () => search.startOver('files'),
  open: () => openHighlighted('here'),
  'open-beside': () => openHighlighted('beside')
}

function keydown(event: KeyboardEvent): void {
  const { key, ctrlKey, metaKey, altKey, shiftKey, isComposing, repeat } = event
  const inField = dialog.value?.isField(event.target) ?? false
  const { action, swallowed } = appSearchKey(
    { key, ctrlKey, metaKey, altKey, shiftKey, isComposing, repeat, inField },
    api.host.id
  )
  if (!swallowed) return
  event.preventDefault()
  // Esc schließt nur die Suche, nicht auch, was darunter liegt.
  event.stopPropagation()
  if (action) keyActions[action]()
}

function picked(hit: SearchHit, event: MouseEvent): void {
  void search.open(hit, opensBeside(event, api.host.id) ? 'beside' : 'here')
}
</script>

<template>
  <SearchDialog
    ref="dialog"
    v-model="input"
    class="app-search"
    :aria-label="t.search.label"
    :field-label="t.search.field"
    controls="app-search-hits"
    :active-descendant="activeDescendant"
    :placeholder="placeholder"
    :close-label="t.search.close"
    @close="emit('close')"
    @keydown="keydown"
  >
    <template #icon><AppIcon name="search" /></template>
    <div class="results">
      <ul id="app-search-hits" ref="list" role="listbox" :aria-label="t.search.hits">
        <li v-for="group in search.groups.value" :key="group.head?.key ?? group.id" role="presentation">
          <SearchGroupHead :group="group" :name="groupName(group)" />
          <ul role="group" :aria-labelledby="`app-search-group-${group.id}`">
            <li
              v-for="hit in group.hits"
              :id="`app-search-hit-${at(hit)}`"
              :key="`${hit.source}:${hit.id}`"
              role="option"
              class="hit"
              :class="{
                highlighted: at(hit) === highlighted,
                faded: hit.faded,
                line: hit.line !== undefined,
                more: hit.more
              }"
              :aria-selected="at(hit) === highlighted"
              :data-hit="`${hit.source}:${hit.id}`"
              @mousemove="highlighted = at(hit)"
              @click="picked(hit, $event)"
            >
              <SearchHitRow :hit="hit" />
            </li>
          </ul>
        </li>
      </ul>
    </div>
    <p v-if="notice" class="hint" :class="{ failure: notice.alert }" :role="notice.alert ? 'alert' : 'status'">
      {{ notice.text }}
    </p>
    <button v-if="canSearchLogs" class="button small" @keydown.enter.stop @click="findLogs">
      {{ t.search.journal }}
    </button>
    <div class="search-footer" role="tablist" :aria-label="t.search.filters">
      <button
        v-for="tab in search.tabs.value"
        :key="tab"
        type="button"
        role="tab"
        tabindex="-1"
        :aria-selected="tab === search.tab.value"
        :data-tab="tab"
        @click="search.chooseTab(tab)"
      >
        {{ t.search.tabs[tab] }}
      </button>
    </div>
  </SearchDialog>
</template>

<style scoped>
.app-search {
  width: min(640px, calc(100vw - 22px));
}

/* Die Spalte im Rahmen (`SearchDialog.vue`): Nur die Treffer scrollen. */
.app-search :deep(.box) {
  display: flex;
  flex-direction: column;
  max-height: inherit;
}

.results {
  flex: 1;
  min-height: 0;
  max-height: min(420px, 56vh);
}

.hit {
  min-height: 22px;
  padding: 6px 9px;
}

.hit.faded :deep(.name),
.hit.more {
  color: var(--muted);
}

/* „Alle …“ unter einer gekürzten Gruppe: leiser als die Treffer, wie der Link im Kopf des Klickdummys. */
.hit.more {
  font-size: var(--text-s);
}

.hit.more.highlighted {
  color: var(--text);
}

.hint {
  padding: 8px 13px 10px;
}

.hint.failure {
  color: var(--red);
}

.search-footer {
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  overflow-x: auto;
  scrollbar-width: none;
}

.search-footer [role='tab'] {
  flex: none;
  min-height: 28px;
  padding: 0 10px;
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: var(--radius-m);
  font-size: var(--text-m);
  cursor: pointer;
}

.search-footer [role='tab']:hover,
.search-footer [role='tab'][aria-selected='true'] {
  color: var(--text);
  background: var(--hover);
}

.search-footer [role='tab'][aria-selected='true'] {
  font-weight: 600;
}

.search-footer [role='tab']:focus-visible {
  outline-offset: -2px;
}
</style>
