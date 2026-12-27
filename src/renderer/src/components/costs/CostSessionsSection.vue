<script setup lang="ts">
/**
 * Summe und Abschnitt „Sessions“ einer Kostenseite aus Sessions (kosten/07): Ticket und „Ohne Ticket“ zeigen
 * dieselbe Summe mit den Kennzahlen aus kosten/12 und darunter die sortierbare Tabelle der Sessions.
 */
import { useMessages } from '../../composables/use-i18n'
import type { CostTotal } from '../../costs/cost-totals'
import type { SessionLine } from '../../costs/session-lines'
import CostSessionTable from './CostSessionTable.vue'
import CostSum from './CostSum.vue'
import './cost-page.css'

defineProps<{
  lines: readonly SessionLine[]
  total: CostTotal
  /** Die Fußzeile der Tabelle, etwa „Ticket, jede Session einmal“. */
  footLabel: string
  /** Je Zeile „Mit Ticket verknüpfen“ („Ohne Ticket“). */
  link?: boolean
}>()
const t = useMessages()
</script>

<template>
  <CostSum :total="total" />
  <section class="cost-section" aria-labelledby="cost-sessions-title">
    <div class="cost-section-head"><h2 id="cost-sessions-title">{{ t.costs.sections.sessions }}</h2></div>
    <CostSessionTable :lines="lines" :total="total" :foot-label="footLabel" :link="link" />
  </section>
</template>
