<script setup lang="ts">
/**
 * Sessions als sortierbare Tabelle einer Kostenseite (kosten/07): Session (führt zu ihrer Seite)
 * mit ihren Hinweisen, Status als Punkt und Wort, Beginn, Laufzeit, Tokens, Betrag und Anteil;
 * die Fußzeile nennt die Summe, in der jede Session einmal zählt. Mit `link` hat jede Zeile
 * „Mit Ticket verknüpfen“ („Ohne Ticket“), schmal nur als Zeichen mit Namen; der Anteil zeigt dann nur die Zahl.
 * Außerhalb der App gestartete Sessions tragen den Hinweis. Die Tabelle wird beim Sortieren nicht neu angelegt:
 * Der Fokus bleibt auf dem gedrückten Kopf.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { CostTotal } from '../../costs/cost-totals'
import { formatDuration, formatShare, formatTokens } from '../../costs/format'
import { sessionColumns, sortSessionLines, type SessionColumn, type SessionLine } from '../../costs/session-lines'
import type { SortState } from '../../costs/table-sort'
import { useDialogsStore } from '../../stores/dialogs'
import { formatTime } from '../../util/format'
import AppIcon from '../ui/AppIcon.vue'
import CostAmount from './CostAmount.vue'
import CostBar from './CostBar.vue'
import CostScopeLink from './CostScopeLink.vue'
import CostSessionStatus from './CostSessionStatus.vue'
import CostSortHeader from './CostSortHeader.vue'
import './cost-page.css'

const props = defineProps<{
  lines: readonly SessionLine[]
  total: CostTotal
  /** Die Fußzeile, etwa „Ticket, jede Session einmal“. */
  footLabel: string
  link?: boolean
}>()
const t = useMessages()
const dialogs = useDialogsStore()

const sort = ref<SortState<SessionColumn>>({ key: 'amount', direction: 'descending' })
const columns = computed(() => sessionColumns(props.link ?? false))
const rows = computed(() => sortSessionLines(props.lines, sort.value))

const start = (line: SessionLine) =>
  line.startedAt ? formatTime(Date.parse(line.startedAt)) : t.value.costs.amount.missing
const runtime = (line: SessionLine) =>
  formatDuration(line.runtime?.ms, { fromTimestamps: line.runtime?.source === 'timestamps' })
</script>

<template>
  <div class="cost-table-scroll">
    <table class="cost-table cost-sessions" :class="{ linking: link }">
      <CostSortHeader :columns="columns" :sort="sort" @sort="sort = $event" />
      <tbody>
        <tr
          v-for="line in rows"
          :key="line.id"
          :data-cost-session="line.id"
          :data-cost-outside="line.outside || undefined"
        >
          <td class="title">
            <CostScopeLink :scope="{ kind: 'session', id: line.id }">{{ line.title }}</CostScopeLink>
            {{ ' ' }}
            <span v-if="line.notes.length" class="cost-notes">
              <span v-for="note in line.notes" :key="note.key" class="cost-note" :data-cost-note="note.key">
                {{ note.text }}
              </span>
            </span>
          </td>
          <td class="narrow"><CostSessionStatus :status="line.status" /></td>
          <td class="narrow start">{{ start(line) }}</td>
          <td class="end runtime">{{ runtime(line) }}</td>
          <td class="end">{{ formatTokens(line.total.money.tokens) }}</td>
          <td class="end"><CostAmount :amount="line.total.amount" /></td>
          <td class="share">
            <span class="share-cell"><CostBar :ratio="line.share" />{{ formatShare(line.share) }}</span>
          </td>
          <td v-if="link" class="narrow">
            <button
              type="button"
              class="button quiet small link-ticket"
              data-cost-link-ticket
              :title="t.costs.actions.linkTicket"
              @click="dialogs.show({ kind: 'link', sessionId: line.id })"
            >
              <AppIcon name="link" />
              <span class="link-label">{{ t.costs.actions.linkTicket }}</span>
            </button>
          </td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <td colspan="4">{{ footLabel }}</td>
          <td class="end">{{ formatTokens(total.money.tokens) }}</td>
          <td class="end"><CostAmount :amount="total.amount" /></td>
          <td :colspan="link ? 2 : 1"></td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>
