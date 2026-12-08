<script setup lang="ts">
/**
 * Das Ende eines Eintrags im Session-Wechsel (SessionSwitcher.vue): „Aktuell“
 * oder „Nebenan geöffnet“, sonst ein Pfeil. Ohne eigene Stile: Die Wurzel trägt
 * den Scope des Umschalters, dessen `.open-label` und `.row-arrow` hier gelten.
 */
defineProps<{ label: string | undefined }>()
</script>

<template>
  <span v-if="label" class="open-label">{{ label }}</span>
  <svg v-else class="icon row-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
</template>
