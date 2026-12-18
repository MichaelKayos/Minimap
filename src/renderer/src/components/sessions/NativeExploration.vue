<script setup lang="ts">
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { NativeRow } from '../../sessions/native-timeline'
import NativeActivity from './NativeActivity.vue'

type Row = Extract<NativeRow, { kind: 'event' }>
const props = defineProps<{ items: Row[]; copied: string | undefined }>()
defineEmits<{ copy: [id: string, text: string] }>()
const messages = useMessages()
const label = computed(() => {
  const t = messages.value.nativeExecution
  const states = props.items.map((item) => (item.event.kind === 'tool' ? item.event.tool.status : 'unknown'))
  const done = states.filter((status) => status !== 'running').length
  const issue = states.find((status) => status !== 'running' && status !== 'completed')
  const work = done < states.length ? t.progress(done, states.length) : undefined
  const state = issue ?? (work ? 'running' : 'completed')
  return [t.exploration(states.length), work, messages.value.nativeChat.activity[state]].filter(Boolean).join(' · ')
})
</script>
<template>
  <details v-if="items.length > 1" class="exploration">
    <summary data-find-text>{{ label }}</summary>
    <div class="steps">
      <NativeActivity
        v-for="row in items"
        :key="row.id"
        :event="row.event"
        :copied="copied === row.id"
        @copy="$emit('copy', row.id, $event)"
      />
    </div>
  </details>
  <NativeActivity
    v-else-if="items[0]"
    :event="items[0].event"
    :copied="copied === items[0].id"
    @copy="$emit('copy', items[0]!.id, $event)"
  />
</template>
<style scoped>
.exploration {
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-m);
}
summary {
  cursor: pointer;
  line-height: 1.6;
}
summary:hover {
  color: var(--text);
}
.steps {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  padding-left: 12px;
  margin: 6px 0 0 4px;
  border-left: 1px solid var(--line);
}
</style>
