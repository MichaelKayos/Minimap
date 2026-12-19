<script setup lang="ts">
/**
 * Die fünf teuersten Sessions der Übersicht (kosten/06): Session, wo sie zählt, Status als
 * Punkt und Wort, Tokens und geschätzter Betrag. Der Titel führt zur Kostenseite der Session
 * (kosten/07); „Session öffnen“ öffnet die Session selbst, wenn die Session-Liste sie kennt.
 */
import { useMessages } from '../../composables/use-i18n'
import { formatTokens } from '../../costs/format'
import type { SessionRow } from '../../costs/overview'
import { rangeSpan, type CostRange } from '../../costs/range'
import CostAmount from './CostAmount.vue'
import CostScopeLink from './CostScopeLink.vue'
import CostSessionStatus from './CostSessionStatus.vue'
import './cost-page.css'

defineProps<{
  rows: readonly SessionRow[]
  range: CostRange
  /** Die Sessions, die die Session-Liste kennt: Nur sie lassen sich öffnen. */
  openable: ReadonlySet<string>
}>()
const emit = defineEmits<{ open: [id: string] }>()
const t = useMessages()
</script>

<template>
  <section class="cost-section cost-top" aria-labelledby="cost-top-title">
    <div class="cost-section-head">
      <h2 id="cost-top-title">{{ t.costs.sections.topSessions }}</h2>
      <span class="muted">{{ rangeSpan(range) }} · {{ t.costs.page.topNote }}</span>
    </div>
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
            <button
              v-if="openable.has(row.id)"
              type="button"
              class="button quiet small"
              data-cost-open-session
              @click="emit('open', row.id)"
            >
              {{ t.costs.actions.openSession }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
.title {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.place {
  color: var(--muted);
}
</style>
