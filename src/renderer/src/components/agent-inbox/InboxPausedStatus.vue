<script setup lang="ts">
/**
 * Das Wort in der Fußzeile, solange die Zustellung der Inbox pausiert (agent-inbox): rot und als Wort. Ein Beitrag
 * zu `statusItems` (erweiterungen/05, 08), hinter Ordner und Git.
 */
import { useMessages } from '../../composables/use-i18n'
import { useInboxDelivery } from '../../stores/inbox-delivery'

const t = useMessages()
const delivery = useInboxDelivery()
</script>

<template>
  <span v-if="delivery.snapshot.settings.paused" class="inbox-paused">{{ t.inbox.delivery.settings.paused }}</span>
</template>

<style scoped>
.inbox-paused {
  color: var(--red);
  font-weight: 600;
}
</style>
