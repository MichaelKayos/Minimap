<script setup lang="ts">
/**
 * Die Legende einer C4-Sicht (agent-driven-interactions/50): die Elementarten, die in der Sicht vorkommen, mit ihrer
 * Farbe, dazu Grenze, Verbindung mit Aktion und Protokoll und das Wort für quellenlose Angaben.
 */
import { computed } from 'vue'
import type { C4ElementKind } from '../../../../shared/interactions/c4/model'
import type { C4ResolvedView } from '../../../../shared/interactions/c4/resolve'
import { useMessages } from '../../composables/use-i18n'

const props = defineProps<{ shown: C4ResolvedView }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.architecture)
const kinds = computed(() => [...new Set<C4ElementKind>(props.shown.elements.map((item) => item.element.kind))])
const boundaries = computed(() => props.shown.elements.some((item) => item.boundary))
const unproven = computed(() => props.shown.links.some(({ relation }) => !relation.source))
const assumptions = computed(() => props.shown.elements.some((item) => !item.element.source))
</script>

<template>
  <ul class="c4-legend" :aria-label="t.legend" data-test="c4-legend">
    <li v-for="kind in kinds" :key="kind">
      <i class="swatch" :class="`c4-kind-${kind}`" aria-hidden="true" />{{ t.elementKind[kind] }}
    </li>
    <li v-if="boundaries"><i class="swatch boundary" aria-hidden="true" />{{ t.legendBoundary }}</li>
    <li v-if="shown.links.length"><span class="arrow" aria-hidden="true">→</span>{{ t.legendLink }}</li>
    <li v-if="unproven"><span class="arrow" aria-hidden="true">⇢</span>{{ t.legendAssumedLink }}</li>
    <li v-if="assumptions"><span class="assumption">{{ t.assumption }}</span></li>
  </ul>
</template>

<style scoped>
.c4-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin: 0;
  padding: 0;
  color: var(--muted);
  font-size: var(--text-s);
  list-style: none;
}
li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.swatch {
  width: 10px;
  height: 10px;
  background: var(--kind, var(--line-strong));
  border-radius: 2px;
}
.swatch.boundary {
  background: transparent;
  border: 1px dashed var(--line-strong);
}
.arrow {
  color: var(--text);
}
.assumption {
  color: var(--amber);
}
</style>
