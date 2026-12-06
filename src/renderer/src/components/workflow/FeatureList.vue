<script setup lang="ts">
/** Die Feature-Übersicht: Aktionen und die Liste der Features mit ihren Zählern. */
import { computed } from 'vue'
import { countTickets, matchesFeature } from '../../../../shared/workflow/board'
import { useMessages } from '../../i18n'
import { useWorkflowStore } from '../../stores/workflow'
import AppIcon from '../AppIcon.vue'
import LoadingNotice from '../LoadingNotice.vue'

defineEmits<{ back: [] }>()

const workflow = useWorkflowStore()
const t = useMessages()

/** Eingestellte nur mit „Eingestellte zeigen“. */
const visible = computed(() => workflow.features.filter((feature) => workflow.showSunset || !feature.sunset))
const sunsetCount = computed(() => workflow.features.filter(({ sunset }) => sunset).length)
const shown = computed(() => visible.value.filter((feature) => matchesFeature(feature, workflow.featureQuery)))
const searching = computed(() => workflow.featureQuery.trim() !== '')

/** Enter in der Suche öffnet den ersten Treffer. */
function openFirst(): void {
  const first = shown.value[0]
  if (first) workflow.showBoard(first.id)
}

type Stats = ReturnType<typeof countTickets> & { total: number; done: number; stuck: number }

/**
 * Zähler je gezeigtem Feature, einmal gerechnet. `done` und `stuck` sind die Anteile
 * geschlossener und blockierter Tickets an den nicht archivierten, für den Fortschrittsbalken.
 */
