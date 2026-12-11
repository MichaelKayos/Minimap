<script setup lang="ts">
/**
 * Das Feature Backlog: Kopf mit Basisordner und Zählung, Aktionen und die
 * Liste der Features. Features, bei denen eine Session dich braucht, stehen
 * oben und sagen es („1 braucht dich“), danach die mit laufender Session.
 * Gibt es Epics (workflow-board/49), stehen ihre Karten in fester Reihenfolge
 * in einem Abschnitt „Epics“ über „Weitere Features“; ein Klick öffnet das Epic:
 * dieselbe Seite mit nur seinen Features. Mit Suchbegriff ist die Übersicht flach.
 */
import { computed, useTemplateRef } from 'vue'
import {
  epicCardOf,
  epicCards,
  epicLabel,
  looseFeatures,
  needsYouEntries,
  searchBacklog,
  searchEpic,
  type BacklogInput
} from '../../../../shared/workflow/backlog'
import type { Feature } from '../../../../shared/workflow/model'
import { useKeys } from '../../composables/use-keys'
import { useMessages } from '../../composables/use-i18n'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowSessionsStore } from '../../stores/workflow-sessions'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import LoadingNotice from '../ui/LoadingNotice.vue'
import EpicMemberList from './EpicMemberList.vue'
import EpicSearchResults from './EpicSearchResults.vue'
import EpicSections from './EpicSections.vue'
import FeatureBacklogHeader from './FeatureBacklogHeader.vue'
import FeatureEpicHeader from './FeatureEpicHeader.vue'
import {
  featureStats,
  openTotal as openTotalOf,
  rootNotices,
  shownFeatures,
  sunsetCount as sunsetCountOf,
  visibleFeatures
} from '../../workflow/feature-list'
import FeatureFilters from './FeatureFilters.vue'
import FeatureProblems from './FeatureProblems.vue'
import PlainFeatureList from './PlainFeatureList.vue'

/** `environmentPath`: Bezug für die gemerkten Abschnitte; ohne sie gilt der Zustand nur, solange die Ansicht offen ist. */
defineProps<{ environmentPath?: string | undefined }>()

const board = useWorkflowStateStore()
const boardSessions = useWorkflowSessionsStore()
const navigation = useWorkflowNavigationStore()
const t = useMessages()
const search = useTemplateRef('search')

/** Eingestellte nur mit „Eingestellte zeigen“. */
const visible = computed(() => visibleFeatures(board.features, navigation.showSunset))
const sunsetCount = computed(() => sunsetCountOf(board.features))
const query = computed(() => navigation.featureQuery.trim())
const searching = computed(() => query.value !== '')

/** Zähler je sichtbarem Feature, einmal gerechnet (`featureStats`). */
const stats = computed(() => featureStats(visible.value, board.ticketsOf, board.tickets))

/** Offene Tickets der sichtbaren Features, für die Kopfzeile. */
const openTotal = computed(() => openTotalOf(stats.value))

/**
 * Epics gibt es erst, wenn die Konfiguration gelesen ist: Davor stehen alle
 * Features flach da, statt kurz als Epics ohne Eintrag.
 */
const epics = computed(() => board.config?.epics ?? [])
const input = computed<BacklogInput>(() => ({
  features: board.features,
  epics: epics.value,
  showSunset: navigation.showSunset,
  figuresOf: (id) => stats.value.get(id),
  attentionOf: boardSessions.attentionOf
}))
const cards = computed(() => (board.config ? epicCards(input.value) : []))
const epicMode = computed(() => cards.value.length > 0)
/** Mit Epics und Suchbegriff: flach, Epic-Karten und Features. */
const searchingEpics = computed(() => epicMode.value && searching.value)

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

/** Ohne Epics wie heute: eine flache Liste, nach Dringlichkeit. */
const plain = computed(() => shownFeatures(visible.value, navigation.featureQuery, boardSessions.attentionOf))
const found = computed(() => searchBacklog(input.value, navigation.featureQuery))
const inEpic = computed(() => (openCard.value ? searchEpic(openCard.value, navigation.featureQuery) : []))
const loose = computed(() => looseFeatures(visible.value, boardSessions.attentionOf))
const epicFeatures = computed(() => visible.value.filter((feature) => feature.epic))
const needsYou = computed(() =>
  epicMode.value && !searching.value && !openCard.value
    ? needsYouEntries(visible.value, epics.value, boardSessions.attentionOf)
    : []
)
const epicTitleOf = (feature: Feature): string | undefined => epicLabel(feature, epics.value)

