<script setup lang="ts">
/**
 * Die Aufschlüsselungen der Übersicht (kosten/06): nach Ticket-Typ, Provider, Modell und
 * Effort je eine Tabelle mit Tokens, Betrag und Anteil (neutraler Balken), dazu die
 * Werkzeuge mit Aufrufen und Fehlern (kosten/12).
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { Breakdown } from '../../costs/breakdowns'
import type { ToolRow } from '../../costs/figures'
import CostCountTable from './CostCountTable.vue'
import CostShareTable from './CostShareTable.vue'
import './cost-page.css'

const props = defineProps<{
  breakdowns: readonly Breakdown[]
  tools: readonly ToolRow[]
  /** Zählt eine Session bei mehreren Ticket-Typen, steht der Satz dazu unter der Tabelle. */
  typesOverlap: boolean
}>()
const t = useMessages()

const TITLES = { ticketType: 'byTicketType', provider: 'byProvider', model: 'byModel', effort: 'byEffort' } as const
const shown = computed(() => props.breakdowns.filter((breakdown) => breakdown.rows.length))
</script>

<template>
  <section class="cost-section cost-breakdowns" aria-labelledby="cost-breakdowns-title">
    <h2 id="cost-breakdowns-title" class="visually-hidden">{{ t.costs.page.breakdowns }}</h2>
    <div class="cost-columns">
      <CostShareTable
        v-for="breakdown in shown"
        :key="breakdown.kind"
        :data-cost-breakdown="breakdown.kind"
        :title="t.costs.sections[TITLES[breakdown.kind]]"
        :column="t.costs.columns[breakdown.kind]"
        :share-label="t.costs.columns.share"
        :rows="breakdown.rows"
      >
        <p v-if="breakdown.kind === 'ticketType' && typesOverlap" class="cost-footnote">
          {{ t.costs.page.overlapNote }}
        </p>
      </CostShareTable>
      <CostCountTable
        v-if="tools.length"
        data-cost-breakdown="tool"
        :title="t.costs.sections.byTool"
        :column="t.costs.columns.tool"
        :count-label="t.costs.columns.calls"
        :failed-label="t.costs.columns.errors"
        :rows="tools.map(({ name, calls, failed }) => ({ name, count: calls, failed }))"
      />
    </div>
  </section>
</template>
