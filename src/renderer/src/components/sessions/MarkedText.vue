<script setup lang="ts">
/** Ein Text im Session-Baum, die erste Stelle mit dem Gesuchten als `<mark>` (sessions/42). */
import { computed } from 'vue'
import { highlight } from '../../sessions/session-tree'

const props = defineProps<{ text: string; query: string }>()

const parts = computed(() => highlight(props.text, props.query))
</script>

<template>
  <template v-for="(part, i) in parts" :key="i"
    ><mark v-if="part.hit">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template
  >
</template>

<style scoped>
mark {
  color: var(--accent);
  background: var(--accent-bg);
  border-radius: 2px;
}

@media (forced-colors: active) {
  mark {
    color: MarkText;
    background: Mark;
  }
}
</style>
