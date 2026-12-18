<script setup lang="ts">
import { computed } from 'vue'
import type { HistoryMessage } from '../../../../shared/sessions/provider-history'
import { useMessages } from '../../composables/use-i18n'
import { groupHistory } from '../../sessions/reading'
import ReadingRow from './ReadingRow.vue'
const props = defineProps<{ items: HistoryMessage[]; transferable: boolean; disabled: boolean }>()
const emit = defineEmits<{ handoff: [] }>()
const selected = defineModel<number[]>({ required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeChat.discovery)
const plain = new Map<string, string | null>()

function row(item: HistoryMessage) {
  if (item.kind === 'user' || item.kind === 'assistant')
    return groupHistory([{ kind: 'message', role: item.kind, text: item.text }])[0]
  if (item.kind === 'tool') return groupHistory([{ kind: 'tool', name: t.value.tool, subagent: false }])[0]
  return undefined
}
const rows = computed(() =>
  props.items.map((item) => ({
    selectable: item.kind === 'user' || item.kind === 'assistant',
    reading: row(item),
    notice: item.kind === 'approval' || item.kind === 'failure' ? t.value[item.kind] : t.value.other
  }))
)
</script>
<template>
  <div>
    <p>{{ messages.nativeHandoff.none }}</p>
    <button
      type="button"
      v-if="transferable"
      class="button"
      :disabled="disabled || !selected.length"
      @click="emit('handoff')"
    >
      {{ messages.nativeHandoff.external }} ({{ selected.length }})
    </button>
    <template v-for="(record, index) in rows" :key="index">
      <input
        v-if="record.selectable && transferable"
        :aria-label="messages.nativeHandoff.excerpt + ' ' + (index + 1)"
        type="checkbox"
        v-model="selected"
        :value="index"
      />
      <ReadingRow v-if="record.reading" :row="record.reading" :rendered="plain" :assistant="t.assistant" />
      <p v-else>{{ record.notice }}</p>
    </template>
  </div>
</template>
<style scoped>
p {
  color: var(--muted);
  line-height: 1.5;
}
</style>
