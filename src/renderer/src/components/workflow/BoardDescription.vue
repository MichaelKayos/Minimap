<script setup lang="ts">
/** Die Beschreibung eines Tickets unter dem Titel, auf der Karte in einer Zeile, ohne Markdown-Zeichen. */
import { computed } from 'vue'
import { plainDescription } from '../../workflow/board-view'

const props = defineProps<{ text: string }>()
const plain = computed(() => plainDescription(props.text))
</script>

<template>
  <p class="card-description">{{ plain }}</p>
</template>

<style scoped>
/* Eine Zeile Beschreibung; der ganze Text steht im Tooltip und in den Details. */
.card-description {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.45;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
