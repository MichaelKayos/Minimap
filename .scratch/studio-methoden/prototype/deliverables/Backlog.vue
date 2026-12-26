<script setup lang="ts">
/**
 * Studio-Backlog (M23, M10): Liste nach Zustand oder Board mit denselben Spalten; zuschaltbar nach Phase
 * gruppiert; Filter Bereich, Art und Disziplin. Eine Ansicht auf die Tickets der Art `deliverable` (M18).
 */
import { computed } from 'vue'
import StudioSegmentTabs from '@src/renderer/src/components/studio/StudioSegmentTabs.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import { disciplines, method, needsYou, phases, stateOrder, useModel, type ArtifactKind, type Deliverable } from './model'
import { t } from './texte'

const model = useModel()
const s = model.state

const areas = computed(() => [...new Set(s.deliverables.map((d) => d.area))].sort())
const kinds = computed(() => [...new Set(s.deliverables.map((d) => method(d.method).kind))] as ArtifactKind[])
const filtered = computed(() =>
  s.deliverables.filter(
    (d) =>
      (!s.area || d.area === s.area) &&
      (!s.kind || method(d.method).kind === s.kind) &&
      (!s.discipline || method(d.method).discipline === s.discipline)
  )
)
const groups = computed(() =>
  s.byPhase
    ? phases.map((p) => ({ key: p, label: t.phase[p], items: filtered.value.filter((d) => method(d.method).phase === p) }))
    : stateOrder.map((x) => ({ key: x, label: t.state[x], items: filtered.value.filter((d) => d.state === x) }))
)
const columns = computed(() => stateOrder.map((x) => ({ key: x, label: t.state[x], items: filtered.value.filter((d) => d.state === x) })))
const views = [
  { key: 'list' as const, label: t.views.list },
  { key: 'board' as const, label: t.views.board }
]

function waiting(d: Deliverable): string | undefined {
  return d.steps.find((x) => x.state === 'waiting')?.name
}
</script>

<template>
  <div class="backlog">
    <header class="toolbar">
      <h1>{{ t.backlog }}</h1>
      <StudioSegmentTabs v-model="s.view" :tabs="views" :label="t.backlog" />
      <select v-model="s.area" :aria-label="t.picker.area">
        <option value="">{{ t.allAreas }}</option>
        <option v-for="a in areas" :key="a" :value="a">{{ a }}</option>
      </select>
      <select v-model="s.kind" :aria-label="t.picker.artifact">
        <option value="">{{ t.allKinds }}</option>
        <option v-for="k in kinds" :key="k" :value="k">{{ t.kind[k] }}</option>
      </select>
      <select v-model="s.discipline" :aria-label="t.allDisciplines">
        <option value="">{{ t.allDisciplines }}</option>
        <option v-for="x in disciplines" :key="x" :value="x">{{ t.discipline[x] }}</option>
      </select>
      <label v-if="s.view === 'list'" class="check"><input v-model="s.byPhase" type="checkbox" />{{ t.byPhase }}</label>
      <button type="button" class="button primary new" @click="s.dialog = { kind: 'method', area: s.area || undefined }">
        <AppIcon name="plus" />{{ t.newDeliverable }}
      </button>
    </header>

    <p v-if="filtered.length === 0" class="empty">{{ t.empty }}</p>

    <div v-else-if="s.view === 'list'" class="list">
      <section v-for="g in groups" v-show="g.items.length" :key="g.key" class="group">
        <h2>{{ g.label }} <span class="count">{{ g.items.length }}</span></h2>
        <ul>
          <li v-for="d in g.items" :key="d.id">
            <button type="button" class="item" @click="model.open(`d:${d.id}`)">
              <span class="ref">{{ d.id }}</span>
              <span class="title truncate">{{ d.title }}</span>
              <span class="kind">{{ method(d.method).name }} · {{ t.kind[method(d.method).kind] }}</span>
              <span class="word" :class="{ attention: needsYou(d) }">{{ waiting(d) ? `${t.halt}: ${waiting(d)}` : t.state[d.state] }}</span>
              <span class="session truncate" :class="statusClass(d.session?.status)">
                <template v-if="d.session"><span class="status-dot" aria-hidden="true"></span>{{ sessionStatusWord(d.session.status) }}</template>
                <template v-if="d.agent"> · {{ d.agent }}</template>
              </span>
            </button>
          </li>
        </ul>
      </section>
    </div>

    <div v-else class="board">
      <section v-for="c in columns" :key="c.key" class="column">
        <h2>{{ c.label }} <span class="count">{{ c.items.length }}</span></h2>
        <button v-for="d in c.items" :key="d.id" type="button" class="card" @click="model.open(`d:${d.id}`)">
          <span class="title">{{ d.title }}</span>
          <span class="kind">{{ t.kind[method(d.method).kind] }} · {{ t.phase[method(d.method).phase] }}</span>
          <span class="foot">
            <span class="ref">{{ d.id }}</span>
            <span v-if="waiting(d)" class="word attention">{{ t.halt }}</span>
            <span v-if="d.session" :class="statusClass(d.session.status)" class="session">
              <span class="status-dot" aria-hidden="true"></span>{{ sessionStatusWord(d.session.status) }}
            </span>
          </span>
        </button>
      </section>
    </div>
  </div>
</template>

<style scoped>
.backlog {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line);
}

.toolbar h1 {
  margin: 0 8px 0 0;
  font-size: var(--text-l);
}

.toolbar :deep(.segment-tabs-row) {
  padding: 0;
}

.check {
  display: flex;
  gap: 6px;
  align-items: center;
}

.new {
  margin-left: auto;
}

.empty {
  padding: 24px 16px;
  color: var(--muted);
}

.group h2,
.column h2 {
  margin: 0;
  padding: 12px 16px 4px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
}

.count {
  font-weight: 400;
}

.group ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.item {
  display: grid;
  grid-template-columns: 9.5em minmax(0, 1fr) 15em 9em 9em;
  gap: 12px;
  align-items: center;
  width: 100%;
  padding: 6px 16px;
  color: var(--text);
  font: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}

.item:hover {
  background: var(--hover);
}

.ref {
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.kind,
.session {
  color: var(--muted);
  font-size: var(--text-s);
}

.word {
  color: var(--muted);
  font-size: var(--text-s);
}

.word.attention {
  color: var(--accent);
  font-weight: 600;
}

.board {
  display: grid;
  grid-template-columns: repeat(5, minmax(180px, 1fr));
  gap: 8px;
  padding: 8px;
  overflow-x: auto;
}

.column {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.column h2 {
  padding: 4px 4px 2px;
}

.card {
  display: grid;
  gap: 4px;
  padding: 8px 10px;
  color: var(--text);
  font: inherit;
  text-align: left;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.card:hover {
  border-color: var(--line-hover);
}

.foot {
  display: flex;
  gap: 8px;
  align-items: center;
}

@media (width < 1240px) {
  .item {
    grid-template-columns: 8em minmax(0, 1fr) 9em;
  }

  .item .kind,
  .item .session {
    display: none;
  }
}
</style>
