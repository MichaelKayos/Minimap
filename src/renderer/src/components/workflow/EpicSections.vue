<script setup lang="ts">
/**
 * Mit Epics: zwei Abschnitte, die Epic-Karten fest in ihrer Reihenfolge, darunter
 * „Weitere Features“. Die eingeklappten Abschnitte sind je Umgebung gemerkt (Entscheidung 5, user-interface/07).
 */
import { computed } from 'vue'
import {
  sumsOf,
  type BacklogInput,
  type BacklogSection as SectionId,
  type EpicCard
} from '../../../../shared/workflow/backlog'
import type { Feature } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import { useBacklogSectionsStore } from '../../stores/backlog-sections'
import type { FeatureStats } from '../../workflow/feature-list'
import BacklogSection from './BacklogSection.vue'
import EpicRow from './EpicRow.vue'
import FeatureRows from './FeatureRows.vue'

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
const backlogSections = useBacklogSectionsStore()
const collapsed = computed(() => backlogSections.collapsedOf(props.environmentPath))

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
      <p class="section-note truncate">{{ t.workflow.features.epics.sectionNote }}</p>
      <ul class="card-list">
        <li v-for="card in cards" :key="card.id">
          <EpicRow :card="card" />
        </li>
      </ul>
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
      <FeatureRows :features="loose" :stats="stats" />
    </BacklogSection>
  </div>
</template>

<style scoped src="./epic-card-list.css"></style>

<style scoped>
.section-note {
  margin: 0 0 12px;
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
