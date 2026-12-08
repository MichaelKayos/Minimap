<script setup lang="ts">
import { computed } from 'vue'
import type { Session } from '../../../shared/session'
import { stopBlockReason } from '../session-actions'
import { stopOption, useTerminalsStore } from '../stores/terminals'
import { useMessages } from '../i18n'
import AppIcon from './AppIcon.vue'

/**
 * ■ auf der Kachel, dasselbe Zeichen wie in der Kopfzeile (U9): beendet die Session wie „Beenden“ in der Kopfzeile, mit
 * derselben Rückfrage. Die Unterhaltung bleibt. Nur bei laufenden Sessions;
 * gesperrt sagt der Hinweis, warum.
 */
const props = defineProps<{ session: Session }>()

const terminals = useTerminalsStore()
const t = useMessages()
const option = computed(() => stopOption(props.session))
const blocked = computed(() =>
  stopBlockReason(option.value, terminals.pendingStops.has(props.session.id), t.value.sessionDialogs.stop.stopping)
)

function stop(): void {
  if (!blocked.value) void terminals.stop(props.session)
}
</script>

<template>
  <!-- Wie ✎: nur „aria-disabled“, damit der Hinweis bleibt. Nichts geht an die Kachel. -->
  <button
    v-if="option"
    type="button"
    class="button quiet stop-session"
    :aria-disabled="!!blocked"
    :aria-label="blocked ? t.sessionDialogs.stop.blocked(blocked) : t.sessionDialogs.stop.stopSession"
    :title="blocked ?? t.sessionDialogs.stop.stopSession"
    @click.stop="stop"
    @keydown.enter.stop
    @keydown.space.stop
  >
    <AppIcon name="stop" />
  </button>
</template>

<style scoped>
.stop-session {
  flex-shrink: 0;
  width: 30px;
  min-height: 30px;
  padding: 0;
}

.stop-session:hover:not([aria-disabled='true']) {
  color: var(--red);
}

.button.stop-session[aria-disabled='true'] {
  border-color: transparent;
  background: transparent;
  opacity: 0.48;
  cursor: default;
}
</style>
