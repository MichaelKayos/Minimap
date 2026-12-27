<script setup lang="ts">
/**
 * „braucht dich“ an einem Tab (app-rahmen/97, Entscheidungen 9 und 27): Punkt in Amber und Wort, im schmalen Tab
 * (unter 200 px, Container `tab` in TabBar.vue) Punkt und Zahl. Vorleser hören das Wort im Namen des Tabs, darum
 * steht die Anzeige selbst `aria-hidden`. Keine Bewegung. Punkt und Farbe aus `sessions/status.css`.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { tabNeedsYouWord } from '../../frame/tab-attention'

const props = defineProps<{ count: number }>()
const t = useMessages()
const word = computed(() => tabNeedsYouWord(props.count, t.value))
</script>

<template>
  <span class="tab-status status-needs-you" aria-hidden="true">
    <span class="status-dot" />
    <span class="tab-status-word">{{ word }}</span>
    <span class="tab-status-count">{{ count }}</span>
  </span>
</template>

<style scoped>
.tab-status {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  color: var(--status-color);
  font-size: var(--text-s);
  font-weight: 600;
  white-space: nowrap;
}

.tab-status-count {
  display: none;
}

/* Schmal: Punkt und Zahl, das Wort bleibt im Namen und im Tooltip des Tabs. */
@container tab (max-width: 200px) {
  .tab-status-word {
    display: none;
  }

  .tab-status-count {
    display: inline;
  }
}
</style>
