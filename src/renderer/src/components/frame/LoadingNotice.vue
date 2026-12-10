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

/* Der Kreis selbst: `.spinner` in styles/utilities.css. */
.indicator {
  width: 0.85em;
  height: 0.85em;
}
</style>
