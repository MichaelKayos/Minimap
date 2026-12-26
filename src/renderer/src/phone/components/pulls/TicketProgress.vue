<script setup lang="ts">
/** Wie viele Tickets gebaut sind, als Balken mit Wort. */
import { computed } from 'vue'
import type { RemotePull } from '../../../../../shared/remote/pulls'
import { useRemoteText } from '../../composables/use-remote-text'

const props = defineProps<{ progress: NonNullable<RemotePull['progress']> }>()
const t = useRemoteText()
const built = computed(() => t.value.pulls.built(props.progress))
</script>

<template>
  <span class="progress">
    <progress :value="progress.built" :max="progress.total" :aria-label="built" /><span aria-hidden="true">{{
      built
    }}</span>
  </span>
</template>

<style scoped>
.progress {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-top: 6px;
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}

progress {
  flex: 1;
  height: 4px;
  overflow: hidden;
  background: var(--line-strong);
  border: 0;
  border-radius: var(--radius-round);
  appearance: none;
}

progress::-webkit-progress-bar {
  background: var(--line-strong);
}

progress::-webkit-progress-value {
  background: var(--accent);
}

progress::-moz-progress-bar {
  background: var(--accent);
}
</style>
