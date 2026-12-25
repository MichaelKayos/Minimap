<script setup lang="ts">
import { computed } from 'vue'
import { useInboxDelivery } from '../../stores/inbox-delivery'
import { useInboxStore } from '../../stores/inbox'
import { useInboxAgents } from '../../stores/inbox-agents'
import type { AgentProfile } from '../../../../shared/agent-profiles/model'
import { useMessages } from '../../composables/use-i18n'
import { profileOf } from '../../agent-inbox/threads'

const props = defineProps<{ to: string[]; expects: boolean; threadId?: string }>()
const store = useInboxStore()
const delivery = useInboxDelivery()
const agents = useInboxAgents()
const t = useMessages()
const paused = computed(
  () =>
    delivery.snapshot.settings.paused || (!!props.threadId && delivery.snapshot.pausedThreads.includes(props.threadId))
)
/** Der mitgelieferte Agent, kein Profil des Projekts mit seiner Kennung: Das steht in `recipients` statt seiner. */
const shipped = (profile: AgentProfile | undefined) => !!profile && agents.profiles.includes(profile)
/** Wen die Nachricht startet: Eine schlichte startet nur den mitgelieferten Agenten, er antwortet auf jede. */
const recipients = computed(() =>
  props.to.map((id) => profileOf(id, store.recipients)).filter((profile) => props.expects || shipped(profile))
)
const active = computed(() =>
  recipients.value.filter((profile) => !profile || !delivery.snapshot.pausedAgents?.includes(profile.id))
)
const waiting = computed(() => ['signed-out', 'unavailable'].includes(delivery.snapshot.authStatus))
const label = computed(() => {
  const words = t.value.inbox.chatWrites
  if (!props.to.length) return ''
  if (!recipients.value.length) return words.noStart
  if (paused.value) return t.value.inbox.delivery.settings.paused
  const profiles = active.value
  if (!profiles.length) return ''
  const mailbox = profiles.filter((a) => a?.provider === 'mailbox').length
  const automatic = profiles.filter(
    (a) => a && a.provider !== 'mailbox' && a.activation === 'addressed' && a.capabilityProfile === 'read-only'
  ).length
  const manual = profiles.length - automatic - mailbox
  // Der mitgelieferte Agent antwortet auch ohne angemeldeten Anbieter.
  if (automatic && waiting.value && !recipients.value.every(shipped)) return words.waiting
  if (mailbox === profiles.length) return t.value.inbox.view.mailbox
  return automatic < profiles.length ? words.starts(automatic, manual, mailbox) : words.activation(automatic)
})
const summary = computed(() => {
  const count = recipients.value.length - active.value.length
  if (!count || paused.value) return label.value
  return [label.value, t.value.inbox.chatWrites.paused(count)].filter(Boolean).join(' · ')
})
</script>
<template><span class="activation">{{ summary }}</span></template>
<style scoped>
.activation {
  margin-inline-end: auto;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
