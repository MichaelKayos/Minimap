<script setup lang="ts">
/** Eine leise Zeile im Fuß, etwa dass etwas gerade beginnt. */
defineSlots<{ default(): unknown }>()
</script>

<template>
  <div class="note"><slot /></div>
</template>

<style scoped>
.note {
  flex: none;
  padding: 0 16px 4px;
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
