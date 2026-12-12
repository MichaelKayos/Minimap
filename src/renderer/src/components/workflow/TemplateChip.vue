<script setup lang="ts">
/** Eine Marke im Reiter „Vorlagen“: Herkunft oder, hervorgehoben, „Standard“. */
defineProps<{ standard?: boolean | undefined }>()
</script>

<template>
  <span class="chip" :class="{ standard }"><slot /></span>
</template>

<style scoped>
.chip {
  padding: 0 5px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  white-space: nowrap;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
}

.chip.standard {
  color: var(--text);
  border-color: var(--line-strong);
}
</style>
