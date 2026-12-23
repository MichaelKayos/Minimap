<script setup lang="ts">
/**
 * Das Feature Backlog: Kopf mit Basisordner und Zählung, Aktionen und die
 * Liste der Features in der Reihenfolge der Priorität (workflow-board/60,
 * `epics[].features` und `looseFeatures` der Konfiguration); wo eine Session
 * dich braucht, sagt die Zeile „brauchen dich“ im Kopf und die Karte selbst.
 * Gibt es Epics (workflow-board/49), stehen ihre Karten in fester Reihenfolge
 * in einem Abschnitt „Epics“ über „Weitere Features“; ein Klick öffnet das Epic:
 * dieselbe Seite mit nur seinen Features. Mit Suchbegriff ist die Übersicht flach
 * und nach Dringlichkeit. Ohne Suchbegriff ordnet der Nutzer Epics und Features
 * per Ziehen und Tastatur (workflow-board/61).
 */
import { computed, ref, useTemplateRef } from 'vue'
import { epicCardOf, epicCards, needsYouEntries, type BacklogInput } from '../../../../shared/workflow/backlog'
import { useKeys } from '../../composables/use-keys'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowSessionsStore } from '../../stores/workflow-sessions'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import LoadingNotice from '../ui/LoadingNotice.vue'
import FeatureListResults from './FeatureListResults.vue'
import WorkPackagePanel from './WorkPackagePanel.vue'
import FeatureBacklogHeader from './FeatureBacklogHeader.vue'
import FeatureEpicHeader from './FeatureEpicHeader.vue'
import {
  featureStats,
  openTotal as openTotalOf,
  rootNotices,
  sunsetCount as sunsetCountOf,
  visibleFeatures
} from '../../workflow/feature-list'
import { backlogSearch, firstHit } from '../../workflow/backlog-search'
import FeatureFilters from './FeatureFilters.vue'
import BacklogActivity from './BacklogActivity.vue'

/** `environmentPath`: Bezug für die gemerkten Abschnitte; ohne sie gilt der Zustand nur, solange die Ansicht offen ist. */
defineProps<{ environmentPath?: string | undefined }>()

const packaging = ref(false)
const board = useWorkflowStateStore()
const boardSessions = useWorkflowSessionsStore()
const navigation = useWorkflowNavigationStore()
const t = useMessages()
const search = useTemplateRef('search')

/** Eingestellte nur mit „Eingestellte zeigen“. */
const visible = computed(() => visibleFeatures(board.features, navigation.showSunset))
const sunsetCount = computed(() => sunsetCountOf(board.features))

/** Zähler je sichtbarem Feature, einmal gerechnet (`featureStats`). */
const stats = computed(() => featureStats(visible.value, board.ticketsOf, board.tickets, board.doneInMain))

/** Offene Tickets der sichtbaren Features, für die Kopfzeile. */
const openTotal = computed(() => openTotalOf(stats.value))

/**
 * Epics gibt es erst, wenn die Konfiguration gelesen ist: Davor stehen alle
 * Features flach da, statt kurz als Epics ohne Eintrag.
 */
const epics = computed(() => board.config?.epics ?? [])
const looseOrder = computed(() => board.config?.looseFeatures ?? [])
const input = computed<BacklogInput>(() => ({
  features: board.features,
  epics: epics.value,
  showSunset: navigation.showSunset,
  figuresOf: (id) => stats.value.get(id),
  attentionOf: boardSessions.attentionOf
}))
const cards = computed(() => (board.config ? epicCards(input.value) : []))
const epicMode = computed(() => cards.value.length > 0)
/** Das geöffnete Epic; `navigation.backEpic` gibt es erst mit Stand und Konfiguration, und nur solange das Epic besteht. */
const openCard = computed(() => {
  const id = navigation.backEpic?.id
  return id && board.view === 'features' ? epicCardOf(input.value, id) : undefined
})
const epicSunsetCount = computed(
  () => board.features.filter((one) => one.epic === openCard.value?.id && one.sunset).length
)
/** Suche und „Eingestellte zeigen“ gelten auf der Seite eines Epics nur für seine Features. */
const filterable = computed(() => (openCard.value ? openCard.value.featureCount : board.features.length) > 0)
const shownSunsetCount = computed(() => (openCard.value ? epicSunsetCount.value : sunsetCount.value))

