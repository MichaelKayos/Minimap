<script setup lang="ts">
/** Eine Zeile als Knopf in den Listen eines Arbeitsstands (Sessions, entschiedene Reviews). */
</script>

<template>
  <button type="button" class="row-button"><slot /></button>
</template>

<style scoped>
.row-button {
  display: flex;
  flex: 1;
  min-width: 0;
  padding: 6px 8px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.row-button:hover,
.row-button:focus-visible {
  background: var(--hover);
}
</style>
