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

function countsOf(id: string): ReturnType<typeof countTickets> & { total: number } {
  const own = workflow.ticketsOf(id)
  return { ...countTickets(own, workflow.tickets), total: own.length }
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
            <button type="button" class="feature-row" :aria-label="t.workflow.features.openFeature(feature.title)" @click="workflow.showBoard(feature.id)">
              <span class="identity">
                <AppIcon name="folder" />
                <span class="label">
                  <strong>{{ feature.title }}<span v-if="feature.sunset" class="badge">{{ t.workflow.features.sunsetBadge }}</span></strong>
                  <span class="path">{{ feature.path }}/</span>
                  <span v-if="feature.description" class="description">{{ feature.description }}</span>
                </span>
              </span>
              <span class="counts">
                <template v-if="countsOf(feature.id).total">
                  <span><strong>{{ countsOf(feature.id).open }}</strong> {{ t.workflow.counts.open }}</span>
                  <span :class="{ blocked: countsOf(feature.id).blocked }"><strong>{{ countsOf(feature.id).blocked }}</strong> {{ t.workflow.counts.blocked }}</span>
                  <span><strong>{{ countsOf(feature.id).closed }}</strong> {{ t.workflow.counts.closed }}</span>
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
          <p>{{ t.workflow.features.empty }}</p>
          <p class="hint">{{ t.workflow.features.emptyHint(workflow.snapshot.root) }}</p>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 10px;
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);
}

.badge {
  margin-inline-start: 8px;
  padding: 1px 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: normal;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

.search {
  width: min(320px, 100%);
}

.feature-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--line);
}

.feature-list li {
  border-bottom: 1px solid var(--line);
}

.feature-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 20px;
  align-items: center;
  gap: 18px;
  width: 100%;
  padding: 12px 8px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.feature-row:hover {
  background: var(--hover);
}

.feature-row:hover strong {
  color: var(--accent);
}

.identity {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}

.identity > .ui-icon {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--muted);
}

.label {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.path {
  font-family: var(--mono);
  font-size: var(--text-s);
  color: var(--muted);
}

.description {
  color: var(--muted);
  font-size: var(--text-s);
}

.counts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.counts strong {
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.counts .blocked,
.counts .blocked strong {
  color: var(--amber);
}

.go {
  color: var(--muted);
}

.empty .hint {
  color: var(--muted);
}

/* Schmale Ansicht: Die Zähler wandern unter den Namen. */
@container workflow (max-width: 620px) {
  .feature-row {
    grid-template-columns: minmax(0, 1fr) 20px;
  }

  .counts {
    grid-column: 1;
    padding-left: 30px;
  }

  .go {
    grid-row: 1;
    grid-column: 2;
  }
}
</style>
