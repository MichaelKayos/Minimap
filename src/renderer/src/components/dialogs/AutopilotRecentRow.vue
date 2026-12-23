<script setup lang="ts">
/**
 * Eine Zeile unter „Letzte Läufe“ im Reiter „Tickets“ (always-on-agents/08,
 * Q33): das Ergebnis als Wort, Punkt nur bei einem Ton, dazu Beginn und Ende
 * wie im Clickdummy (Q80), „10:20–10:21“; das genaue Datum als Tooltip.
 */
import { computed } from 'vue'
import { resultTone, type RecentRow } from '../../autopilot/autopilot-view'
import { useMessages } from '../../composables/use-i18n'
import { formatSpan, formatTime } from '../../util/format'
import AutopilotTicketRow from './AutopilotTicketRow.vue'

const props = defineProps<{ row: RecentRow }>()

const t = useMessages()

const tone = computed(() => resultTone(props.row.result))
const span = computed(() => {
  const { start, end } = formatSpan(props.row.start, props.row.end)
  return t.value.autopilot.tickets.span(start, end)
})
const exact = computed(() => t.value.autopilot.tickets.span(formatTime(props.row.start), formatTime(props.row.end)))
</script>

<template>
  <AutopilotTicketRow :label="row.label">
    <span class="status" :class="tone"
      ><span v-if="tone" class="status-dot" aria-hidden="true"></span
      ><span :class="{ 'status-word': tone }"
        >{{ t.status.autopilotRun[row.result]
        }}<template v-if="row.cleanedAt"> · {{ t.autopilot.cleaned }}</template></span
      ></span
    >
    <time :datetime="new Date(row.start).toISOString()" :title="exact">{{ span }}</time>
  </AutopilotTicketRow>
</template>
