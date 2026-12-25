<script setup lang="ts">
/** Die Leiste unter einer Story: wo man steht, zurück und weiter; in schmalen Feldern auch die Auswahl der Schritte. */
import { useMessages } from '../../composables/use-i18n'

defineProps<{ at: number; titles: readonly string[] }>()
const emit = defineEmits<{ go: [to: number] }>()

const t = useMessages()
const onSelect = (event: Event): void => emit('go', Number((event.target as HTMLSelectElement).value))
</script>

<template>
  <footer class="story-bar">
    <span class="muted">{{ t.diagramStory.step(at + 1, titles.length) }}</span>
    <select class="step-select" :aria-label="t.diagramStory.steps" :value="at" @change="onSelect">
      <option v-for="(title, index) in titles" :key="index" :value="index">{{ index + 1 }} · {{ title }}</option>
    </select>
    <button type="button" class="button" :aria-disabled="at === 0" @click="emit('go', at - 1)">
      {{ t.diagramStory.previous }}
    </button>
    <button
      type="button"
      class="button"
      :class="{ primary: at < titles.length - 1 }"
      :aria-disabled="at === titles.length - 1"
      @click="emit('go', at + 1)"
    >
      {{ t.diagramStory.next }}
    </button>
  </footer>
</template>

<style scoped>
.story-bar {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
  padding: 10px clamp(16px, 3.2cqw, 40px);
  border-top: 1px solid var(--line);
}
.story-bar .muted {
  margin-right: auto;
  font-size: var(--text-m);
}
.step-select {
  display: none;
  min-width: 0;
  max-width: 320px;
  text-overflow: ellipsis;
}
@container (width < 1120px) {
  .step-select {
    display: block;
  }
  .story-bar {
    padding-inline: 16px;
  }
}
</style>
