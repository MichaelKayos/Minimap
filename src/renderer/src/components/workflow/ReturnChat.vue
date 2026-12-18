<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { readHandoffChat } from '../../workflow/handoff-chat'
import { useMessages } from '../../composables/use-i18n'
import { formatTime } from '../../util/format'
const props = defineProps<{ ticket: Ticket; id: string }>()
const rows = shallowRef<Awaited<ReturnType<typeof readHandoffChat>>>()
const open = ref(false)
const busy = ref(false)
const t = useMessages()
async function toggle() {
  open.value = !open.value
  if (!open.value || rows.value) return
  busy.value = true
  rows.value = await readHandoffChat(props.ticket, props.id)
  busy.value = false
}
</script>
<template>
  <button type="button" class="button quiet return-chat" :aria-expanded="open" @click="toggle">
    {{ t.workflow.handoff.history }}
  </button>
  <template v-if="open">
    <p v-if="busy">{{ t.environment.worktree.details.reading }}</p>
    <p v-else-if="!rows" role="alert">{{ t.workflow.handoff.unavailable }}</p>
    <ol v-else>
      <li v-for="(row, i) in rows" :key="i">
        <small>{{ formatTime(row.at) }} · {{ row.author }} {{ row.revision }}</small>
        <p>{{ row.text }}</p>
      </li>
    </ol>
  </template>
</template>
<style scoped>
button {
  color: var(--accent);
  padding: 2px 6px;
  min-height: 26px;
}
ol {
  padding-left: 16px;
}
p {
  margin: 4px 0 10px;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  color: var(--text);
  user-select: text;
}
</style>
