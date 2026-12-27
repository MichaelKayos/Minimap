<script setup lang="ts">
/** Die Schritte einer Story als Liste neben dem Bild; in schmalen Feldern übernimmt die Auswahl in `DiagramStoryBar.vue`. */
import { useMessages } from '../../composables/use-i18n'

defineProps<{ at: number; titles: readonly string[] }>()
const emit = defineEmits<{ go: [to: number] }>()

const t = useMessages()
</script>

<template>
  <nav class="steps" :aria-label="t.diagramStory.steps">
    <ol>
      <li v-for="(title, index) in titles" :key="index">
        <button type="button" :aria-current="index === at ? 'step' : undefined" @click="emit('go', index)">
          <span class="number" aria-hidden="true">{{ index + 1 }}</span>
          <span>{{ title }}</span>
        </button>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.steps {
  flex: none;
  width: 216px;
  padding: 20px 8px;
  overflow-y: auto;
  border-right: 1px solid var(--line);
}
.steps ol {
  margin: 0;
  padding: 0;
  list-style: none;
}
.steps button {
  display: flex;
  gap: 8px;
  width: 100%;
  padding: 6px 10px;
  border: 0;
  border-radius: var(--radius-m);
  background: none;
  color: var(--muted);
  font: inherit;
  font-size: var(--text-m);
  line-height: 1.4;
  text-align: left;
}
.steps button:hover {
  background: var(--hover);
  color: var(--text);
}
.steps button[aria-current] {
  background: var(--surface);
  color: var(--text);
  font-weight: 600;
}
.number {
  min-width: 1.2em;
  font-variant-numeric: tabular-nums;
}
/* Neben den Schritten bliebe dem Bild sonst zu wenig Breite. */
@container (width < 1120px) {
  .steps {
    display: none;
  }
}
</style>
