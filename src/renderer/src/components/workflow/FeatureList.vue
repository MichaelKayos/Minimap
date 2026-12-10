<script setup lang="ts">
/**
 * Das Feature Backlog: Kopf mit Basisordner und Zählung, Aktionen und die
 * Liste der Features. Features, bei denen eine Session dich braucht, stehen
 * oben und sagen es („1 braucht dich“), danach die mit laufender Session.
 * Gibt es Epics (workflow-board/49), stehen ihre Karten in fester Reihenfolge
 * in einem Abschnitt „Epics“ über „Weitere Features“; ein Klick öffnet das Epic:
 * dieselbe Seite mit nur seinen Features. Mit Suchbegriff ist die Übersicht flach.
 */
import { computed, onMounted, useTemplateRef } from 'vue'
import {
  epicCardOf,
  epicCards,
  epicLabel,
  looseFeatures,
  needsYouEntries,
  searchBacklog,
  searchEpic,
  sumsOf,
  type BacklogInput,
  type BacklogSection as SectionId
} from '../../../../shared/workflow/backlog'
import type { Feature } from '../../../../shared/workflow/model'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useWindowKey } from '../../composables/use-window-key'
import { useMessages } from '../../composables/use-i18n'
import { useBacklogSectionsStore } from '../../stores/backlog-sections'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorkflowSessionsStore } from '../../stores/workflow-sessions'
import { useWorkflowNavigationStore } from '../../stores/workflow-navigation'
import { useWorkflowDialogsStore } from '../../stores/workflow-dialogs'
import AppIcon from '../ui/AppIcon.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import BacklogSection from './BacklogSection.vue'
import EpicRow from './EpicRow.vue'
import EpicChips from './EpicChips.vue'
import EpicStand from './EpicStand.vue'
import {
  featureStats,
  isSearchKey,
  openTotal as openTotalOf,
  rootNotices,
  shownFeatures,
  sunsetCount as sunsetCountOf,
  visibleFeatures
} from '../../workflow/feature-list'
import FeatureFilters from './FeatureFilters.vue'
import FeatureListEmpty from './FeatureListEmpty.vue'
import FeatureProblems from './FeatureProblems.vue'
import FeatureRows from './FeatureRows.vue'

/** `environmentPath`: Bezug für die gemerkten Abschnitte; ohne sie gilt der Zustand nur, solange die Ansicht offen ist. */
const props = defineProps<{ environmentPath?: string | undefined }>()

const board = useWorkflowStateStore()
const boardSessions = useWorkflowSessionsStore()
const navigation = useWorkflowNavigationStore()
const workflowDialogs = useWorkflowDialogsStore()
const t = useMessages()
const search = useTemplateRef('search')

/** Eingestellte nur mit „Eingestellte zeigen“. */
const visible = computed(() => visibleFeatures(board.features, navigation.showSunset))
const sunsetCount = computed(() => sunsetCountOf(board.features))
const searching = computed(() => navigation.featureQuery.trim() !== '')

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

/** Das geöffnete Epic; `navigation.backEpic` gibt es erst mit Stand und Konfiguration, und nur solange das Epic besteht. */
const openCard = computed(() => {
  const id = navigation.backEpic?.id
  return id && board.view === 'features' ? epicCardOf(input.value, id) : undefined
})
const epicSunsetCount = computed(
  () => board.features.filter((one) => one.epic === openCard.value?.id && one.sunset).length
)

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

/* Die eingeklappten Abschnitte, je Umgebung gemerkt (Entscheidung 5, technik/144). */
const backlogSections = useBacklogSectionsStore()
onMounted(() => backlogSections.follow())
const collapsed = computed(() => backlogSections.collapsedOf(props.environmentPath))

