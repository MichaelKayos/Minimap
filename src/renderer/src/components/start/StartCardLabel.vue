<script setup lang="ts">
/**
 * Name und Pfad eines Ordners auf seiner Karte der Startseite, beide einzeilig mit
 * dem vollen Text im Tooltip. Die Zeile mit den Angaben darunter gibt die
 * Startseite im Slot, sie unterscheidet sich bei einem fehlenden Ordner.
 */
defineProps<{ name: string; path: string }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <span class="card-label">
    <span class="name" :title="name">{{ name }}</span>
    <span class="path" :title="path">{{ path }}</span>
    <slot />
  </span>
</template>

<style scoped>
.card-label {
  display: grid;
  flex: 1;
  gap: 1px;
  min-width: 0;
}

.name {
  font-weight: 650;
}

.name,
.path {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.path {
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}
</style>
