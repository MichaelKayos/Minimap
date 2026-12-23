<script setup lang="ts">
/**
 * Entwurf (workflow-board/61): die Liste des Feature Backlogs mit Priorität. Abschnitt „Epics“ mit ziehbaren Karten,
 * „Weitere Features“ und die Seite eines Epics mit ziehbaren Zeilen; die Reihenfolge kommt aus der Priorität (Q87),
 * nicht mehr aus der Dringlichkeit. Ohne `.minimap/workflow.json` steht „lokal gespeichert“ an den Abschnitten (Q93).
 * Bei aktiver Suche zeigt der Rahmen die echten Treffer; ziehen geht dann nicht.
 */
import { computed, useTemplateRef } from 'vue'
import { epicCards, sumsOf, type BacklogInput, type EpicCard } from '@src/shared/workflow/backlog'
import { currentLanguage, useMessages } from '@src/renderer/src/composables/use-i18n'
import { useBacklogSectionsStore } from '@src/renderer/src/stores/backlog-sections'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import { useWorkflowSessionsStore } from '@src/renderer/src/stores/workflow-sessions'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { featureStats, visibleFeatures } from '@src/renderer/src/workflow/feature-list'
import BacklogSection from '@src/renderer/src/components/workflow/BacklogSection.vue'
import EpicRow from './EpicRow.vue'
import ZiehbareFeatures from './ZiehbareFeatures.vue'
import { autopilot, featuresOf, priority, setAutopilot, setEpicOrder, setFeatureOrder } from './prioritaet'
import { ordered, shifted } from './reihenfolge'
import { textsFor } from './texte'
import { useReorder } from './use-ziehen'

const props = defineProps<{ environmentPath?: string | undefined }>()

const board = useWorkflowStateStore()
const boardSessions = useWorkflowSessionsStore()
const navigation = useWorkflowNavigationStore()
const backlogSections = useBacklogSectionsStore()
const t = useMessages()
const words = textsFor(currentLanguage())

const visible = computed(() => visibleFeatures(board.features, navigation.showSunset))
const stats = computed(() => featureStats(visible.value, board.ticketsOf, board.tickets, board.doneInMain))
const input = computed<BacklogInput>(() => ({
  features: board.features,
  epics: board.config?.epics ?? [],
  showSunset: navigation.showSunset,
  figuresOf: (id) => stats.value.get(id),
  attentionOf: boardSessions.attentionOf
}))
/** Die Karten in der Reihenfolge der Priorität, ihre Mitglieder ebenso (für die Namen auf der Karte). */
const cards = computed<EpicCard[]>(() =>
  ordered(board.config ? epicCards(input.value) : [], priority.epics).map((card) => ({
    ...card,
    members: ordered(card.members, priority.features[card.id] ?? [])
  }))
)
const local = computed(() => board.configSource === 'local')
const searching = computed(() => navigation.featureQuery.trim() !== '')
const openEpic = computed(() => (board.view === 'features' ? navigation.backEpic?.id : undefined))
const loose = computed(() => featuresOf(visible.value, ''))
const inEpic = computed(() => (openEpic.value ? featuresOf(visible.value, openEpic.value) : []))
const collapsed = computed(() => backlogSections.collapsedOf(props.environmentPath))

const epicReorder = useReorder({
  ids: () => cards.value.map(({ id }) => id),
  enabled: () => !searching.value,
  commit: (next) => setEpicOrder(next, board.features, cards.value)
})
const shownCards = computed(() => {
  const byId = new Map(cards.value.map((card) => [card.id, card]))
  return epicReorder.order.value.flatMap((id) => byId.get(id) ?? [])
})