const stats = computed(() => {
  const all = new Map<string, Stats>()
  for (const feature of shown.value) {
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

function statsOf(id: string): Stats {
  return stats.value.get(id) ?? { open: 0, blocked: 0, closed: 0, archived: 0, total: 0, done: 0, stuck: 0 }
}
</script>

<template>
  <section class="workflow-page features" aria-labelledby="features-title">
    <header>
      <button type="button" class="button quiet back" @click="$emit('back')">
        <AppIcon name="back" /> {{ t.workflow.features.back }}
      </button>
      <div class="title-row">
        <h1 id="features-title" tabindex="-1">{{ t.workflow.features.title }}</h1>
        <div class="actions">
          <button type="button" class="button" @click="workflow.newFeatureOpen = true">
            <AppIcon name="plus" /> {{ t.workflow.features.newFeature }}
          </button>
          <button type="button" class="button" :disabled="!workflow.config" @click="workflow.configOpen = true">
            <AppIcon name="settings" /> {{ t.workflow.features.configure }}
          </button>
        </div>
      </div>
    </header>
    <div class="body">
      <LoadingNotice v-if="!workflow.snapshot" :label="t.workflow.features.loading" />
      <template v-else>
        <p v-if="workflow.snapshot.problem" class="notice" role="status">
          {{ t.workflow.features.rootProblem(workflow.snapshot.root, workflow.snapshot.problem) }}
          <template v-if="workflow.snapshot.problem === 'missing'"> {{ t.workflow.features.missingRootHint }}</template>
        </p>
        <p v-if="workflow.snapshot.unreadable.length" class="notice" role="status">
          {{ t.workflow.features.unreadable(workflow.snapshot.unreadable) }}
        </p>
        <div v-if="workflow.features.length" class="filters">
          <input
            v-model="workflow.featureQuery"
            type="search"
            class="search"
            :placeholder="t.workflow.features.search"
            :aria-label="t.workflow.features.search"
            aria-controls="feature-list"
            @keydown.enter.prevent="openFirst"
          />
          <label v-if="sunsetCount" class="toggle"><input v-model="workflow.showSunset" type="checkbox" /> {{ t.workflow.features.showSunset(sunsetCount) }}</label>
        </div>
        <p id="feature-list-heading" class="list-heading" role="status">
          {{ searching ? t.workflow.features.shown(shown.length, visible.length) : t.workflow.features.count(visible.length) }}
        </p>
        <ul v-if="shown.length" id="feature-list" class="feature-list" aria-labelledby="feature-list-heading">
          <li v-for="feature in shown" :key="feature.id">
            <button
              type="button"
              class="feature-row"
              :class="{ sunset: feature.sunset }"
              :aria-label="t.workflow.features.openFeature(feature.title)"
              @click="workflow.showBoard(feature.id)"
            >
              <AppIcon name="folder" class="glyph" />
              <span class="label">
                <span class="name">
                  <strong>{{ feature.title }}</strong>
                  <span v-if="feature.sunset" class="badge">{{ t.workflow.features.sunsetBadge }}</span>
                </span>
                <span v-if="feature.description" class="description">{{ feature.description }}</span>
                <span class="path">{{ feature.path }}/</span>
              </span>
              <span class="progress">
                <template v-if="statsOf(feature.id).total">
                  <span class="bar" aria-hidden="true">
                    <span class="done" :style="{ width: `${statsOf(feature.id).done}%` }" />
                    <span class="stuck" :style="{ width: `${statsOf(feature.id).stuck}%` }" />
                  </span>
                  <span class="counts">
                    <span :class="{ zero: !statsOf(feature.id).open }"><strong>{{ statsOf(feature.id).open }}</strong> {{ t.workflow.counts.open }}</span>
                    <span :class="{ blocked: statsOf(feature.id).blocked, zero: !statsOf(feature.id).blocked }"><strong>{{ statsOf(feature.id).blocked }}</strong> {{ t.workflow.counts.blocked }}</span>
                    <span :class="{ zero: !statsOf(feature.id).closed }"><strong>{{ statsOf(feature.id).closed }}</strong> {{ t.workflow.counts.closed }}</span>
                  </span>
                </template>
                <span v-else class="none">{{ t.workflow.features.noTickets }}</span>
              </span>
              <AppIcon name="arrow" class="go" />
            </button>
          </li>
        </ul>
        <p v-else-if="visible.length" class="empty">{{ t.workflow.features.noMatch(workflow.featureQuery.trim()) }}</p>
        <p v-else-if="sunsetCount" class="empty">{{ t.workflow.features.allSunset }}</p>
        <div v-else class="empty">
          <AppIcon name="folder" class="empty-glyph" />
          <p>{{ t.workflow.features.empty }}</p>
          <p class="hint">{{ t.workflow.features.emptyHint(workflow.snapshot.root) }}</p>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
/* Suche und Filter: eine ruhige Zeile über der Liste. */
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 12px;
}

.search {
  flex: 0 1 360px;
  min-width: 0;
  width: 100%;
}

.search:hover:not(:focus) {
  border-color: var(--line-hover);
}

.search:focus-visible {
  border-color: var(--line-accent);
  outline-offset: 0;
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  margin-inline-start: -8px;
  padding: 0 8px;
  color: var(--muted);
  font-size: var(--text-m);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.toggle:hover {
  color: var(--text);
  background: var(--hover);
}

/* Die Liste: Zeilen als leise Karten, Abstand statt Trennlinien. */
.feature-list {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.feature-row {
  --meta: clamp(240px, 30%, 300px);
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) var(--meta) 16px;
  align-items: center;
  gap: 12px 16px;
  box-sizing: border-box;
  width: 100%;
  padding: 12px 16px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: transparent;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.feature-row:hover {
  background: var(--hover);
  border-color: var(--line-hover);
}

.feature-row:focus-visible {
  outline-offset: 2px;
}

.glyph {
  align-self: start;
  margin-top: 2px;
  color: var(--muted);
}

.label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
}

.name strong {
  font-size: var(--text-base);
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.badge {
  padding: 1px 8px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  white-space: nowrap;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
}

.description {
  display: -webkit-box;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.45;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.path {
  overflow: hidden;
  color: var(--hidden);
  font-family: var(--mono);
  font-size: var(--text-s);
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* Fortschritt: Balken (geschlossen grün, blockiert bernstein) über den Zählern. */
.progress {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  min-width: 0;
}

.bar {
  display: flex;
  height: 4px;
  overflow: hidden;
  background: var(--line);
  border-radius: var(--radius-round);
}

.bar > span {
  height: 100%;
}

.bar .done {
  background: var(--green);
}

.bar .stuck {
  background: var(--amber);
}

.counts {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px 12px;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.counts strong {
  color: var(--text);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.counts .zero,
.counts .zero strong {
  color: var(--hidden);
}

.counts .blocked,
.counts .blocked strong {
  color: var(--amber);
}

.none {
  color: var(--hidden);
  font-size: var(--text-s);
  text-align: end;
}

.go {
  color: var(--hidden);
  transition: color 120ms ease, transform 120ms ease;
}

.feature-row:hover .go,
.feature-row:focus-visible .go {
  color: var(--accent);
  transform: translateX(2px);
}

/* Eingestellt: zurückgenommen, aber lesbar. */
.feature-row.sunset .name strong {
  color: var(--muted);
}

.feature-row.sunset .glyph {
  color: var(--hidden);
}

.feature-row.sunset .bar .done,
.feature-row.sunset .bar .stuck {
  background: var(--hidden);
}

.feature-row.sunset .counts .blocked,
.feature-row.sunset .counts .blocked strong {
  color: var(--muted);
}

/* Leere Zustände: eine gestrichelte Fläche anstelle der Liste. */
.empty {
  margin: 0;
  padding: 24px 16px;
  color: var(--muted);
  text-align: center;
  overflow-wrap: anywhere;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-l);
}

div.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

div.empty p {
  margin: 0;
  color: var(--text);
}

div.empty .hint {
  max-width: 48ch;
  color: var(--muted);
  font-size: var(--text-m);
}

.empty-glyph {
  width: 24px;
  height: 24px;
  margin-bottom: 6px;
  color: var(--hidden);
}

/* Schmal bis mittel: Zähler und Balken wandern unter den Namen. */
@container workflow (max-width: 720px) {
  .feature-row {
    grid-template-columns: 16px minmax(0, 1fr) 16px;
    padding: 12px;
  }

  .go {
    grid-row: 1;
    grid-column: 3;
    align-self: start;
    margin-top: 2px;
  }

  .progress {
    grid-row: 2;
    grid-column: 2 / 4;
    flex-direction: row;
    align-items: center;
    gap: 12px;
  }

  .bar {
    flex: 0 1 120px;
    min-width: 48px;
  }

  .counts {
    justify-content: flex-start;
  }

  .none {
    text-align: start;
  }
}

@media (prefers-reduced-motion: reduce) {
  .feature-row,
  .go {
    transition: none;
  }

  .feature-row:hover .go,
  .feature-row:focus-visible .go {
    transform: none;
  }
}
</style>
