<script setup lang="ts">
/**
 * Woraus dieser Chat entstand: bei einem Zweig eine Zeile im Verlauf, wo sein eigener Teil beginnt, bei einem
 * zusammengeführten jeder Chat, der hineinfloss.
 */
import { Merge, Split } from '@lucide/vue'
import type { RemoteRow } from '../../../../../shared/remote'
import { useRemoteText } from '../../composables/use-remote-text'

defineProps<{ rows: readonly RemoteRow[] }>()
defineEmits<{ open: [row: RemoteRow] }>()
const t = useRemoteText()
</script>

<template>
  <section v-if="rows.length > 1" :aria-label="t.tree.merged(rows.length)">
    <button v-for="row in rows" :key="row.id" type="button" class="chat-link" @click="$emit('open', row)">
      <span class="name">{{ row.title }}</span>
    </button>
    <Merge :size="18" class="joins" aria-hidden="true" />
  </section>
  <button v-else-if="rows[0]" type="button" class="origin" @click="$emit('open', rows[0])">
    <Split :size="16" aria-hidden="true" /><span class="truncate">{{ t.tree.from(rows[0].title) }}</span>
  </button>
</template>

<style scoped>
section {
  display: grid;
  gap: 8px;
}

.joins {
  justify-self: center;
  margin-top: 4px;
  color: var(--muted);
}

.origin {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  min-height: 44px;
  margin-top: 20px;
  padding: 0;
  color: var(--muted);
  font-size: var(--text-m);
  background: transparent;
  border: 0;
  cursor: pointer;
}

.origin::before,
.origin::after {
  flex: 1 0 12px;
  height: 1px;
  background: var(--line-strong);
  content: '';
}
</style>
