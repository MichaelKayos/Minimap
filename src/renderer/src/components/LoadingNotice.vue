<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <p class="loading-notice" role="status">
    <span class="indicator" aria-hidden="true"></span>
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

.indicator {
  width: .85em;
  height: .85em;
  flex: none;
  border: 2px solid var(--line);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: turn .9s linear infinite;
}

@keyframes turn {
  to { transform: rotate(1turn); }
}

@media (prefers-reduced-motion: reduce) {
  .indicator { animation: none; }
}
</style>
