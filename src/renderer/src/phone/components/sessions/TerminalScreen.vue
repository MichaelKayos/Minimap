<script setup lang="ts">
/** Der sichtbare Bildschirm eines verbundenen Terminals mit der Schreibmarke. */
import { computed } from 'vue'
import type { RemoteFrame } from '../../../../../shared/remote'
import { screenLines } from '../../sessions/terminal-lines'

const props = defineProps<{ frame: RemoteFrame }>()
const lines = computed(() => screenLines(props.frame))
</script>

<template>
  <pre><template v-for="(line, index) in lines" :key="index">{{ line.before }}<mark v-if="line.cursor">{{ line.cursor }}</mark>{{ line.after + '\n' }}</template></pre>
</template>

<style scoped>
pre {
  margin: 12px 0 0;
  overflow-x: auto;
  font: var(--text-m) / 1.4 var(--mono);
  tab-size: 4;
}

mark {
  color: var(--base);
  background: var(--accent);
}
</style>
