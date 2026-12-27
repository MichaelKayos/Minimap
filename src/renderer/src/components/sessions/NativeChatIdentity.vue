<script setup lang="ts">
import { computed } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import { useMessages } from '../../composables/use-i18n'
import TicketLink from '../workflow/TicketLink.vue'
import AccountOff from './AccountOff.vue'
import AppIcon from '../ui/AppIcon.vue'
import { statusClass } from '../../sessions/status'
import { useAccountsStore } from '../../stores/accounts'
import { providerLabel } from '../../sessions/session-identity'
import type { SessionStatus } from '../../../../shared/session'
const props = defineProps<{
  sessionId: SessionId
  title: string
  status: SessionStatus | undefined
  providerId: string | undefined
}>()
const messages = useMessages()
const accounts = useAccountsStore()
const statusWord = computed(() =>
  props.status ? messages.value.status.session[props.status] : messages.value.nativeChat.loading
)
/** Anbieter und Art, bei mehreren Konten des Anbieters mit dem Kontonamen dazwischen (mehrere-konten/14). */
const sessionKind = computed(() => {
  const words = messages.value.providerSettings
  if (!props.providerId) return words.native
  const session = { kind: 'native', providerId: props.providerId } as const
  return providerLabel(session, words, accounts.nameOf(session))
})
</script>
<template>
  <div class="identity">
    <h1 :title="title"><AppIcon name="layers" /><bdi class="truncate">{{ title }}</bdi></h1>
    <div class="facts inline-facts">
      <span class="status-label" role="status" :class="statusClass(status)">
        <span v-if="status" class="status-dot" aria-hidden="true"></span>
        <span class="status-word">{{ statusWord }}</span>
      </span>
      <TicketLink :session-id="sessionId" :status="status" />
      <AccountOff v-if="providerId" class="fact" :session="{ kind: 'native', providerId }" />
      <span class="kind fact" :title="sessionKind">{{ sessionKind }}</span>
    </div>
  </div>
</template>
<style scoped>
/* Titel und Angaben in einer Zeile: Art und Ticket kürzen zuerst, dann der Titel; der Status bleibt als Wort. */
.identity {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1;
}
h1 {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 0;
  min-width: 0;
  flex: 0 1 auto;
  font-size: var(--text-base);
  font-weight: 670;
  line-height: 1.3;
}
h1 :deep(svg) {
  width: 16px;
  height: 16px;
  color: var(--muted);
}
h1 :deep(svg),
.status-label {
  flex: none;
}
/* Der Verweis aufs Ticket ist keine Angabe (`.fact`), kürzt aber wie eine. */
.identity :deep(.ticket-link) {
  flex: 0 1000 auto;
  min-width: 0;
}
@container (max-width:420px) {
  .kind,
  .facts :deep(button),
  .facts :deep(.link-failed),
  h1 :deep(svg) {
    display: none;
  }
}
</style>
