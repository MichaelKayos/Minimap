<script setup lang="ts">
/** Der untere Rand einer Ansicht, in Reichweite des Daumens: das Eingabefeld oder die Knöpfe. */
const { is = 'div' } = defineProps<{
  is?: 'div' | 'footer' | 'fieldset'
  /** Gleich breite Wege nebeneinander. */
  choice?: boolean
}>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <component :is="is" class="dock" :class="{ choice }"><slot /></component>
</template>

<style scoped>
/* Reicht die Höhe nicht (quer, neben der Tastatur), wird er kleiner und rollt; sonst fiele der Sendeknopf hinaus. */
.dock {
  display: flex;
  flex: 0 1 auto;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  min-width: 0;
  max-height: calc(var(--visible-height, 100dvh) * 0.75);
  margin: 0;
  overflow-y: auto;
  box-sizing: border-box;
  padding: 4px var(--reading-inset, 12px) max(4px, var(--bottom-inset));
  border: 0;
}

.dock :deep(p) {
  flex: 1 1 100%;
  margin: 0;
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

.dock.choice > :deep(.button) {
  flex: 1;
}
</style>
