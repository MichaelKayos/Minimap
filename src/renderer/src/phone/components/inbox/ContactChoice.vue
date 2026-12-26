<script setup lang="ts">
/** An welchen Agenten eine Nachricht geht. */
import { Bot } from '@lucide/vue'
import type { InboxContact } from '../../../../../shared/inbox-view'
import { useRemoteText } from '../../composables/use-remote-text'
import ComposerChoice from '../composer/ComposerChoice.vue'

defineProps<{ contacts: InboxContact[]; to: InboxContact }>()
defineEmits<{ pick: [address: string] }>()
const t = useRemoteText()
</script>

<template>
  <ComposerChoice
    :label="t.inbox.to"
    :value="to.address"
    :shown="to.name"
    :disabled="contacts.length < 2"
    @pick="$emit('pick', $event)"
  >
    <template #icon><Bot aria-hidden="true" /></template>
    <option v-for="item in contacts" :key="item.address" :value="item.address">{{ item.name }}</option>
  </ComposerChoice>
</template>
