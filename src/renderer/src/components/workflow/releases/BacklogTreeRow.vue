<script setup lang="ts">
/**
 * Eine Zeile des Backlogs auf der Planungsfläche: Titel, darunter Fortschritt oder Zustand als Wort, rechts die Version
 * ihres offenen Releases (Festlegung 15). Sie lässt sich auf eine Bahn ziehen; ⋯ plant ohne Ziehen ein.
 */
import { computed, useTemplateRef } from 'vue'
import { scopeKey } from '../../../../../shared/releases/scope'
import { useMessages } from '../../../composables/use-i18n'
import { usePlanDrag } from '../../../composables/use-plan-drag'
import type { PlanMenuPlace } from '../../../composables/use-plan-menu'
import { useReleasePlanningStore } from '../../../stores/release-planning'
import type { BacklogRow } from '../../../workflow/release-backlog'
import { kindIcons, progressText } from '../../../workflow/releases-view'
import AppIcon from '../../ui/AppIcon.vue'
import PlanMoreButton from './PlanMoreButton.vue'
import ScopeTicketState from './ScopeTicketState.vue'

const props = defineProps<{ row: BacklogRow; menuOpen: boolean }>()
const emit = defineEmits<{ menu: [place: PlanMenuPlace] }>()

const planning = useReleasePlanningStore()
const t = useMessages()
const words = computed(() => t.value.workflow.releases)
const drag = usePlanDrag(() => null)
const more = useTemplateRef('more')

const badge = computed(() => {
  const [first, ...others] = props.row.versions
  return first === undefined ? '' : words.value.planning.badge(first, others.length)
})
const lifted = computed(() => {
  const card = planning.dragged
  return card?.from === null && scopeKey(card.entry) === scopeKey(props.row.entry)
})
const plannable = computed(() => planning.targetsOf(props.row.entry).length > 0)
</script>

<template>
  <li
    class="backlog-row plan-item"
    :class="[row.entry.kind, { lifted }]"
    :style="{ '--depth': row.depth }"
    :draggable="plannable"
    @dragstart="drag.start($event, row.entry, row.title)"
    @dragend="drag.end"
    @contextmenu.prevent="more?.openAt($event)"
  >
    <button
      v-if="row.foldable"
      type="button"
      class="fold"
      :aria-expanded="row.open"
      :aria-label="row.title"
      @click="planning.toggle(row.key)"
    >
      <AppIcon name="down" :class="{ open: row.open }" />
    </button>
    <span v-else class="fold" aria-hidden="true"></span>
    <AppIcon :name="kindIcons[row.entry.kind]" class="kind-icon" />
    <span class="text">
      <span class="title" :title="row.title">{{ row.title }}</span>
      <span class="stand">
        <template v-if="'state' in row.stand">
          <span class="reference">#{{ row.stand.number }}</span>
          <ScopeTicketState :state="row.stand.state" />
        </template>
        <template v-else>{{ progressText(row.stand.progress, t.workflow.features.noTickets) }}</template>
      </span>
    </span>
    <span v-if="badge" class="quiet-badge version">{{ badge }}</span>
    <PlanMoreButton
      ref="more"
      :title="row.title"
      :open="menuOpen"
      :disabled="!plannable"
      @menu="emit('menu', $event)"
    />
  </li>
</template>

<style scoped>
/* Fortschritt oder Zustand steht unter Titel, Plakette und ⋯ über die ganze Breite: Die Spalte ist schmal. */
.backlog-row {
  display: grid;
  grid-template-columns: 20px 14px minmax(0, 1fr) auto auto;
  align-items: center;
  column-gap: 6px;
  min-height: 40px;
  padding: 2px 2px 4px calc(2px + var(--depth) * 14px);
  border-radius: var(--radius-s);
}

.backlog-row:hover {
  background: var(--hover);
}

.fold {
  display: grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 24px;
  padding: 0;
  color: var(--muted);
  background: none;
  border: 0;
}

button.fold {
  cursor: pointer;
}

.fold .ui-icon {
  width: 12px;
  height: 12px;
  transform: rotate(-90deg);
}

.fold .ui-icon.open {
  transform: none;
}

.kind-icon {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--muted);
}

.epic .kind-icon {
  color: var(--accent);
}

.text {
  display: contents;
}

.title {
  overflow: hidden;
  font-size: var(--text-m);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.epic .title {
  font-weight: 600;
}

.stand {
  display: flex;
  grid-row: 2;
  grid-column: 3 / -1;
  flex-wrap: wrap;
  gap: 0 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
  text-wrap: balance;
}

.reference {
  font-family: var(--mono);
}

.version {
  grid-column: 4;
  font-variant-numeric: tabular-nums;
}

.plan-more {
  grid-column: 5;
}
</style>
