<script setup lang="ts">
/**
 * Die Feature-Übersicht: Kopf mit Basisordner und Zählung, Aktionen und die
 * Liste der Features. Features, bei denen eine Session dich braucht, stehen
 * oben und sagen es („1 braucht dich“), danach die mit laufender Session.
 */
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import LoadingNotice from '../LoadingNotice.vue'
import {
  featureStats,
  isSearchKey,
  NO_STATS,
  openTotal as openTotalOf,
  rootNotices,
  shownFeatures,
  sunsetCount as sunsetCountOf,
  visibleFeatures,
  type FeatureStats
} from './feature-list'
import FeatureFilters from './FeatureFilters.vue'
import FeatureListEmpty from './FeatureListEmpty.vue'
import FeatureProblems from './FeatureProblems.vue'
import FeatureRow from './FeatureRow.vue'

defineEmits<{ back: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()
const search = useTemplateRef('search')

/** Eingestellte nur mit „Eingestellte zeigen“. */
const visible = computed(() => visibleFeatures(workflow.features, workflow.showSunset))
const sunsetCount = computed(() => sunsetCountOf(workflow.features))
const shown = computed(() => shownFeatures(visible.value, workflow.featureQuery, workflow.attentionOf))
const searching = computed(() => workflow.featureQuery.trim() !== '')

/** Enter in der Suche öffnet den ersten Treffer. */
function openFirst(): void {
  const first = shown.value[0]
  if (first) workflow.showBoard(first.id)
}

/** Zähler je sichtbarem Feature, einmal gerechnet (`featureStats`). */
const stats = computed(() => featureStats(visible.value, workflow.ticketsOf, workflow.tickets))

function statsOf(id: string): FeatureStats {
  return stats.value.get(id) ?? NO_STATS
}

/** Offene Tickets der sichtbaren Features, für die Kopfzeile. */
const openTotal = computed(() => openTotalOf(stats.value))

/* Hinweise zum Basisordner: Fehler gerahmt in Rot; ein fehlender Ordner ruhig, ohne Features im leeren Zustand. */
const notices = computed(() => rootNotices(workflow.snapshot, workflow.features.length))
const missingInEmpty = computed(() => notices.value.missingInEmpty)

const configureTitle = computed(() => (workflow.config ? undefined : t.value.workflow.features.configureLoading))
/** Über der Liste: beim Suchen die Treffer, sonst (nur für Screenreader) die Zahl der Features. */
const listHeading = computed(() => (searching.value
  ? t.value.workflow.features.shown(shown.value.length, visible.value.length)
  : t.value.workflow.features.count(visible.value.length)))

function configure(): void {
  if (workflow.config) workflow.configOpen = true
}

/* Strg/Cmd+F setzt den Fokus in die Suche, solange die Übersicht offen ist und kein Dialog. */
function onKey(event: KeyboardEvent): void {
  if (!isSearchKey(event, event[shortcut.modifier], !!document.querySelector('dialog[open]')) || !search.value) return
  event.preventDefault()
  search.value.focus()
  search.value.select()
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <section class="workflow-page features" aria-labelledby="features-title">
    <header>
      <button type="button" class="button quiet back" @click="$emit('back')">
        <AppIcon name="back" /> {{ t.workflow.features.back }}
      </button>
      <div class="title-row">
        <div class="heading">
          <h1 id="features-title" tabindex="-1">{{ t.workflow.features.title }}</h1>
          <p v-if="workflow.snapshot" class="meta">
            <span class="visually-hidden">{{ t.workflow.features.rootLabel }}</span>
            <code class="root" :title="t.workflow.features.rootLabel">{{ workflow.snapshot.root }}/</code>
            <span aria-hidden="true">·</span>
            <span>{{ t.workflow.features.count(visible.length) }}</span>
            <template v-if="visible.length">
              <span aria-hidden="true">·</span>
              <span>{{ t.workflow.features.openTickets(openTotal) }}</span>
            </template>
          </p>
        </div>
        <div class="actions">
          <button
            type="button"
            class="button quiet"
            :aria-disabled="!workflow.config"
            :title="configureTitle"
            @click="configure"
          >
            <AppIcon name="settings" /> {{ t.workflow.features.configure }}
          </button>
          <button v-if="workflow.features.length" type="button" class="button" @click="workflow.newFeatureOpen = true">
            <AppIcon name="plus" /> {{ t.workflow.features.newFeature }}
          </button>
        </div>
      </div>
    </header>
    <div class="body">
      <LoadingNotice v-if="!workflow.snapshot" :label="t.workflow.features.loading" />
      <template v-else>
        <FeatureProblems :root="workflow.snapshot.root" :notices="notices" :unreadable-count="workflow.snapshot.unreadable.length" />
        <FeatureFilters v-if="workflow.features.length" ref="search" :sunset-count="sunsetCount" @submit="openFirst" />
        <!-- Die Zahl steht im Kopf; hier nur beim Suchen sichtbar, sonst nur für Screenreader. -->
        <p id="feature-list-heading" class="list-heading" :class="{ 'visually-hidden': !searching }" role="status">
          {{ listHeading }}
        </p>
        <ul v-if="shown.length" id="feature-list" class="feature-list" aria-labelledby="feature-list-heading">
          <li v-for="feature in shown" :key="feature.id">
            <FeatureRow :feature="feature" :stats="statsOf(feature.id)" @click="workflow.showBoard(feature.id)" />
          </li>
        </ul>
        <FeatureListEmpty
          v-else
          :query="workflow.featureQuery.trim()"
          :visible-count="visible.length"
          :sunset-count="sunsetCount"
          :missing-in-empty="missingInEmpty"
          :root="workflow.snapshot.root"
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

.actions .button[aria-disabled='true'] {
  opacity: 0.48;
  cursor: default;
}

.actions .button.quiet[aria-disabled='true']:hover {
  color: var(--muted);
  background: transparent;
}

.list-heading:not(.visually-hidden) {
  margin: 0 0 8px;
}

/* Die Liste: Zeilen als leise Karten, Abstand statt Trennlinien. */
.feature-list {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
