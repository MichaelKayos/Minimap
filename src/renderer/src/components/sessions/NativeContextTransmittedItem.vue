<script setup lang="ts">
/**
 * Ein übermittelter Stand im Kontext-Popover (M15, Ticket 65): Titel, Fassung und Stufe als Wort; der
 * Entwurf nur mit geschätztem Umfang, Gesendetes mit Übermittelt, Belegt und Abgerechnet (S-48).
 */
import { computed } from 'vue'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import { amountLine, consumption, transmittedLine, type Transmitted } from '../../sessions/context-transmitted'
import { formatTime } from '../../util/format'

const props = defineProps<{ item: Transmitted['draft'][number] }>()
const messages = useMessages()
const words = computed(() => messages.value.contextTransmitted)
const format = (value: number) => new Intl.NumberFormat(currentLocale()).format(value)
const draft = computed(() => props.item.stage === 'draft')
const values = computed(() => (draft.value ? [] : consumption(props.item, words.value, format)))
</script>

<template>
  <li>
    <b dir="auto">{{ item.title ?? words.untitled }}</b>
    <span class="line">{{ transmittedLine(item, words) }}</span>
    <small v-if="draft" class="amount">{{ amountLine(item.amount, words, format) }}</small>
    <dl v-else class="consumption">
      <template v-for="value in values" :key="value.key">
        <dt>{{ value.label }}</dt>
        <dd :data-value="value.key">{{ value.value }}</dd>
      </template>
    </dl>
    <small v-if="!draft && item.at !== undefined" class="amount"><time>{{ formatTime(item.at) }}</time></small>
  </li>
</template>

<style scoped>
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
