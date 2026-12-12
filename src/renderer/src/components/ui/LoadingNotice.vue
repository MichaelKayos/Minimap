<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <p class="loading-notice" role="status">
    <span class="indicator spinner" aria-hidden="true"></span>
    <span>{{ label }}</span>
  </p>
</template>

<style scoped>
.loading-notice {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 0;
  color: var(--muted);
}

/* Der Kreis selbst: `.spinner` in styles/utilities.css; hier mit seinem Rand so groß wie die Schrift daneben. */
.indicator {
  width: calc(0.85em + 4px);
  height: calc(0.85em + 4px);
}
</style>
