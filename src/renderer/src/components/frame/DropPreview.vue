<script setup lang="ts">
/** Die Vorschau beim Ziehen an einen Rand (app-rahmen/38): Hier entstünde das neue Feld. Lage und Größe setzt der Aufrufer. */
defineProps<{ label: string }>()
</script>

<template>
  <div class="drop-preview">
    <span>{{ label }}</span>
  </div>
</template>

<style scoped>
.drop-preview {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  background: color-mix(in srgb, var(--selected) 78%, transparent);
  border: 1px dashed var(--line-accent);
  pointer-events: none;
}

.drop-preview span {
  padding: 0 8px;
  color: var(--accent);
  font-size: var(--text-m);
  text-align: center;
}
</style>
