<script setup lang="ts">
/**
 * Übermittelte Fassungen im Kontext-Popover (M15, Ticket 65; D07, D14, D40): Entwurf, Grundkontext und
 * nachgeladene Inhalte getrennt, je Stand mit Fassung und Stufe als Wort. Gesendetes nennt Übermittelt,
 * Belegt und Abgerechnet als drei getrennte Werte (S-48); der Entwurf nur seinen geschätzten Umfang.
 * Inhalte zeigt es nie.
 */
import { computed, toRef } from 'vue'
import { useContextTransmitted } from '../../composables/use-context-transmitted'
import { useMessages } from '../../composables/use-i18n'
import type { Transmitted } from '../../sessions/context-transmitted'
import NativeContextTransmittedItem from './NativeContextTransmittedItem.vue'

const props = defineProps<{ sessionId: string }>()
const messages = useMessages()
const words = computed(() => messages.value.contextTransmitted)
const view = useContextTransmitted(toRef(() => props.sessionId))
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
        <NativeContextTransmittedItem v-for="item in items" :key="item.key" :item="item" />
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
</style>
