<script setup lang="ts">
/**
 * Die Feature-Übersicht: Kopf mit Basisordner und Zählung, Aktionen und die
 * Liste der Features. Features, bei denen eine Session dich braucht, stehen
 * oben und sagen es („1 braucht dich“), danach die mit laufender Session.
 */
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { countTickets, matchesFeature } from '../../../../shared/workflow/board'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import LoadingNotice from '../LoadingNotice.vue'
import { byAttention } from './config-form'
import FeatureFilters from './FeatureFilters.vue'
import FeatureListEmpty from './FeatureListEmpty.vue'
import FeatureProblems from './FeatureProblems.vue'
import FeatureRow, { type FeatureStats } from './FeatureRow.vue'

defineEmits<{ back: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()
const search = useTemplateRef('search')

/** Eingestellte nur mit „Eingestellte zeigen“. */
const visible = computed(() => workflow.features.filter((feature) => workflow.showSunset || !feature.sunset))
const sunsetCount = computed(() => workflow.features.filter(({ sunset }) => sunset).length)
const shown = computed(() => byAttention(
  visible.value.filter((feature) => matchesFeature(feature, workflow.featureQuery)),
  workflow.attentionOf
))
const searching = computed(() => workflow.featureQuery.trim() !== '')

/** Enter in der Suche öffnet den ersten Treffer. */
function openFirst(): void {
  const first = shown.value[0]
  if (first) workflow.showBoard(first.id)
}

/**
 * Zähler je sichtbarem Feature, einmal gerechnet. `done` und `stuck` sind die Anteile
 * geschlossener und blockierter Tickets an den nicht archivierten, für den Fortschrittsbalken.
 */
const stats = computed(() => {
  const all = new Map<string, FeatureStats>()
  for (const feature of visible.value) {
    const own = workflow.ticketsOf(feature.id)
    const counts = countTickets(own, workflow.tickets)
    const active = counts.open + counts.closed
    all.set(feature.id, {
      ...counts,
      total: own.length,
      done: active ? (counts.closed / active) * 100 : 0,
      stuck: active ? (counts.blocked / active) * 100 : 0
    })
  }
  return all
})

function statsOf(id: string): FeatureStats {
  return stats.value.get(id) ?? { open: 0, blocked: 0, closed: 0, archived: 0, total: 0, done: 0, stuck: 0 }
}

/** Offene Tickets der sichtbaren Features, für die Kopfzeile. */
const openTotal = computed(() => [...stats.value.values()].reduce((sum, one) => sum + one.open, 0))

/* Hinweise zum Basisordner: Fehler gerahmt in Rot; ein fehlender Ordner ruhig, ohne Features im leeren Zustand. */
const problem = computed(() => workflow.snapshot?.problem)
const missingInEmpty = computed(() => problem.value === 'missing' && !workflow.features.length)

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
  if (!event[shortcut.modifier] || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'f') return
  // Mit dem Fokus in der Seitenleiste gehört Strg+F der Session-Suche dort (sessions/42).
  if (event.defaultPrevented) return
  if (document.querySelector('dialog[open]') || !search.value) return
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
        <FeatureProblems :snapshot="workflow.snapshot" :missing-in-empty="missingInEmpty" />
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
