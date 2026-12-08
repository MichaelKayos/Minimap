<script setup lang="ts">
/** Die Nummer eines Tickets auf Karte und Zeile. */
defineProps<{ number: string }>()
</script>

<template>
  <span class="ticket-id">#{{ number }}</span>
</template>

<style scoped>
.ticket-id {
  font-family: var(--mono);
  font-size: var(--text-s);
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
</style>
