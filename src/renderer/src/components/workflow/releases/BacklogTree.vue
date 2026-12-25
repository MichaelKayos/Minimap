<script setup lang="ts">
/**
 * Der Backlog links auf der Planungsfläche (D14): Epics, Features und Tickets als Baum mit Suche und dem Filter „nicht
 * eingeplant“. Eine Karte aus einer Bahn hier ablegen nimmt sie aus dem Umfang (D15).
 */
import { computed, useTemplateRef } from 'vue'
import { useMessages } from '../../../composables/use-i18n'
import { usePlanDrop } from '../../../composables/use-plan-drag'
import { usePlanMenu } from '../../../composables/use-plan-menu'
import { useReleasePlanningStore } from '../../../stores/release-planning'
import { useWorkflowNavigationStore } from '../../../stores/workflow-navigation'
import { useWorkflowStateStore } from '../../../stores/workflow-state'
import { backlogRows } from '../../../workflow/release-backlog'
import type { ReleaseSource } from '../../../workflow/releases-view'
import AppIcon from '../../ui/AppIcon.vue'
import ContextMenu from '../../ui/ContextMenu.vue'
import BacklogTreeRow from './BacklogTreeRow.vue'

const props = defineProps<{ source: ReleaseSource }>()

const planning = useReleasePlanningStore()
const navigation = useWorkflowNavigationStore()
const board = useWorkflowStateStore()
const t = useMessages()
const words = computed(() => t.value.workflow.releases.planning)
const filter = useTemplateRef('filter')

const tree = computed(() =>
  backlogRows(props.source, {
    query: planning.query,
    unplannedOnly: planning.unplannedOnly,
    showSunset: navigation.showSunset,
    expanded: planning.expanded,
    looseOrder: board.config?.looseFeatures ?? [],
    versionsOf: planning.versionsOf
  })
)
const groups = computed(() => [
  { id: 'epics', title: '', rows: tree.value.epics },
  {
    id: 'loose',
    title: tree.value.epics.length ? t.value.workflow.features.epics.looseTitle : '',
    rows: tree.value.loose
  }
])
const rows = computed(() => [...tree.value.epics, ...tree.value.loose])
const nothing = computed(() => {
  if (rows.value.length) return ''
  if (planning.query.trim()) return words.value.noMatches
  return planning.unplannedOnly ? words.value.allPlanned : t.value.workflow.features.noTickets
})

const drop = usePlanDrop(() => null)
const { menu, row, items, label, open, close } = usePlanMenu({
  rows: () => rows.value.map(({ key, entry, title }) => ({ id: key, entry, title })),
  from: () => null,
  fallback: () => filter.value
})
</script>

<template>
  <aside
    class="release-backlog"
    :class="{ accepting: drop.accepting(), over: drop.over.value }"
    :aria-label="words.backlog"
    @dragover="drop.dragOver"
    @dragleave="drop.dragLeave"
    @drop="drop.drop"
  >
    <header>
      <div class="first">
        <h2>{{ words.backlog }}</h2>
        <button
          ref="filter"
          type="button"
          class="filter"
          :aria-pressed="planning.unplannedOnly"
          @click="planning.unplannedOnly = !planning.unplannedOnly"
        >
          <AppIcon name="filter" />{{ words.unplannedOnly }}
        </button>
      </div>
      <span class="search-field">
        <AppIcon name="search" class="glass" />
        <input v-model="planning.query" type="search" :placeholder="words.search" :aria-label="words.search" />
      </span>
    </header>
    <div class="tree">
      <p v-if="nothing" class="nothing">{{ nothing }}</p>
      <template v-for="group in groups" :key="group.id">
        <h3 v-if="group.title && group.rows.length">{{ group.title }}</h3>
        <ul v-if="group.rows.length">
          <BacklogTreeRow
            v-for="one in group.rows"
            :key="one.key"
            :row="one"
            :menu-open="row?.id === one.key"
            @menu="open(one.key, $event)"
          />
        </ul>
      </template>
    </div>
    <ContextMenu
      v-if="menu && items.length"
      :key="menu.id"
      :items="items"
      :x="menu.x"
      :y="menu.y"
      :label="label"
      @close="close"
    />
  </aside>
</template>

<style scoped src="./plan-drop.css"></style>

<style scoped>
.release-backlog {
  display: flex;
  flex: 0 0 clamp(240px, 28%, 280px);
  flex-direction: column;
  /* Lange Fortschritte brechen um, sie machen die Spalte nicht breiter. */
  min-width: 0;
  min-height: 0;
  background: var(--sidebar);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
}

header {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 12px 10px 14px;
  border-bottom: 1px solid var(--line);
}

.first {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 8px;
}

h2 {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 700;
}

.search-field {
  align-items: center;
}

.glass {
  position: absolute;
  left: 8px;
  width: 14px;
  height: 14px;
  color: var(--muted);
  pointer-events: none;
}

input {
  width: 100%;
  min-width: 0;
  min-height: 30px;
  padding-left: 28px;
  font-size: var(--text-m);
}

.filter {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 24px;
  padding: 0 8px;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-s);
  background: transparent;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
  cursor: pointer;
}

.filter:hover {
  color: var(--text);
  border-color: var(--line-hover);
}

.filter[aria-pressed='true'] {
  color: var(--accent);
  background: var(--selected);
  border-color: var(--line-accent);
}

.filter .ui-icon {
  width: 12px;
  height: 12px;
}

.tree {
  flex: 1;
  min-height: 0;
  padding: 6px;
  overflow-y: auto;
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

h3 {
  margin: 14px 8px 4px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.nothing {
  margin: 12px 8px;
  color: var(--muted);
  font-size: var(--text-m);
}

@container workflow (max-width: 560px) {
  .release-backlog {
    flex: none;
    max-height: 280px;
  }
}
</style>
