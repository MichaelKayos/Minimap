<script setup lang="ts">
import { computed } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import { useMessages } from '../../composables/use-i18n'
import TicketLink from '../workflow/TicketLink.vue'
import AppIcon from '../ui/AppIcon.vue'
import { statusClass } from '../../sessions/status'
import { providerLabel } from '../../sessions/session-identity'
import type { SessionStatus } from '../../../../shared/session'
const props = defineProps<{
  sessionId: SessionId
  title: string
  status: SessionStatus | undefined
  providerId: string | undefined
}>()
const messages = useMessages()
const statusWord = computed(() =>
  props.status ? messages.value.status.session[props.status] : messages.value.nativeChat.loading
)
const sessionKind = computed(() =>
  props.providerId
    ? providerLabel({ kind: 'native', providerId: props.providerId }, messages.value.providerSettings)
    : messages.value.providerSettings.native
)
</script>
<template>
  <div class="identity">
    <h1 :title="title"><AppIcon name="layers" /><bdi class="truncate">{{ title }}</bdi></h1>
    <div class="facts">
      <span class="status-label" role="status" :class="statusClass(status)">
        <span v-if="status" class="status-dot" aria-hidden="true"></span>
        <span class="status-word">{{ statusWord }}</span>
      </span>
      <TicketLink :session-id="sessionId" :status="status" />
      <span class="kind truncate">{{ sessionKind }}</span>
    </div>
  </div>
</template>
<style scoped>
.identity {
  min-width: 0;
  flex: 1;
}
h1,
.facts {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 0;
  min-width: 0;
}
h1 {
  font-size: var(--text-l);
  font-weight: 670;
  line-height: 1.3;
}
h1 :deep(svg) {
  width: 16px;
  height: 16px;
  color: var(--muted);
}
.facts {
  margin-top: 3px;
  font-size: var(--text-s);
  white-space: nowrap;
  color: var(--muted);
}
h1 :deep(svg),
.status-label {
  flex: none;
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
