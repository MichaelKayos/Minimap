<script setup lang="ts">
/** Eine Zeile über dem Eingabefeld: wo etwas steht und der nächste Schritt. */
defineSlots<{ default(): unknown }>()
</script>

<template>
  <div class="bar"><slot /></div>
</template>

<style scoped>
.bar {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  box-sizing: border-box;
  min-height: 44px;
  padding: 8px 16px;
  color: var(--muted);
  font-size: var(--text-m);
  border-top: 1px solid var(--line);
}

.bar > :deep(span) {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.bar > :deep(.button) {
  flex: none;
}

.bar :deep(.problem) {
  color: var(--amber);
  font-weight: 600;
}

.bar > :deep(.problem) {
  flex: 1 1 100%;
}
</style>
