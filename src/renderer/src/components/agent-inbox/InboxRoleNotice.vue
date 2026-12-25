<script setup lang="ts">
import { computed, watch } from 'vue'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import { useInboxRoles } from '../../stores/inbox-roles'
import { useInboxStore } from '../../stores/inbox'

defineEmits<{ review: [] }>()
const inbox = useInboxStore()
const roles = useInboxRoles()
const messages = useInboxProfileMessages()
const text = computed(() => messages.value.inboxProfile)
const waiting = computed(() => roles.pending.filter((item) => item.before || item.after.profile.provider !== 'mailbox'))
// Neue Nachrichten ändern die Prüfliste nicht. Nur die Rollen und ihre Rechte zählen.
watch(
  () => JSON.stringify(inbox.profiles),
  () => {
    if (inbox.profiles.length) void roles.load()
  },
  { immediate: true }
)
</script>
<template>
  <div v-if="inbox.profiles.length && waiting.length" class="role-notice">
    <span>{{ text.waitingRoles(waiting.length) }}</span>
    <button class="button" type="button" data-review-roles @click="$emit('review')">{{ text.reviewRoles }}</button>
  </div>
</template>
<style scoped>
.role-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px var(--page-inline);
  font-size: var(--text-m);
  border-bottom: 1px solid var(--line);
}
</style>
