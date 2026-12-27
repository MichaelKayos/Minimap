<script setup lang="ts">
/**
 * Ein neutraler Balken für einen Anteil (kosten/06, 07): grau, nie in einer Statusfarbe
 * (DESIGN.md, „The Colour Is State Rule“). Der Anteil steht daneben als Text; der Balken
 * selbst ist für Screenreader verborgen.
 */
import { computed } from 'vue'

const props = defineProps<{ ratio: number }>()
/** Ein Anteil über null bleibt als Strich sichtbar. */
const width = computed(() => (props.ratio > 0 ? Math.max(0.01, Math.min(1, props.ratio)) : 0))
</script>

<template>
  <span class="cost-bar" aria-hidden="true"><span class="fill" :style="{ '--ratio': width }" /></span>
</template>

<style scoped>
.cost-bar {
  display: flex;
  height: 4px;
  overflow: hidden;
  background: var(--line);
  border-radius: var(--radius-round);
}

.fill {
  width: calc(var(--ratio) * 100%);
  height: 100%;
  background: var(--muted);
}
</style>