function shiftEpic(id: string, delta: -1 | 1): void {
  const ids = cards.value.map((card) => card.id)
  const next = shifted(ids, id, delta)
  if (next.join() === ids.join()) return
  setEpicOrder(next, board.features, cards.value)
  requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-epic="${CSS.escape(id)}"]`)?.focus())
}

const autopilotCount = (card: EpicCard): number =>
  board.features.filter((one) => one.epic === card.id && autopilot.has(one.id)).length
function epicAutopilot(card: EpicCard, on: boolean): void {
  setAutopilot(
    board.features.filter((one) => one.epic === card.id).map(({ id }) => id),
    on
  )
}

const moveFeatures = (epic: string) => (next: string[]) => setFeatureOrder(epic, next, board.features, cards.value)

const epicList = useTemplateRef('epicList')
const looseList = useTemplateRef('looseList')
const epicPage = useTemplateRef('epicPage')
defineExpose({
  /** Zustand „mitten im Ziehen“: die Karte `id` schwebt über Position `to`. */
  freezeEpic: (id: string, to: number) => epicReorder.freeze(id, to),
  freezeFeature: (id: string, to: number) => (epicPage.value ?? looseList.value)?.freeze(id, to),
  reset: () => {
    epicReorder.reset()
    epicPage.value?.reset()
    looseList.value?.reset()
  },
  openMenu: (id: string) => (epicPage.value ?? looseList.value)?.openMenu(id),
  epicList
})
</script>

<template>
  <div v-if="openEpic" class="draft-list" data-draft>
    <p v-if="local" class="local">{{ words.local }}</p>
    <ZiehbareFeatures
      ref="epicPage"
      list-id="feature-list"
      :features="inEpic"
      :stats="stats"
      :autopilot="autopilot"
      :draggable="!searching"
      @move="moveFeatures(openEpic)($event)"
      @autopilot="(id, on) => setAutopilot([id], on)"
    />
  </div>
  <div v-else-if="!cards.length" class="draft-list" data-draft>
    <p v-if="local" class="local">{{ words.local }}</p>
    <ZiehbareFeatures
      ref="looseList"
      list-id="feature-list"
      :features="loose"
      :stats="stats"
      :autopilot="autopilot"
      :draggable="!searching"
      @move="moveFeatures('')($event)"
      @autopilot="(id, on) => setAutopilot([id], on)"
    />
  </div>
  <div v-else id="feature-list" class="sections draft-list" data-draft>
    <BacklogSection
      id="epics"
      :title="t.workflow.features.epics.sectionTitle"
      :count="cards.length"
      :open="!collapsed.includes('epics')"
      :attention="sumsOf(visible.filter((one) => one.epic), input)"
      @toggle="backlogSections.toggle(environmentPath, 'epics')"
    >
      <template #entry>
        <span v-if="local" class="local">{{ words.local }}</span>
      </template>
      <TransitionGroup
        ref="epicList"
        tag="ul"
        name="reorder"
        class="card-list"
        @dragover="epicReorder.allow"
        @drop="epicReorder.drop"
      >
        <li
          v-for="(card, index) in shownCards"
          :key="card.id"
          :class="{ lifted: epicReorder.dragging.value === card.id }"
          @dragstart="epicReorder.start(card.id, $event)"
          @dragover="epicReorder.over(card.id, $event)"
          @dragend="epicReorder.end"
        >
          <EpicRow
            :card="card"
            :first="index === 0"
            :last="index === shownCards.length - 1"
            :autopilot-count="autopilotCount(card)"
            :draggable="!searching"
            @shift="shiftEpic(card.id, $event)"
            @autopilot="epicAutopilot(card, $event)"
          />
        </li>
      </TransitionGroup>
    </BacklogSection>
    <BacklogSection
      v-if="loose.length"
      id="loose"
      :title="t.workflow.features.epics.looseTitle"
      :count="loose.length"
      :open="!collapsed.includes('loose')"
      :attention="sumsOf(loose, input)"
      @toggle="backlogSections.toggle(environmentPath, 'loose')"
    >
      <template #entry>
        <span v-if="local" class="local">{{ words.local }}</span>
      </template>
      <ZiehbareFeatures
        ref="looseList"
        :features="loose"
        :stats="stats"
        :autopilot="autopilot"
        :draggable="!searching"
        @move="moveFeatures('')($event)"
        @autopilot="(id, on) => setAutopilot([id], on)"
      />
    </BacklogSection>
  </div>
</template>

<style scoped src="@src/renderer/src/components/workflow/epic-card-list.css"></style>

<style scoped>
.local {
  color: var(--muted);
  font-size: var(--text-s);
}

p.local {
  margin: 0 0 8px;
}

.lifted {
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-m);
}

.lifted > * {
  visibility: hidden;
}

.reorder-move {
  transition: transform 160ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .reorder-move {
    transition: none;
  }
}
</style>
