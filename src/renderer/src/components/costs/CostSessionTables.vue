<script setup lang="ts">
/**
 * Die Aufschlüsselungen einer Session (kosten/07): nach Modell (Subagenten erkennbar, das
 * angefragte Modell, wenn es abweicht; ohne Preis „Preis eintragen“), Art der Tokens, Provider
 * und Effort, je Zeile Tokens, Betrag und Anteil am Betrag der Session.
 */
import { useMessages } from '../../composables/use-i18n'
import type { SessionTable } from '../../costs/session-page'
import CostShareTable from './CostShareTable.vue'
import './cost-page.css'

defineProps<{ tables: readonly SessionTable[] }>()
const t = useMessages()

const TITLES = { model: 'byModel', tokenKind: 'byTokenKind', provider: 'byProvider', effort: 'byEffort' } as const
</script>

<template>
  <section class="cost-section" aria-labelledby="cost-session-tables-title">
    <h2 id="cost-session-tables-title" class="visually-hidden">{{ t.costs.page.breakdowns }}</h2>
    <div class="cost-columns">
      <CostShareTable
        v-for="table in tables"
        :key="table.kind"
        :data-cost-breakdown="table.kind"
        :title="t.costs.sections[TITLES[table.kind]]"
        :column="t.costs.columns[table.kind]"
        :share-label="t.costs.columns.shareOfAmount"
        :rows="table.rows"
      />
    </div>
  </section>
</template>