/** Die Treffer der Suche; ohne Epics eine flache Liste, nach der Priorität, beim Suchen nach Dringlichkeit. */
const backlog = computed(() =>
  backlogSearch(
    {
      query: navigation.featureQuery,
      input: input.value,
      openCard: openCard.value,
      epicMode: epicMode.value,
      visible: visible.value,
      looseOrder: looseOrder.value
    },
    t.value.workflow.features
  )
)
const searching = computed(() => backlog.value.searching)

/** Enter in der Suche öffnet den ersten Treffer. */
function openFirst(): void {
  const hit = firstHit(backlog.value)
  if (hit?.kind === 'epic') navigation.showEpic(hit.id)
  else if (hit) navigation.showBoard(hit.id)
}
const needsYou = computed(() =>
  epicMode.value && !searching.value && !openCard.value
    ? needsYouEntries(visible.value, epics.value, boardSessions.attentionOf)
    : []
)

/* Hinweise zum Basisordner: Fehler gerahmt in Rot; ein fehlender Ordner ruhig, ohne Features im leeren Zustand. */
const notices = computed(() => rootNotices(board.snapshot, board.features.length))
const missingInEmpty = computed(() => notices.value.missingInEmpty)

const configureTitle = computed(() => (board.config ? undefined : t.value.workflow.features.configureLoading))
/*
 * Strg/Cmd+F setzt den Fokus in die Suche, solange die Übersicht offen ist und kein Overlay darüber liegt.
 * Hier öffnet Strg+F nicht die Suche mit „Sessions“ (`use-session-search-key.ts`, suche/07, Q13).
 */
useKeys({
  'features-search': () => {
    if (!search.value) return false
    search.value.focus()
    search.value.select()
  }
})
</script>

<template>
  <section class="page features" :class="{ 'epic-page': openCard }" aria-labelledby="features-title">
    <FeatureEpicHeader v-if="openCard" :card="openCard" :configure-title="configureTitle" />
    <FeatureBacklogHeader
      v-else
      @package="packaging = true"
      :epic-mode="epicMode"
      :epic-count="cards.length"
      :visible-count="visible.length"
      :open-total="openTotal"
      :needs-you="needsYou"
      :configure-title="configureTitle"
    />
    <div v-if="packaging" class="body"><WorkPackagePanel @close="packaging = false" /></div>
    <div v-else class="body">
      <LoadingNotice v-if="!board.snapshot" :label="t.workflow.features.loading" />
      <template v-else>
        <BacklogActivity
          v-if="!openCard"
          :environment-path="environmentPath"
          :searching="searching"
          :notices="notices"
        />
        <FeatureFilters
          v-if="filterable"
          ref="search"
          :sunset-count="shownSunsetCount"
          :placeholder="backlog.label"
          @submit="openFirst"
        />
        <!-- Die Zahl steht im Kopf; hier nur beim Suchen sichtbar, sonst nur für Screenreader. -->
        <p id="feature-list-heading" class="list-heading" :class="{ 'visually-hidden': !searching }" role="status">
          {{ backlog.heading }}
        </p>

        <FeatureListResults
          :backlog="backlog"
          :cards="cards"
          :open-card="openCard"
          :input="input"
          :visible="visible"
          :stats="stats"
          :sunset-count="shownSunsetCount"
          :missing-in-empty="missingInEmpty"
          :root="board.snapshot.root"
          :configured="!!board.config"
          :loose-order="looseOrder"
          :environment-path="environmentPath"
        />
      </template>
    </div>
  </section>
</template>

<style scoped>
.list-heading {
  color: var(--muted);
  font-size: var(--text-s);
}

.list-heading:not(.visually-hidden) {
  margin: 0 0 8px;
}
</style>
