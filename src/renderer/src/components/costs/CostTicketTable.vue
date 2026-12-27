<script setup lang="ts">
/**
 * Die Tickets eines Features als sortierbare Tabelle (kosten/07): Ticket (führt zu seiner Seite)
 * mit Typ und dem Hinweis auf geteilte Sessions, Sessions, Tokens, Betrag und Anteil am Feature.
 * Die Fußzeile ist die Summe des Features, in der jede Session einmal zählt; ein Satz darunter
 * erklärt, warum die Zeilen mehr ergeben, wenn Tickets Sessions teilen.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { CostTotal } from '../../costs/cost-totals'
import { formatCount, formatShare, formatTokens } from '../../costs/format'
import { sortTicketLines, ticketColumns, type TicketColumn, type TicketLine } from '../../costs/scope-pages'
import type { SortState } from '../../costs/table-sort'
import CostAmount from './CostAmount.vue'
import CostBar from './CostBar.vue'
import CostScopeLink from './CostScopeLink.vue'
import CostSortHeader from './CostSortHeader.vue'
import './cost-page.css'

const props = defineProps<{ tickets: readonly TicketLine[]; total: CostTotal; shared: boolean }>()
const t = useMessages()

const sort = ref<SortState<TicketColumn>>({ key: 'amount', direction: 'descending' })
const columns = computed(() => ticketColumns())
const rows = computed(() => sortTicketLines(props.tickets, sort.value))
</script>

<template>
  <table class="cost-table cost-tickets">
    <CostSortHeader :columns="columns" :sort="sort" @sort="sort = $event" />
    <tbody>
      <tr v-for="ticket in rows" :key="ticket.id" :data-cost-ticket="ticket.id">
        <td>
          <span class="mono">#{{ ticket.number }}</span>
          {{ ' ' }}
          <CostScopeLink :scope="{ kind: 'ticket', id: ticket.id }">{{ ticket.title }}</CostScopeLink>
          {{ ' ' }}
          <span class="cost-notes">
            <span class="cost-note">{{ t.workflow.types[ticket.type] ?? ticket.type }}</span>
            <span v-if="ticket.sharedSessions" class="cost-note" data-cost-note="shared">
              {{ t.costs.notes.sharedSessions(ticket.sharedSessions) }}
            </span>
          </span>
        </td>
        <td class="end">{{ formatCount(ticket.sessions) }}</td>
        <td class="end">{{ formatTokens(ticket.total.money.tokens) }}</td>
        <td class="end"><CostAmount :amount="ticket.total.amount" /></td>
        <td class="share">
          <span class="share-cell"><CostBar :ratio="ticket.share" />{{ formatShare(ticket.share) }}</span>
        </td>
      </tr>
    </tbody>
    <tfoot>
      <tr>
        <td>{{ t.costs.columns.featureSum }}</td>
        <td class="end">{{ formatCount(total.sum.sessions) }}</td>
        <td class="end">{{ formatTokens(total.money.tokens) }}</td>
        <td class="end"><CostAmount :amount="total.amount" /></td>
        <td></td>
      </tr>
    </tfoot>
  </table>
  <p v-if="shared" class="cost-footnote" data-cost-shared-note>{{ t.costs.notes.sharedSum }}</p>
</template>
