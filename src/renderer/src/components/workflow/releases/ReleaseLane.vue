<script setup lang="ts">
/**
 * Die Bahn eines offenen Releases (D14): Version, Name, Status, Zieldatum mit seinem Risiko (D18), Fortschritt und
 * die Zustände der Tickets als Wort, darunter die Einträge des Umfangs als Karten. Die Version öffnet die Seite des
 * Releases. Eine Karte hier ablegen plant sie ein oder verschiebt sie hierher (D15); „Neues Ticket …“ legt eines an und
 * plant es hier ein (D17).
 */
import { computed, useTemplateRef } from 'vue'
import { releaseProgress } from '../../../../../shared/releases/scope'
import { useMessages } from '../../../composables/use-i18n'
import { usePlanDrop } from '../../../composables/use-plan-drag'
import { usePlanMenu } from '../../../composables/use-plan-menu'
import { useToday } from '../../../composables/use-today'
import { useReleasePlanningStore } from '../../../stores/release-planning'
import { useWorkflowDialogsStore } from '../../../stores/workflow-dialogs'
import { useWorkflowNavigationStore } from '../../../stores/workflow-navigation'
import {
  dayText,
  emptyWord,
  releaseStates,
  scopeCards,
  type ReleaseSource,
  type ShownRelease
} from '../../../workflow/releases-view'
import { dateRisk } from '../../../workflow/release-risks'
import AppIcon from '../../ui/AppIcon.vue'
import ContextMenu from '../../ui/ContextMenu.vue'
import ReleaseProblems from './ReleaseProblems.vue'
import ReleaseProgress from './ReleaseProgress.vue'
import RiskWord from './RiskWord.vue'
import ScopeCard from './ScopeCard.vue'

const props = defineProps<{ entry: ShownRelease; source: ReleaseSource }>()

const navigation = useWorkflowNavigationStore()
const planning = useReleasePlanningStore()
const dialogs = useWorkflowDialogsStore()
const t = useMessages()
const release = computed(() => props.entry.release)
const cards = computed(() => scopeCards(release.value, props.source))
const progress = computed(() => releaseProgress(release.value, props.source))
const today = useToday()
const overdue = computed(() => dateRisk(release.value, today.value))
const states = computed(() => releaseStates(release.value, props.source))
const version = useTemplateRef('version')
const drop = usePlanDrop(() => props.entry.fileName)
/** Die Karte, die hier landet, solange sie über der Bahn schwebt. */
const landing = computed(() => (drop.over.value ? planning.dragged?.title : undefined))
const { menu, row, items, label, open, close } = usePlanMenu({
  rows: () => cards.value.map(({ key, kind, id, title }) => ({ id: key, entry: { kind, id }, title })),
  from: () => props.entry.fileName,
  fallback: () => version.value
})
</script>

<template>
  <section
    class="release-lane"
    :class="{ accepting: drop.accepting(), over: drop.over.value }"
    :aria-label="[release.version, release.name].filter(Boolean).join(' ')"
    @dragover="drop.dragOver"
    @dragleave="drop.dragLeave"
    @drop="drop.drop"
  >
    <header>
      <div class="first">
        <button ref="version" type="button" class="version" @click="navigation.showRelease(entry.fileName)">
          {{ release.version }}<AppIcon name="arrow" class="go" />
        </button>
        <span class="status">{{ t.workflow.releases.common.status[release.status] }}</span>
      </div>
      <p v-if="release.name" class="name">{{ release.name }}</p>
      <p class="date">
        <span>{{ dayText(release.plannedReleaseDate) }}</span>
        <RiskWord v-if="overdue" class="overdue" :risk="overdue" />
      </p>
      <ReleaseProgress :progress="progress" :states="states" :empty="emptyWord(release)" />
      <ReleaseProblems :problems="entry.problems" />
    </header>
    <ul v-if="cards.length || landing" class="cards">
      <ScopeCard
        v-for="card in cards"
        :key="card.key"
        :card="card"
        :from="entry.fileName"
        :menu-open="row?.id === card.key"
        @menu="open(card.key, $event)"
      />
      <li v-if="landing" class="landing" aria-hidden="true">{{ landing }}</li>
    </ul>
    <footer>
      <button
        type="button"
        class="button quiet small"
        @click="dialogs.show({ kind: 'new-release-ticket', fileName: entry.fileName })"
      >
        {{ t.workflow.newTicket.title }} …
      </button>
    </footer>
    <ContextMenu
      v-if="menu && row"
      :key="menu.id"
      :items="items"
      :x="menu.x"
      :y="menu.y"
      :label="label"
      @close="close"
    />
  </section>
</template>

<style scoped src="./plan-drop.css"></style>

<style scoped>
.release-lane {
  display: flex;
  flex: 1 0 224px;
  flex-direction: column;
  max-width: 340px;
  min-height: 0;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
}

header {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--line);
}

header p {
  margin: 0;
}

.first {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.version {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 0;
  color: var(--text);
  font: inherit;
  font-size: var(--text-l);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  text-align: left;
  overflow-wrap: anywhere;
  background: none;
  border: 0;
  cursor: pointer;
}

.version .go {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--muted);
}

.version:is(:hover, :focus-visible) .go {
  color: var(--accent);
}

.status,
.date {
  color: var(--muted);
  font-size: var(--text-s);
}

.status {
  white-space: nowrap;
}

.date {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
}

/* Vor `header p`: Der Balken steht mit Abstand unter dem Datum. */
header .date {
  margin-bottom: 6px;
}

.overdue {
  color: var(--text);
  font-weight: 600;
}

.name {
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

.cards {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-height: 72px;
  margin: 0;
  padding: 10px;
  overflow-y: auto;
}

footer {
  margin-top: auto;
  padding: 6px 10px 10px;
}

.landing {
  padding: 10px 12px;
  color: var(--accent);
  font-size: var(--text-m);
  font-weight: 600;
  overflow-wrap: anywhere;
  border: 1px dashed var(--line-accent);
  border-radius: var(--radius-m);
}

/* Umgebrochen füllt eine Bahn die Zeile, siehe `PlanningSurface`. */
@container workflow (max-width: 760px) {
  .release-lane {
    flex-shrink: 1;
    max-width: none;
  }
}
</style>
