<script setup lang="ts">
import { computed } from 'vue'
import type { InboxMessage } from '../../../../shared/agent-inbox/model'
import type { InboxReference } from '../../agent-inbox/threads'
import { useMessages } from '../../composables/use-i18n'
import InboxReferences from './InboxReferences.vue'

const props = defineProps<{ question?: InboxMessage['question']; references: InboxReference[] }>()
const t = useMessages()
const description = computed(() =>
  [
    { label: t.value.inbox.questions.reason, text: props.question?.reason },
    { label: t.value.inbox.questions.impact, text: props.question?.impact }
  ].filter(({ text }) => Boolean(text))
)
const detailsVisible = computed(() => Boolean(description.value.length || props.references.length))
</script>

<template>
  <dl v-if="detailsVisible">
    <template v-for="fact in description" :key="fact.label">
      <dt>{{ fact.label }}</dt>
      <dd>{{ fact.text }}</dd>
    </template>
    <template v-if="references.length">
      <dt>{{ t.inbox.questions.references }}</dt>
      <dd><InboxReferences :entries="references" /></dd>
    </template>
  </dl>
</template>

<style scoped>
dl {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 4px 14px;
  margin: 10px 0;
}
dt {
  color: var(--muted);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
