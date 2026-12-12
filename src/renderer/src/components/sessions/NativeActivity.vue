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
      <p>
        {{
          tool.provenance === 'proposal'
            ? t.proposal
            : tool.provenance === 'observed'
              ? t.observed
              : tool.provenance === 'provider'
                ? t.review.patch
                : t.activity.unknown
        }}
      </p>
      <pre>{{ tool.diff.text }}</pre>
    </template>
  </details>
  <p v-else-if="event.kind === 'resolved'" role="status">{{ messages.nativeOptions[decision[event.decision]] }}</p>
  <p v-else-if="event.kind === 'requested'">{{ event.request.subject }}</p>
  <p v-else-if="event.kind === 'unknown-message'">{{ t.unknown }}</p>
  <p
    v-else-if="
      event.kind === 'completed' || event.kind === 'interrupted' || event.kind === 'failed' || event.kind === 'closed'
    "
    role="status"
  >
    {{ t[event.kind] }}
  </p>
  <p v-else-if="event.kind === 'connection-lost'" role="status">{{ t.lost }}</p>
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
