<script setup lang="ts">
/** Was an dieser Stelle des Gesprächs abzweigte: ein Bogen führt aus dem Verlauf zu jedem Zweig, wie in der Mindmap. */
import type { RemoteRow } from '../../../../../shared/remote'
import { sessionStatusWord, statusClass } from '../../../sessions/status'
import { useRemoteText } from '../../composables/use-remote-text'

defineProps<{ rows: readonly RemoteRow[] }>()
defineEmits<{ open: [row: RemoteRow] }>()
const t = useRemoteText()
</script>

<template>
  <ul :aria-label="t.tree.branches(rows.length)">
    <li v-for="row in rows" :key="row.id">
      <button type="button" class="chat-link" @click="$emit('open', row)">
        <span class="name">{{ row.title }}</span>
        <span class="status-label" :class="statusClass(row.status)"
          ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(row.status) }}</span></span
        >
      </button>
    </li>
  </ul>
</template>

<style scoped>
ul {
  display: grid;
  gap: 8px;
  margin: 18px 0 0;
  padding: 0 0 0 26px;
  list-style: none;
}

li {
  position: relative;
}

li::before {
  position: absolute;
  top: -10px;
  left: -18px;
  width: 18px;
  height: calc(50% + 10px);
  box-sizing: border-box;
  border: solid var(--line-strong);
  border-width: 0 0 1.5px 1.5px;
  border-end-start-radius: 14px;
  content: '';
}

li + li::before {
  top: calc(-50% - 8px);
  height: calc(100% + 8px);
}
</style>
