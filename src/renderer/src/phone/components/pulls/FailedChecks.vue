<script setup lang="ts">
/** In der Übersicht: welche Prüfungen fehlschlugen, und der Weg zu ihnen. */
import AppIcon from '../../../components/ui/AppIcon.vue'
import { useRemoteText } from '../../composables/use-remote-text'

defineProps<{ names: string[] }>()
defineEmits<{ open: [] }>()
const t = useRemoteText()
</script>

<template>
  <button type="button" class="row-button failed" @click="$emit('open')">
    <span class="text"
      ><span class="bad">{{ t.pulls.failedChecks(names.length) }}</span
      ><span class="names">{{ names.join(', ') }}</span></span
    >
    <AppIcon name="right" />
  </button>
</template>

<style scoped>
.row-button.failed {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-top: 8px;
}

.text {
  flex: 1;
  min-width: 0;
}

.names {
  display: block;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-m);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
