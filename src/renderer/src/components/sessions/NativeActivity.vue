<script setup lang="ts">
import { computed } from 'vue'
import type { NativeEvent } from '../../../../shared/sessions/native-session'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ event: NativeEvent }>()
const emit = defineEmits<{ review: [sequence: number, trigger: HTMLElement] }>()
function open(event: MouseEvent) {
  if (event.currentTarget instanceof HTMLElement) emit('review', props.event.sequence, event.currentTarget)
}
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const decision = { approve: 'accepted', deny: 'rejected', reply: 'answered', unknown: 'resolved' } as const
const tool = computed(() => (props.event.kind === 'tool' ? props.event.tool : undefined))
const origin = computed(() => {
  const labels = t.value
  const sources = {
    proposal: labels.proposal,
    observed: labels.observed,
    provider: labels.review.patch,
    unknown: labels.activity.unknown
  }
  return sources[tool.value?.provenance ?? 'unknown']
})
const notice = computed(() => {
  const event = props.event
  if (event.kind === 'requested') return event.request.subject
  if (event.kind === 'resolved') return messages.value.nativeOptions[decision[event.decision]]
  if (event.kind === 'unknown-message') return t.value.unknown
  if (event.kind === 'connection-lost') return t.value.lost
  if (event.kind === 'completed' || event.kind === 'interrupted' || event.kind === 'failed' || event.kind === 'closed')
    return t.value[event.kind]
  return ''
})
</script>
<template>
  <details v-if="tool">
    <summary>{{ t.tool[tool.action] }} · {{ tool.target }} · {{ t.activity[tool.status] }}</summary>
    <p v-if="tool.cwd">{{ tool.cwd }}</p>
    <p v-if="tool.action === 'command' && tool.exitCode === undefined">{{ t.review.unconfirmed }}</p>
    <p v-if="tool.change">{{ t.review[tool.change] }}</p>
    <button v-if="tool.action === 'file' && tool.target" class="button" type="button" @click="open">
      {{ t.review.title }}
    </button>
    <pre v-if="tool.output">{{ tool.output.text }}</pre>
    <p v-if="tool.output?.truncated">{{ t.truncated }}</p>
    <p v-if="tool.exitCode !== undefined">{{ t.exit }} {{ tool.exitCode }}</p>
    <template v-if="tool.diff">
      <p>{{ origin }}</p>
      <pre>{{ tool.diff.text }}</pre>
    </template>
  </details>
  <p v-else-if="notice" role="status">{{ notice }}</p>
</template>
<style scoped>
details,
p {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.6;
}
summary {
  cursor: pointer;
}
summary:hover {
  color: var(--text);
}
pre {
  overflow: auto;
  max-height: 14rem;
  padding: 10px 12px;
  background: var(--inset);
  border-radius: var(--radius-m);
  font-family: var(--mono);
  color: var(--text);
}
</style>
