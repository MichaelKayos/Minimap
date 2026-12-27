<script setup lang="ts">
/**
 * Ein Eintrag im Umfang als Karte einer Bahn (D14): ein Epic mit seinen Features zum Aufklappen, ein Feature mit seinem
 * Fortschritt, ein Ticket mit seinem Zustand als Wort. Fehlt das Ziel, steht seine Kennung mit „nicht gefunden“ da.
 * Ziehen verschiebt die Karte in ein anderes Release (D15); ⋯ bietet dasselbe ohne Ziehen.
 */
import { computed, ref, useTemplateRef } from 'vue'
import { scopeKey } from '../../../../../shared/releases/scope'
import { useMessages } from '../../../composables/use-i18n'
import { usePlanDrag } from '../../../composables/use-plan-drag'
import type { PlanMenuPlace } from '../../../composables/use-plan-menu'
import { useReleasePlanningStore } from '../../../stores/release-planning'
import type { ScopeCard } from '../../../workflow/releases-view'
import PlanMoreButton from './PlanMoreButton.vue'
import ReleaseProgress from './ReleaseProgress.vue'
import ScopeCardFacts from './ScopeCardFacts.vue'
import ScopeCardHead from './ScopeCardHead.vue'
import ScopeTitle from './ScopeTitle.vue'

const props = defineProps<{
  card: ScopeCard
  /** Der Dateiname des Releases, in dessen Bahn die Karte steht. */
  from: string
  menuOpen: boolean
}>()
const emit = defineEmits<{ menu: [place: PlanMenuPlace] }>()

const planning = useReleasePlanningStore()
const t = useMessages()
const open = ref(false)
const more = useTemplateRef('more')
const entry = computed(() => ({ kind: props.card.kind, id: props.card.id }))
const drag = usePlanDrag(() => props.from)
const unsaved = computed(() => planning.isUnsaved(props.from, props.card))
const lifted = computed(() => {
  const card = planning.dragged
  return card?.from === props.from && scopeKey(card.entry) === scopeKey(props.card)
})
</script>

<template>
  <li
    class="scope-card plan-item"
    :class="[card.kind, { unsaved, lifted }]"
    draggable="true"
    @dragstart="drag.start($event, entry, card.title)"
    @dragend="drag.end"
    @contextmenu.prevent="more?.openAt($event)"
  >
    <div class="head">
      <ScopeCardHead v-model:open="open" :card="card" />
      <PlanMoreButton ref="more" :title="card.title" :open="menuOpen" @menu="emit('menu', $event)" />
    </div>
    <ReleaseProgress
      v-if="card.found && card.kind !== 'ticket'"
      :progress="card.progress"
      :states="card.states"
      :empty="t.workflow.features.noTickets"
    />
    <ScopeCardFacts :card="card" :unsaved="unsaved" />
    <ul v-if="open && card.members.length" class="members">
      <li v-for="member in card.members" :key="member.id">
        <ScopeTitle kind="feature" :id="member.id" :title="member.title" />
        <ReleaseProgress :progress="member.progress" :states="member.states" :empty="t.workflow.features.noTickets" />
      </li>
    </ul>
  </li>
</template>

<style scoped>
.scope-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  list-style: none;
  background: var(--base);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

/* Ein Epic ist ein Behälter: stärkerer Rahmen und eigenes Zeichen, wie die Epic-Karte im Feature Backlog. */
.scope-card.epic {
  background: var(--surface);
  border-color: var(--line-strong);
}

.scope-card:hover {
  border-color: var(--line-hover);
}

/* Geplant, aber noch nicht gespeichert; das Wort steht daneben. */
.scope-card.unsaved {
  border-style: dashed;
  border-color: var(--line-accent);
}

.head {
  display: flex;
  align-items: flex-start;
  gap: 4px;
}

.head .plan-more {
  margin: -2px -4px 0 0;
}

.members {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 8px 0 0;
  list-style: none;
  border-top: 1px solid var(--line);
}

.members .scope-title {
  font-size: var(--text-m);
}
</style>
