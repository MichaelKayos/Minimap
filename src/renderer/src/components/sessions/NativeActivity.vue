<script setup lang="ts">
import { computed } from 'vue'
import type { NativeEvent } from '../../../../shared/sessions/native-session'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ event: NativeEvent }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeChat)
const decision = { approve: 'accepted', deny: 'rejected', reply: 'answered', unknown: 'resolved' } as const
const tool = computed(() => (props.event.kind === 'tool' ? props.event.tool : undefined))
</script>
<template>
  <details v-if="tool">
    <summary>{{ t.tool[tool.action] }} · {{ tool.target }} · {{ t.activity[tool.status] }}</summary>
    <pre v-if="tool.output">{{ tool.output.text }}</pre>
    <p v-if="tool.output?.truncated">{{ t.truncated }}</p>
    <p v-if="tool.exitCode !== undefined">{{ t.exit }} {{ tool.exitCode }}</p>
    <template v-if="tool.diff">
      <p>
        {{
          tool.provenance === 'proposal' ? t.proposal : tool.provenance === 'observed' ? t.observed : t.activity.unknown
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
