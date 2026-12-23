<script setup lang="ts">
/**
 * Das Statuswort einer Frage (agent-driven-interactions/04): in der Liste und im Kopf des
 * Rahmens, dort als Plakette. Bernstein mit Punkt nur, solange die Frage auf den Nutzer
 * wartet (Farbe ist Zustand, DESIGN.md); sonst nur das Wort.
 */
import { computed } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { awaitsUser, statusWordOf } from '../../interactions/frame-words'

const props = defineProps<{ item: FrameItem; badge?: boolean }>()

const t = useMessages()
const waiting = computed(() => awaitsUser(props.item))
</script>

<template>
  <span class="status-label status-word" :class="{ 'status-needs-you': waiting, badge }"
    ><span v-if="waiting" class="status-dot" aria-hidden="true" />{{ statusWordOf(item, t.interactions) }}</span
  >
</template>

<style scoped>
.badge {
  padding: 1px 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-round);
}

.badge.status-needs-you {
  background: var(--amber-bg);
  border-color: var(--amber-line-strong);
}
</style>
