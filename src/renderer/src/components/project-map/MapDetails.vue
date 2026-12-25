<script setup lang="ts">
// Details der Auswahl (projektkarte/04): Art, Name, Status als Wort, Anbieter; darunter Herkunft (links davon) und
// was daraus wurde (rechts davon), jede Zeile wählt ihren Knoten. „Öffnen“ führt in die gewohnte Ansicht
// (Session, Ticket, Board, Worktree).
import { prLabel, providerName } from '../../project-map/labels'
import { computed } from 'vue'
import AppIcon from '../ui/AppIcon.vue'
import MapPlans from './MapPlans.vue'
import type { MapNode, MapSessionStatus } from '../../../../shared/project-map'
import { lineage, statusTone, statusWord, type Index } from '../../project-map/layout'
import type { MapTexts } from '../../../../shared/i18n/de/project-map'

const props = defineProps<{ index: Index; texts: MapTexts; sessionWord: (status: MapSessionStatus) => string }>()
const selected = defineModel<string | undefined>('selected')
const node = computed(() => (selected.value ? props.index.byId.get(selected.value) : undefined))
const lines = computed(() => (selected.value ? lineage(props.index, selected.value) : { origin: [], result: [] }))
const word = (item: MapNode): string => statusWord(item, props.texts, props.sessionWord, props.index)
const sections = computed(() =>
  (['origin', 'result'] as const).map((part) => ({
    part,
    items: lines.value[part].map((item) => ({ item, word: word(item), tone: statusTone(item, props.index) }))
  }))
)
const tone = (item: MapNode): string | undefined => statusTone(item, props.index)
const facts = computed(() => {
  const current = node.value
  if (!current) return ''
  if (current.stage === 'feature')
    return current.ideas
      .filter((id) => !props.index.byId.has(id))
      .map((id) => props.texts.missingIdea + ' · ' + id)
      .join(', ')
  if (current.stage === 'session')
    return [providerName(props.texts, current.provider), current.agent].filter(Boolean).join(' · ')
  if (current.stage === 'pr') return prLabel(current, props.texts)
  return ''
})
const groups = computed(() => sections.value.filter((section) => section.items.length))
</script>

<template>
  <aside v-if="node" class="map-details" :aria-label="node.title">
    <div class="head">
      <span class="kind">{{ texts.stages[node.stage] }}</span>
      <button type="button" class="icon-button" :aria-label="texts.details.close" @click="selected = undefined">
        <AppIcon name="close" class="small" />
      </button>
    </div>
    <h2>{{ node.title }}</h2>
    <p class="facts"><span class="status-label" :class="tone(node)">{{ word(node) }}</span><span>{{ facts }}</span></p>
    <slot />
    <MapPlans v-if="node.stage === 'feature' && node.path" :key="node.path" :feature="node.path" :texts="texts" />
    <section v-for="{ part, items } in groups" :key="part">
      <h3>{{ texts.details[part] }}</h3>
      <ul>
        <li v-for="{ item, word: status, tone: color } in items" :key="item.id">
          <button type="button" class="text-button" @click="selected = item.id">
            <span class="kind">{{ texts.stages[item.stage] }}</span>
            <span class="truncate">{{ item.title }}</span>
            <span class="status-label" :class="color">
              {{ status }}
            </span>
          </button>
        </li>
      </ul>
    </section>
  </aside>
</template>

<style scoped>
.map-details {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 10px;
  width: 300px;
  padding: 4px 18px 18px;
  overflow: auto;
  border-inline-start: 1px solid var(--line);
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.kind {
  flex: none;
  color: var(--muted);
  font-size: var(--text-m);
}

h2 {
  margin: 0;
  font-size: var(--text-l);
  overflow-wrap: anywhere;
}

h3 {
  margin: 8px 0 4px;
  color: var(--muted);
  font-size: var(--text-m);
  font-weight: 500;
}

.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin: 0;
  color: var(--muted);
}

.button.primary {
  align-self: flex-start;
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

li .text-button {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 4px 0;
  text-align: start;
}

li .status-label {
  flex: none;
  margin-inline-start: auto;
  color: var(--muted);
  font-size: var(--text-m);
}

/* Schmal: die Details unten über die ganze Breite, damit der gewählte Knoten darüber sichtbar bleibt. */
@container (max-width: 760px) {
  .map-details {
    position: static;
    inset-inline: 0;
    inset-block-end: 0;
    z-index: 6;
    width: auto;
    max-height: 42%;
    background: var(--sidebar);
    border-inline-start: 0;
    border-top: 1px solid var(--line-strong);
  }
}
</style>
