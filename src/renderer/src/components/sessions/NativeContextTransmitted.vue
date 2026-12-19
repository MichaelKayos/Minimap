<script setup lang="ts">
/**
 * Übermittelte Fassungen im Kontext-Popover (M15, Ticket 65; D07, D14, D40): Entwurf, Grundkontext und
 * nachgeladene Inhalte getrennt, je Stand mit Fassung und Stufe als Wort. Gesendetes nennt Übermittelt,
 * Belegt und Abgerechnet als drei getrennte Werte (S-48); der Entwurf nur seinen geschätzten Umfang.
 * Inhalte zeigt es nie.
 */
import { computed, toRef } from 'vue'
import { useContextTransmitted } from '../../composables/use-context-transmitted'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { amountLine, consumption, transmittedLine, type Transmitted } from '../../sessions/context-transmitted'
import { formatTime } from '../../util/format'

const props = defineProps<{ sessionId: string }>()
const messages = useMessages()
const words = computed(() => messages.value.contextTransmitted)
const view = useContextTransmitted(toRef(() => props.sessionId))
const format = (value: number) => new Intl.NumberFormat(currentLocale()).format(value)
const groups = computed(() =>
  (['draft', 'base', 'loaded'] as const satisfies readonly (keyof Transmitted)[])
    .map((group) => ({ group, items: view.value[group] }))
    .filter(({ items }) => items.length)
)
</script>

<template>
  <section v-if="groups.length" class="transmitted" :aria-label="words.title">
    <div v-for="{ group, items } in groups" :key="group" class="group" :data-group="group">
      <h3>{{ words.groups[group] }}</h3>
      <ul>
        <li v-for="item in items" :key="item.key">
          <b dir="auto">{{ item.title ?? words.untitled }}</b>
          <span class="line">{{ transmittedLine(item, words) }}</span>
          <small v-if="item.stage === 'draft'" class="amount">{{ amountLine(item.amount, words, format) }}</small>
          <template v-else>
            <dl class="consumption">
              <template v-for="value in consumption(item, words, format)" :key="value.key">
                <dt>{{ value.label }}</dt>
                <dd :data-value="value.key">{{ value.value }}</dd>
              </template>
            </dl>
            <small v-if="item.at !== undefined" class="amount"><time>{{ formatTime(item.at) }}</time></small>
          </template>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.transmitted {
  display: grid;
  gap: 8px;
  margin: 0 0 12px;
  border-bottom: 1px solid var(--composer-edge);
  padding-bottom: 12px;
}
h3 {
  margin: 0 0 2px;
  color: var(--composer-label);
  font-size: var(--text-s);
  font-weight: 400;
}
ul {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: grid;
  min-width: 0;
  font-size: var(--text-m);
}
b {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
.line {
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.consumption {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0 8px;
  margin: 2px 0 0;
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
.consumption dt {
  color: var(--composer-label);
}
.consumption dd {
  margin: 0;
}
.amount {
  color: var(--composer-label);
  font-size: var(--text-s);
  font-variant-numeric: tabular-nums;
}
</style>
