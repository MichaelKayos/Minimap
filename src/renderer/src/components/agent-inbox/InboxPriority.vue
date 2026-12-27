<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import { prioritySchema, type MessagePriority } from '../../../../shared/agent-inbox/model'
import InboxChoice from './InboxChoice.vue'
const priority = defineModel<MessagePriority | undefined>({ default: 'normal' })
const t = useMessages()
</script>
<template>
  <InboxChoice
    v-model="priority"
    :label="t.inbox.chatWrites.priority"
    :options="prioritySchema.options"
    :names="t.inbox.questions.priority"
  />
</template>
