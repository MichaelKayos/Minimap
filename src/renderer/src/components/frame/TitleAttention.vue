<script setup lang="ts">
/**
 * Die Summe der Titelzeile (app-rahmen/69): was dich braucht, Sessions und die Bereiche der Erweiterungen (etwa die
 * Inbox, erweiterungen/18); eine Zählregel mit dem Ribbon (`frame/ribbon-counts.ts`).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { attentionTotal } from '../../frame/ribbon-counts'
import { usePluginSlotsStore } from '../../stores/plugin-slots'
import { useSessionsStore } from '../../stores/sessions'

const t = useMessages()
const sessions = useSessionsStore()
const slots = usePluginSlotsStore()
const total = computed(() => attentionTotal({ sessions: sessions.sessions, plugins: slots.counts }))
</script>
<template>
  <span v-if="total" class="title-attention status-needs-you status-word">
    {{ t.workflow.needsYou.count(total) }}
  </span>
</template>
<style scoped>
.title-attention {
  font-size: var(--text-s);
  white-space: nowrap;
  padding-inline: 8px;
}
</style>
