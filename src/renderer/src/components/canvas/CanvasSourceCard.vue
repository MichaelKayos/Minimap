<script setup lang="ts">
/**
 * Die Karte einer verknüpften Quelle (whiteboard-canvas/04): Art, Titel und Status als Wort. Fehlt die
 * Quelle, ist sie verschoben oder unzugänglich, steht das als Wort daneben. Nur der Titel öffnet die
 * Quelle, und nur, wenn es sie gibt. Die Wurzel ist `.body` des Knotens.
 */
defineProps<{
  kind: string
  title: string
  /** Das Statuswort der Quelle, sobald sie da ist. */
  status?: string | undefined
  /** Das Wort für eine Quelle, die die Karte nicht zeigen kann. */
  state?: string | undefined
  openTitle: string
  canOpen: boolean
}>()
const emit = defineEmits<{ open: [] }>()
</script>

<template>
  <div class="body source" :class="{ unavailable: !canOpen }">
    <header class="source-head">
      <span class="source-kind">{{ kind }}</span>
      <span v-if="state" class="source-state">{{ state }}</span>
    </header>
    <button
      type="button"
      class="source-title"
      :title="canOpen ? openTitle : undefined"
      :disabled="!canOpen"
      @click="emit('open')"
    >
      {{ title }}
    </button>
    <span v-if="status" class="source-status">{{ status }}</span>
  </div>
</template>

<style scoped>
.source {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.source-head {
  display: flex;
  gap: 8px;
  justify-content: space-between;
  color: var(--muted);
  font-size: var(--text-s);
}

.source-state {
  color: var(--amber);
}

.source-title {
  padding: 0;
  overflow: hidden;
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-align: inherit;
  overflow-wrap: anywhere;
  background: none;
  border: 0;
  cursor: pointer;
}

.source-title:hover:not(:disabled) {
  color: var(--accent);
}

.source-title:disabled {
  color: var(--muted);
  cursor: default;
}

.source-status {
  align-self: flex-start;
  padding: 1px 8px;
  font-size: var(--text-s);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
}
</style>
