<script setup lang="ts">
// Details der Auswahl (projektkarte/03): Art, Name, Status als Wort, Anbieter; darunter Herkunft (links davon) und
// was daraus wurde (rechts davon), jede Zeile wählt ihren Knoten. „Öffnen“ führt in die gewohnte Ansicht
// (Session, Ticket, Board, Worktree); im Clickdummy tut es nichts, weil die Karte nur liest.
import { computed } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import type { MapNode, SessionStatus } from './daten'
import { lineage, statusTone, statusWord, type Index } from './karte'
import type { MapTexts } from './texte'

const props = defineProps<{ index: Index; texts: MapTexts; sessionWord: (status: SessionStatus) => string }>()
const selected = defineModel<string | undefined>('selected')
const node = computed(() => (selected.value ? props.index.byId.get(selected.value) : undefined))
const lines = computed(() => (selected.value ? lineage(props.index, selected.value) : { origin: [], result: [] }))
const word = (item: MapNode): string => statusWord(item, props.texts, props.sessionWord, props.index)
const tone = (item: MapNode): string | undefined => statusTone(item, props.index)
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
    <p class="facts">
      <span v-if="word(node)" class="status-label" :class="tone(node)">
        <span v-if="tone(node)" class="status-dot" />{{ word(node) }}
      </span>
      <span v-if="node.stage === 'session'">{{ texts.provider[node.provider] }}</span>
      <span v-if="node.stage === 'session' && node.agent">{{ node.agent }}</span>
      <span v-if="node.stage === 'pr'">#{{ node.number }} · {{ texts.asOf(node.asOf) }}</span>
    </p>
    <slot>
      <button type="button" class="button primary">{{ texts.details.open }}</button>
    </slot>
    <section v-for="part in (['origin', 'result'] as const)" v-show="lines[part].length" :key="part">
      <h3>{{ texts.details[part] }}</h3>
      <ul>
        <li v-for="item in lines[part]" :key="item.id">
          <button type="button" class="text-button" @click="selected = item.id">
            <span class="kind">{{ texts.stages[item.stage] }}</span>
            <span class="truncate">{{ item.title }}</span>
            <span v-if="word(item)" class="status-label" :class="tone(item)">
              <span v-if="tone(item)" class="status-dot" />{{ word(item) }}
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