function toggle(section: SectionId): void {
  backlogSections.toggle(props.environmentPath, section)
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

function configure(): void {
  if (board.config) workflowDialogs.configOpen = true
}

/* Epics anlegen, eintragen, bearbeiten und Features zuordnen (workflow-board/50): erst, wenn die Konfiguration gelesen ist. */
function newEpic(): void {
  if (board.config) workflowDialogs.epicDialog = { kind: 'new' }
}
function registerEpic(id: string): void {
  if (board.config) workflowDialogs.epicDialog = { kind: 'register', id }
}
function editEpic(id: string): void {
  if (board.config) workflowDialogs.epicDialog = { kind: 'edit', id }
}
function assignInto(id: string): void {
  if (board.config) workflowDialogs.epicDialog = { kind: 'assign', id }
}

/* Strg/Cmd+F setzt den Fokus in die Suche, solange die Übersicht offen ist und kein Overlay darüber liegt. */
function onKey(event: KeyboardEvent): void {
  if (!isSearchKey(event, event[shortcut.modifier]) || !search.value) return
  event.preventDefault()
  search.value.focus()
  search.value.select()
}

useWindowKey(onKey)
</script>

<template>
  <section class="page features" :class="{ 'epic-page': openCard }" aria-labelledby="features-title">
    <header v-if="openCard">
      <button
        type="button"
        class="button quiet back back-link"
        :title="t.workflow.board.backTitle"
        @click="navigation.showFeatures()"
      >
        <AppIcon name="back" /> {{ t.workflow.board.back }}
      </button>
      <div class="title-row">
        <div class="heading">
          <div class="name-line">
            <h1 id="features-title" tabindex="-1" class="page-title" :class="{ 'epic-id': !openCard.listed }">
              {{ openCard.title }}
            </h1>
            <button
              v-if="openCard.listed"
              type="button"
              class="icon-button square edit"
              :aria-label="t.workflow.features.epics.editLabel"
              :title="t.workflow.features.epics.editLabel"
              :aria-disabled="!board.config || undefined"
              @click="editEpic(openCard.id)"
            >
              <AppIcon name="rename" />
            </button>
          </div>
          <p class="meta">
            <span>{{ t.workflow.features.epics.noun }}</span>
            <span aria-hidden="true">·</span>
            <code>{{ openCard.id }}</code>
            <template v-if="openCard.members.length">
              <span aria-hidden="true">·</span>
              <span>{{ t.workflow.features.count(openCard.members.length) }}</span>
            </template>
          </p>
          <p v-if="openCard.listed && openCard.description" class="page-description">{{ openCard.description }}</p>
          <p v-else-if="!openCard.listed" class="page-description">
            {{ t.workflow.features.epics.unlistedPage(openCard.featureCount) }}
          </p>
          <div v-if="openCard.members.length" class="epic-summary">
            <EpicChips :attention="openCard.sums" class="summary-chips" />
            <EpicStand :sums="openCard.sums" />
          </div>
        </div>
        <!-- Neben „Neues Feature“ immer „Features zuordnen …“; ein nicht eingetragenes Epic lässt sich hier eintragen (Entscheidung 18). -->
        <div class="actions">
          <button
            v-if="!openCard.listed"
            type="button"
            class="button"
            :aria-disabled="!board.config"
            :title="configureTitle"
            @click="registerEpic(openCard.id)"
          >
            {{ t.workflow.features.epics.register }}
          </button>
          <button
            type="button"
            class="button quiet"
            :aria-disabled="!board.config"
            :title="configureTitle"
            @click="assignInto(openCard.id)"
          >
            {{ t.workflow.features.epics.assign }}
          </button>
          <button type="button" class="button" @click="workflowDialogs.openNewFeature(openCard.id)">
            <AppIcon name="plus" /> {{ t.workflow.features.newFeature }}
          </button>
        </div>
      </div>
    </header>
    <header v-else>
      <div class="title-row">
        <div class="heading">
          <h1 id="features-title" tabindex="-1" class="page-title">{{ t.workflow.features.title }}</h1>
          <p v-if="board.snapshot" class="meta">
            <span class="visually-hidden">{{ t.workflow.features.rootLabel }}</span>
            <code class="root" :title="t.workflow.features.rootLabel">{{ board.snapshot.root }}/</code>
            <span aria-hidden="true">·</span>
            <template v-if="epicMode">
              <span>{{ t.workflow.features.epics.count(cards.length) }}</span>
              <span aria-hidden="true">·</span>
            </template>
            <span>{{ t.workflow.features.count(visible.length) }}</span>
            <template v-if="visible.length">
              <span aria-hidden="true">·</span>
              <span>{{ t.workflow.features.openTickets(openTotal) }}</span>
            </template>
          </p>
          <!-- Entscheidung 20: Was dich braucht, ist immer auf dem ersten Bildschirm genannt. -->
          <p v-if="needsYou.length" class="needs-line">
            <span class="chip status-needs-you">
              <span class="dot" aria-hidden="true"></span>
              <span class="status-word">{{ t.workflow.features.epics.needsLine(needsYou.length) }}</span>
            </span>
            <span class="names">
              <template v-for="(entry, index) in needsYou" :key="entry.feature.id"
                >{{ index ? ', ' : '' }}{{ entry.feature.title
                }}<template v-if="entry.epic">{{ ' ' }}<span class="in">({{ entry.epic }})</span></template></template
              >
            </span>
          </p>
        </div>
        <div class="actions">
          <button
            type="button"
            class="button quiet"
            :aria-disabled="!board.config"
            :title="configureTitle"
            @click="configure"
          >
            <AppIcon name="settings" /> {{ t.workflow.features.configure }}
          </button>
          <button
            v-if="board.features.length || epicMode"
            type="button"
            class="button quiet"
            :aria-disabled="!board.config"
            :title="configureTitle"
            @click="newEpic"
          >
            <AppIcon name="layers" /> {{ t.workflow.features.epics.newEpic }}
          </button>
          <button
            v-if="board.features.length || epicMode"
            type="button"
            class="button"
            @click="workflowDialogs.openNewFeature()"
          >
            <AppIcon name="plus" /> {{ t.workflow.features.newFeature }}
          </button>
        </div>
      </div>
    </header>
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
          v-if="openCard ? openCard.featureCount : board.features.length"
          ref="search"
          :sunset-count="openCard ? epicSunsetCount : sunsetCount"
          :placeholder="searchLabel"
          @submit="openFirst"
        />
        <!-- Die Zahl steht im Kopf; hier nur beim Suchen sichtbar, sonst nur für Screenreader. -->
        <p id="feature-list-heading" class="list-heading" :class="{ 'visually-hidden': !searching }" role="status">
          {{ listHeading }}
        </p>

        <!-- Die Seite eines Epics: seine Features nach Dringlichkeit. -->
        <template v-if="openCard">
          <FeatureRows
            v-if="inEpic.length"
            list-id="feature-list"
            labelledby="feature-list-heading"
            :features="inEpic"
            :stats="stats"
          />
          <FeatureListEmpty
            v-else
            kind="epic"
            :epic-id="openCard.id"
            :query="navigation.featureQuery.trim()"
            :visible-count="openCard.members.length"
            :sunset-count="epicSunsetCount"
            :missing-in-empty="false"
            :root="board.snapshot.root"
          />
        </template>

        <!-- Mit Epics und Suchbegriff: flach, Epic-Karten und Features, in Epics mit „in <Epic>“. -->
        <template v-else-if="epicMode && searching">
          <div
            v-if="found.epics.length || found.features.length"
            id="feature-list"
            class="flat"
            aria-labelledby="feature-list-heading"
            role="group"
          >
            <ul v-if="found.epics.length" class="card-list">
              <li v-for="card in found.epics" :key="card.id">
                <EpicRow :card="card" compact />
              </li>
            </ul>
            <FeatureRows
              v-if="found.features.length"
              :features="found.features"
              :stats="stats"
              :epic-of="epicTitleOf"
            />
          </div>
          <FeatureListEmpty
            v-else
            kind="epics"
            :query="navigation.featureQuery.trim()"
            :visible-count="visible.length"
            :sunset-count="sunsetCount"
            :missing-in-empty="missingInEmpty"
            :root="board.snapshot.root"
          />
        </template>

        <!-- Mit Epics: zwei Abschnitte, die Epic-Karten fest in ihrer Reihenfolge. -->
        <div v-else-if="epicMode" id="feature-list" class="sections">
          <BacklogSection
            id="epics"
            :title="t.workflow.features.epics.sectionTitle"
            :count="cards.length"
            :open="!collapsed.includes('epics')"
            :attention="sumsOf(epicFeatures, input)"
            @toggle="toggle('epics')"
          >
            <p class="section-note">{{ t.workflow.features.epics.sectionNote }}</p>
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

        <!-- Ohne Epics wie bisher. -->
        <FeatureRows
          v-else-if="plain.length"
          list-id="feature-list"
          labelledby="feature-list-heading"
          :features="plain"
          :stats="stats"
        />
        <FeatureListEmpty
          v-else
          :query="navigation.featureQuery.trim()"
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
/* Kopf: Überschrift mit Basisordner und Zählung darunter. */
.heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.meta .root {
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

.list-heading {
  color: var(--muted);
  font-size: var(--text-s);
}

.list-heading:not(.visually-hidden) {
  margin: 0 0 8px;
}

/* „5 Features brauchen dich: …“: eine ruhige Zeile, keine Sprungziele (Entscheidung 20). */
.needs-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  margin: 6px 0 0;
  font-size: var(--text-s);
}

.needs-line .chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.needs-line .dot {
  width: 7px;
  height: 7px;
  background: var(--status-color);
  border-radius: var(--radius-round);
}

.needs-line .names {
  color: var(--text);
  overflow-wrap: anywhere;
}

.needs-line .in {
  color: var(--muted);
}

/* Die Seite eines Epics: derselbe Kopf wie im Board eines Features, mit dem Weg zurück darüber. */
.epic-page > header {
  gap: 4px;
  padding-top: var(--page-top-back);
  padding-bottom: 10px;
}

.epic-id {
  font-family: var(--mono);
  font-weight: 400;
}

.name-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.name-line .edit .ui-icon {
  width: 16px;
  height: 16px;
}

.page-description {
  max-width: 70ch;
  margin: 2px 0 0;
  color: var(--muted);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

.epic-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  width: min(100%, 640px);
  margin-top: 6px;
}

.epic-summary :deep(.bar) {
  flex: 1 1 200px;
  min-width: 120px;
}

.epic-summary :deep(.counts),
.epic-summary .summary-chips {
  justify-content: flex-start;
}

/* Karten der Epics: Abstand statt Trennlinien, wie die Liste der Features. */
.card-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.flat {
  display: grid;
  gap: 8px;
}

.section-note {
  margin: 0 0 12px;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-m);
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
