<script setup lang="ts">
// Das Gerüst einer Zeile der Autopiloten: Name, Auslöser, Zustand und rechts die Bedienung (workflows/76, 78).
defineProps<{ name: string; trigger: string; tone?: string | undefined }>()
defineEmits<{ open: [] }>()
</script>
<template>
  <li class="row">
    <button type="button" class="open" @click="$emit('open')">
      <strong class="truncate">{{ name }}</strong>
      <span class="trigger">{{ trigger }}</span>
      <span class="state" :class="tone"><slot name="state" /></span>
    </button>
    <slot />
  </li>
</template>
<style scoped>
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0 12px;
  padding-right: 12px;
  border-bottom: 1px solid var(--line);
}
.row:last-child {
  border-bottom: 0;
}
.open {
  flex: 1 1 180px;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
  grid-template-rows: auto 1fr;
  gap: 2px 16px;
  padding: 12px 14px;
  text-align: left;
  font: inherit;
  color: inherit;
  background: transparent;
  border: 0;
  cursor: pointer;
}
/* In einer schmalen Spalte rutscht die Bedienung unter den Text. */
.row > :slotted(*) {
  margin-block: 8px;
}
.open:hover {
  background: var(--hover);
}
/* Bricht der Auslöser um, bleibt der Zustand unter dem Namen. */
.trigger {
  grid-area: 1 / 2 / span 2;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  color: var(--muted);
  font-size: var(--text-m);
}
@container (max-width: 620px) {
  .open {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: none;
  }
  .trigger {
    grid-area: auto;
  }
}
</style>
