<script setup lang="ts">
/**
 * Mit Epics: zwei Abschnitte, die Epic-Karten fest in ihrer Reihenfolge, darunter
 * „Weitere Features“. Die eingeklappten Abschnitte sind je Umgebung gemerkt (Entscheidung 5, user-interface/07).
 * Beide ordnet der Nutzer per Ziehen und Tastatur (workflow-board/61, Q104): die eingetragenen Epics
 * (die Liste `epics`), die übrigen ohne Eintrag stehen fest dahinter; „Weitere Features“ schreibt `looseFeatures`.
 */
import { computed } from 'vue'
import { sumsOf, type BacklogInput, type EpicCard } from '../../../../shared/workflow/backlog'
import type { BacklogSection as SectionId } from '../../../../shared/workflow/backlog-sections'
import type { Feature } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useBacklogSectionsStore } from '../../stores/backlog-sections'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useListOrder } from '../../composables/use-list-order'
import type { FeatureStats } from '../../workflow/feature-list'
import BacklogSection from './BacklogSection.vue'
import EpicRow from './EpicRow.vue'
import FeatureRows from './FeatureRows.vue'
import LocalOrder from './LocalOrder.vue'

const props = defineProps<{
  cards: readonly EpicCard[]
  /** Die sichtbaren Features mit Epic, für die Summe im Kopf des Abschnitts „Epics“. */
  epicFeatures: readonly Feature[]
  loose: readonly Feature[]
  input: BacklogInput
  stats: ReadonlyMap<string, FeatureStats>
  environmentPath?: string | undefined
}>()

const t = useMessages()
const board = useWorkflowStateStore()
const backlogSections = useBacklogSectionsStore()
const collapsed = computed(() => backlogSections.collapsedOf(props.environmentPath))

const listed = computed(() => props.cards.filter((card) => card.listed))
const byId = computed(() => new Map(props.cards.map((card) => [card.id, card])))
const epicCard = (id: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`#feature-list [data-epic="${CSS.escape(id)}"]`)
const epicOrder = useListOrder({
  ids: () => listed.value.map(({ id }) => id),
  list: () => (board.config ? { kind: 'epics' } : undefined),
  titleOf: (id) => byId.value.get(id)?.title ?? id,
  focus: (id) => epicCard(id)?.focus()
})
/** Die eingetragenen in der Folge, die gerade gilt, dann die ohne Eintrag. */
const shownCards = computed(() => [
  ...epicOrder.order.value.flatMap((id) => byId.value.get(id) ?? []),
  ...props.cards.filter((card) => !card.listed)
])

function toggle(section: SectionId): void {
  backlogSections.toggle(props.environmentPath, section)
}
</script>

<template>
  <div id="feature-list" class="sections">
    <BacklogSection
      id="epics"
      :title="t.workflow.features.epics.sectionTitle"
      :count="cards.length"
      :open="!collapsed.includes('epics')"
      :attention="sumsOf(epicFeatures, input)"
      @toggle="toggle('epics')"
    >
      <template #entry>
        <LocalOrder inline />
      </template>
      <TransitionGroup tag="ul" class="card-list" @dragover="epicOrder.allow" @drop="epicOrder.drop">
        <li
          v-for="card in shownCards"
          :key="card.id"
          :data-lifted="epicOrder.dragging.value === card.id || undefined"
          @dragstart="card.listed && epicOrder.start(card.id, $event)"
          @dragover="card.listed && epicOrder.over(card.id, $event)"
          @dragend="epicOrder.end"
        >
          <EpicRow :card="card" :place="epicOrder.place(card.id)" @shift="epicOrder.shift(card.id, $event)" />
        </li>
      </TransitionGroup>
      <p v-if="epicOrder.enabled()" class="visually-hidden" role="status">{{ epicOrder.announce.value }}</p>
    </BacklogSection>
    <BacklogSection
      v-if="loose.length"
      id="loose"
      :title="t.workflow.features.epics.looseTitle"
      :count="loose.length"
      :open="!collapsed.includes('loose')"
      :attention="sumsOf(loose, input)"
      @toggle="toggle('loose')"
    >
      <template #entry>
        <LocalOrder inline />
      </template>
      <FeatureRows
        :features="loose"
        :stats="stats"
        :order="board.config ? { kind: 'features', epic: '' } : undefined"
      />
    </BacklogSection>
  </div>
</template>

<style scoped src="./epic-card-list.css"></style>

<style scoped src="./reorder.css"></style>
