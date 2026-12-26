<script setup lang="ts">
/** Nach einer Antwort: der Weg zur nächsten Session, die wartet, ohne Umweg über die Liste. */
import type { RemoteRow } from '../../../../../shared/remote'
import AppIcon from '../../../components/ui/AppIcon.vue'
import { useRemoteText } from '../../composables/use-remote-text'

defineProps<{ row: RemoteRow }>()
defineEmits<{ open: [] }>()
const t = useRemoteText()
</script>

<template>
  <button type="button" class="next" @click="$emit('open')">
    <span class="truncate">{{ t.next(row.title) }}</span><AppIcon name="right" />
  </button>
</template>

<style scoped>
.next {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  margin: 0 12px;
  padding: 0 12px;
  color: var(--amber);
  font-size: var(--text-m);
  text-align: left;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-m);
  cursor: pointer;
}
</style>