/** Enter in der Suche öffnet den ersten Treffer. */
function openFirst(): void {
  if (openCard.value) {
    const first = inEpic.value[0]
    if (first) navigation.showBoard(first.id)
  } else if (epicMode.value) {
    const [epic] = found.value.epics
    const [first] = found.value.features
    if (epic) navigation.showEpic(epic.id)
    else if (first) navigation.showBoard(first.id)
  } else {
    const first = plain.value[0]
    if (first) navigation.showBoard(first.id)
  }
}

/* Hinweise zum Basisordner: Fehler gerahmt in Rot; ein fehlender Ordner ruhig, ohne Features im leeren Zustand. */
const notices = computed(() => rootNotices(board.snapshot, board.features.length))
const missingInEmpty = computed(() => notices.value.missingInEmpty)

const configureTitle = computed(() => (board.config ? undefined : t.value.workflow.features.configureLoading))
/** Über der Liste: beim Suchen die Treffer, sonst (nur für Screenreader) die Zahl der Features. */
const listHeading = computed(() => {
  const words = t.value.workflow.features
  if (openCard.value)
    return searching.value ? words.epics.shownInEpic(inEpic.value.length) : words.count(openCard.value.members.length)
  if (!searching.value) return words.count(visible.value.length)
  return epicMode.value
    ? words.epics.hits(found.value.epics.length, found.value.features.length)
    : words.shown(plain.value.length, visible.value.length)
})
const searchLabel = computed(() => {
  const words = t.value.workflow.features.epics
  return openCard.value ? words.searchEpic : epicMode.value ? words.searchAll : undefined
})

/*
 * Strg/Cmd+F setzt den Fokus in die Suche, solange die Übersicht offen ist und kein Overlay darüber liegt.
 * Hat schon jemand die Taste genommen (die Session-Suche der Seitenleiste, sessions/42), bleibt sie dort.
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
  <section class="page features" :class="{ 'epic-page has-back': openCard }" aria-labelledby="features-title">
    <FeatureEpicHeader v-if="openCard" :card="openCard" :configure-title="configureTitle" />
    <FeatureBacklogHeader
      v-else
      :epic-mode="epicMode"
      :epic-count="cards.length"
      :visible-count="visible.length"
      :open-total="openTotal"
      :needs-you="needsYou"
      :configure-title="configureTitle"
    />
    <div class="body">
      <LoadingNotice v-if="!board.snapshot" :label="t.workflow.features.loading" />
      <template v-else>
        <FeatureProblems
          v-if="!openCard"
          :root="board.snapshot.root"
          :notices="notices"
          :unreadable-count="board.snapshot.unreadable.length"
        />
        <FeatureFilters
          v-if="filterable"
          ref="search"
          :sunset-count="shownSunsetCount"
          :placeholder="searchLabel"
          @submit="openFirst"
        />
        <!-- Die Zahl steht im Kopf; hier nur beim Suchen sichtbar, sonst nur für Screenreader. -->
        <p id="feature-list-heading" class="list-heading" :class="{ 'visually-hidden': !searching }" role="status">
          {{ listHeading }}
        </p>

        <!-- Die Seite eines Epics: seine Features nach Dringlichkeit. -->
        <EpicMemberList
          v-if="openCard"
          :card="openCard"
          :features="inEpic"
          :stats="stats"
          :query="query"
          :sunset-count="epicSunsetCount"
          :root="board.snapshot.root"
        />
        <EpicSearchResults
          v-else-if="searchingEpics"
          :found="found"
          :stats="stats"
          :epic-of="epicTitleOf"
          :query="query"
          :visible-count="visible.length"
          :sunset-count="sunsetCount"
          :missing-in-empty="missingInEmpty"
          :root="board.snapshot.root"
        />
        <EpicSections
          v-else-if="epicMode"
          :cards="cards"
          :epic-features="epicFeatures"
          :loose="loose"
          :input="input"
          :stats="stats"
          :environment-path="environmentPath"
        />

        <!-- Ohne Epics wie bisher. -->
        <PlainFeatureList
          v-else
          :features="plain"
          :stats="stats"
          :query="query"
          :visible-count="visible.length"
          :sunset-count="sunsetCount"
          :missing-in-empty="missingInEmpty"
          :root="board.snapshot.root"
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
