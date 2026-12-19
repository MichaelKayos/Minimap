<script setup lang="ts">
/**
 * Abschnitt „Deliverables“ der Studio-Seitenleiste (M23): zur Prüfung und in Arbeit zuerst, höchstens fünf,
 * dazu „Alle anzeigen (n)“; einklappbar wie D31. Der Zustand steht als Wort, die Session mit Statuspunkt.
 */
import { computed } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import { needsYou, stateOrder, useModel, type Deliverable } from './model'
import { t } from './texte'

const model = useModel()
const s = model.state

const open = computed(() => s.deliverables.filter((d) => d.state !== 'accepted' && d.state !== 'discarded'))
const shown = computed(() =>
  [...open.value]
    .sort((a, b) => Number(needsYou(b)) - Number(needsYou(a)) || stateOrder.indexOf(a.state) - stateOrder.indexOf(b.state))
    .slice(0, 5)
)

function line(d: Deliverable): string {
  const waiting = d.steps.find((x) => x.state === 'waiting')
  return waiting ? `${t.halt}: ${waiting.name}` : t.state[d.state]
}
</script>

<template>
  <section class="deliverable-section">
    <h3 class="side-section heading">
      <button type="button" class="toggle" :aria-expanded="s.sectionOpen" @click="s.sectionOpen = !s.sectionOpen">
        <AppIcon :name="s.sectionOpen ? 'down' : 'right'" />
        {{ t.deliverables }}
      </button>
      <button type="button" class="icon-button add" :aria-label="t.newDeliverable" :title="t.newDeliverable" @click="s.dialog = { kind: 'method' }">
        <AppIcon name="plus" />
      </button>
    </h3>
    <template v-if="s.sectionOpen">
      <ul class="side-items" :aria-label="t.deliverables">
        <li v-for="d in shown" :key="d.id">
          <button
            type="button"
            class="row"
            :class="{ current: s.active === `d:${d.id}` }"
            :aria-current="s.active === `d:${d.id}` ? 'page' : undefined"
            @click="model.open(`d:${d.id}`)"
          >
            <span class="name truncate">{{ d.title }}</span>
            <span class="meta">
              <span class="ref">{{ d.id }}</span>
              <span class="word" :class="{ attention: needsYou(d) }">{{ line(d) }}</span>
            </span>
            <span v-if="d.session" class="session truncate" :class="statusClass(d.session.status)">
              <span class="status-dot" aria-hidden="true"></span>{{ d.session.title }} · {{ sessionStatusWord(d.session.status) }}
            </span>
          </button>
        </li>
        <li v-if="s.deliverables.length === 0" class="none">{{ t.empty }}</li>
      </ul>
      <button type="button" class="button quiet all" @click="model.open('backlog')">{{ t.showAll(s.deliverables.length) }}</button>
    </template>
  </section>
</template>

<style scoped>
.heading {
  display: flex;
  align-items: center;
  padding-right: 12px;
}

.toggle {
  display: flex;
  flex: 1;
  gap: 4px;
  align-items: center;
  padding: 0;
  color: inherit;
  font: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}

.add {
  width: 24px;
  height: 24px;
  min-height: 0;
  padding: 0;
}

.row {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 6px 12px 6px 16px;
  color: var(--text);
  font: inherit;
  text-align: left;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.row:hover {
  background: var(--hover);
}

.row.current {
  background: var(--selected);
}

.meta,
.session {
  display: flex;
  gap: 6px;
  align-items: center;
  color: var(--muted);
  font-size: var(--text-s);
}

.ref {
  font-family: var(--mono);
}

.word.attention {
  color: var(--accent);
  font-weight: 600;
}

.none {
  padding: 6px 16px;
  color: var(--muted);
}

.all {
  margin: 2px 8px 8px;
}
</style>
