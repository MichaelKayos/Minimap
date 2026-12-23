<script setup lang="ts">
/**
 * Die Version im Kopf des App-Rahmens (agent-driven-interactions/17, Q34): „Version N“ öffnet die Versionshistorie
 * (`InteractionVersionsDialog`). Eine Custom-Seite zeigt nur die Version: Über der Fläche ihres Gastes liegt nichts
 * aus der App, und ihr Paket bleibt nicht im Verlauf.
 */
import { ref } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import InteractionToStudio from './InteractionToStudio.vue'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import InteractionVersionsDialog from './InteractionVersionsDialog.vue'

defineProps<{ item: FrameItem }>()

const slots = usePluginSlotsStore()
const t = useMessages()
const shown = ref(false)
</script>

<template>
  <button
    v-if="item.block"
    type="button"
    class="frame-version button quiet"
    aria-haspopup="dialog"
    data-test="version-history"
    @click="shown = true"
  >
    {{ t.interactions.version(item.version) }}
  </button>
  <span v-else class="frame-version">{{ t.interactions.version(item.version) }}</span>
  <!-- Eine Custom-Seite lässt sich in einer gewählten Version im Studio öffnen (Ticket 20). -->
  <InteractionToStudio v-if="!item.block" :item="item" />
  <!-- Der Prototyp der Session, die fragt, im Dev-Browser (Ticket 61). -->
  <component v-if="slots.panes.devBrowserEntry" :is="slots.panes.devBrowserEntry" :session-id="item.sessionId" />
  <InteractionVersionsDialog v-if="shown" :item="item" @close="shown = false" />
</template>

<style scoped>
.frame-version {
  flex: none;
  color: var(--muted);
}
</style>
