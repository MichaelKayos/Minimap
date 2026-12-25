<script setup lang="ts">
/** Der Balken über „12 von 30 Tickets erledigt“ und „5 von 7 erfüllt“; die Zahl steht immer als Wort daneben. */
defineProps<{ done: number; total: number }>()
</script>

<template>
  <span class="bar" aria-hidden="true">
    <span class="done" :style="{ width: `${(done / total) * 100}%` }"></span>
  </span>
</template>

<style scoped>
/* Erledigt in Nebelgrau wie beim Balken eines Features (`EpicStand.vue`): keine Statusfarbe für Tickets. */
.bar {
  display: flex;
  height: 4px;
  overflow: hidden;
  background: var(--line);
  border-radius: var(--radius-round);
}

.done {
  background: var(--muted);
}
</style>
