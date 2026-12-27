<script setup lang="ts">
import type { Session } from '../../../../shared/session'
import { formatTime, formatWhen } from '../../util/format'
import { useNow } from '../../composables/use-now'
import { titleOf, sessionStatusWord } from '../../sessions/status'
import { providerLabel } from '../../sessions/session-identity'
import { useMessages } from '../../composables/use-i18n'

/**
 * Der Text eines Eintrags in „Archiv“ und „Beendet“: der Name, darunter wann
 * zuletzt und eine Zeile der letzten Nachricht (U13). Steht im Knopf `.title`
 * der Zeile; zeigt die Maus darauf, nimmt der Name die Akzentfarbe an.
 */
defineProps<{ session: Session }>()
const now = useNow()
const t = useMessages()
</script>

<template>
  <span class="text">
    <span class="name">{{ titleOf(session) }}</span>
    <span class="meta">
      <span
        >{{ providerLabel(session, t.providerSettings) }} ·
        {{ sessionStatusWord(session.status) || t.providerSettings.unknown }}</span
      >
      <!-- Relativ wie auf der Kachel, genau im Tooltip (F16). -->
      <time :datetime="new Date(session.lastActivity).toISOString()" :title="formatTime(session.lastActivity)">{{
        formatWhen(session.lastActivity, now)
      }}</time>
      <span v-if="session.lastMessage" class="last-message truncate">{{ session.lastMessage }}</span>
    </span>
  </span>
</template>

<style scoped>
.text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.title:hover .name {
  color: var(--accent);
}

.meta {
  display: flex;
  gap: 10px;
  max-width: 100%;
  min-width: 0;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 400;
}

time {
  flex: none;
}

.last-message {
  min-width: 0;
}
</style>
