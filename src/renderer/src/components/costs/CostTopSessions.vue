<script setup lang="ts">
/**
 * Die fünf teuersten Sessions der Übersicht (kosten/06): Session, wo sie zählt, Status als
 * Punkt und Wort, Tokens und geschätzter Betrag. Der Titel führt zur Kostenseite der Session
 * (kosten/07); „Session öffnen“ öffnet die Session selbst, wenn die Session-Liste sie kennt (`CostOpenSession`).
 */
import { useMessages } from '../../composables/use-i18n'
import { formatTokens } from '../../costs/format'
import type { SessionRow } from '../../costs/overview'
import { rangeSpan, type CostRange } from '../../costs/range'
import CostAmount from './CostAmount.vue'
import CostOpenSession from './CostOpenSession.vue'
import CostScopeLink from './CostScopeLink.vue'
import CostSessionStatus from './CostSessionStatus.vue'
import './cost-page.css'

defineProps<{
  rows: readonly SessionRow[]
  range: CostRange
}>()
const t = useMessages()
</script>

<template>
  <section class="cost-section cost-top" aria-labelledby="cost-top-title">
    <div class="cost-section-head">
      <h2 id="cost-top-title">{{ t.costs.sections.topSessions }}</h2>
      <span class="muted">{{ rangeSpan(range) }} · {{ t.costs.page.topNote }}</span>
    </div>
    <div class="cost-table-scroll">
      <table class="cost-table">
        <thead>
          <tr>
            <th scope="col">{{ t.costs.columns.session }}</th>
            <th scope="col">{{ t.costs.columns.ticket }}</th>
            <th scope="col" class="narrow">{{ t.costs.columns.status }}</th>
            <th scope="col" class="end">{{ t.costs.columns.tokens }}</th>
            <th scope="col" class="end">{{ t.costs.columns.amount }}</th>
            <th scope="col" class="narrow"><span class="visually-hidden">{{ t.costs.columns.action }}</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id">
            <td class="title">
              <CostScopeLink :scope="{ kind: 'session', id: row.id }">{{ row.title }}</CostScopeLink>
            </td>
            <td class="place">{{ row.place }}</td>
            <td class="narrow">
              <CostSessionStatus :status="row.status" />
            </td>
            <td class="end">{{ formatTokens(row.total.money.tokens) }}</td>
            <td class="end"><CostAmount :amount="row.total.amount" /></td>
            <td class="narrow">
              <CostOpenSession :id="row.id" small />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.title {
  font-weight: 600;
}

.place {
  color: var(--muted);
}
</style>
