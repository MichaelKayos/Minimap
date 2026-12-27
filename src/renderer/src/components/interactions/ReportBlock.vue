<script setup lang="ts">
/**
 * Der Baustein `report` im App-Rahmen (agent-driven-interactions/30, E3, Q89): Befunde einer Revision mit Beleg oder
 * Lücke und die Prüfungen. Filter, Tabelle, Diagramm und Beleg lesen dieselben Zeilen (`findingRows`): dieselben IDs,
 * dieselbe Revision, derselbe Zustand. Alles hier ist Ansicht und sendet nichts; ein Bericht hat keine Antwort.
 *
 * Ob eine genannte Datei in der Umgebung liegt, fragt die Ansicht einmal je Fassung beim Hauptprozess
 * (`explorer.existingFiles`, nur Vorhandensein, kein Inhalt); bis zur Antwort heißt der Beleg „Wird geprüft“.
 *
 * Ticket 31: Vergleich mit einer früheren Fassung (`ReportCompare`) und, wenn der Bericht ein Ticket nennt, Auswahl und
 * Anmerkungen für den Folgeauftrag. Die Auswahl (`picks`) hängt am Befund und bleibt bei jedem Filterwechsel; die
 * Vorschau nimmt alle gewählten, auch ausgeblendete. Eine neue Fassung behält die Auswahl je ID.
 */
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import type { EntryPath } from '../../../../shared/brands'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import {
  REPORT_FILTERS,
  askedPaths,
  findingRows,
  matchesFilter,
  stateCounts,
  type FoundFiles
} from '../../interactions/report-view'
import {
  hiddenPicks,
  pickOf,
  ticketPicks,
  withPick,
  type FindingPick,
  type Picks
} from '../../interactions/report-picks'
import ReportChecks from './ReportChecks.vue'
import ReportCompare from './ReportCompare.vue'
import ReportEvidence from './ReportEvidence.vue'
import ReportFindings from './ReportFindings.vue'
import ReportPick from './ReportPick.vue'
import ReportTicket from './ReportTicket.vue'

// `QuickBlock` reicht `locked` an jeden Baustein; ein Bericht hat keine Antwort, darum gilt es hier nicht und soll nicht
// als Attribut am Wurzelelement landen.
defineOptions({ inheritAttrs: false })
const props = defineProps<{ item: FrameItem }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.report)
const report = computed(() => props.item.report)
const filter = ref<(typeof REPORT_FILTERS)[number]>('all')
const view = ref<'table' | 'chart'>('table')
const selected = ref<string>()
const found = shallowRef<FoundFiles>(new Map())
const evidence = useTemplateRef('evidence')

const rows = computed(() => (report.value ? findingRows(report.value, found.value) : []))
const shown = computed(() => rows.value.filter((row) => matchesFilter(row, filter.value)))
const groups = computed(() => stateCounts(shown.value))
const row = computed(() => rows.value.find((each) => each.finding.id === selected.value))
const evidenced = computed(() => rows.value.filter((each) => each.state === 'evidenced').length)
const picks = shallowRef<Picks>(new Map())
const ticket = computed(() => report.value?.ticket)
/** Auswahl für den Folgeauftrag gibt es nur, wenn der Bericht ein Ticket nennt. */
const tablePicks = computed(() => (ticket.value ? picks.value : undefined))
const pickRow = computed(() => (ticket.value ? row.value : undefined))
const chosen = computed(() => (report.value ? ticketPicks(picks.value, report.value) : []))
const hidden = computed(() =>
  report.value
    ? hiddenPicks(
        picks.value,
        report.value,
        shown.value.map((each) => each.finding.id)
      )
    : 0
)

const change = (id: string, next: Partial<FindingPick>) => (picks.value = withPick(picks.value, id, next))
// Eine andere Frage im selben Baustein: ihre Auswahl beginnt leer.
watch(
  () => props.item.interactionId,
  () => (picks.value = new Map())
)

/** Fragt je Fassung, welche genannten Dateien in der Umgebung liegen; eine spätere Fassung verwirft die Antwort. */
watch(
  () => [props.item.interactionId, props.item.version] as const,
  async () => {
    found.value = new Map()
    const paths = report.value ? askedPaths(report.value) : []
    if (!paths.length) return
    const asked = `${props.item.interactionId}@${props.item.version}`
    const entries = await api.explorer.existingFiles(paths).catch(() => paths.map(() => null))
    if (asked !== `${props.item.interactionId}@${props.item.version}`) return
    found.value = new Map<string, EntryPath | null>(paths.map((path, index) => [path, entries[index] ?? null]))
  },
  { immediate: true }
)

/** Ein Befund wird gezeigt: aus Tabelle, Diagramm oder Prüfung; der Fokus geht zum Beleg. */
async function select(id: string, focus = true): Promise<void> {
  selected.value = id
  if (!focus) return
  await nextTick()
  evidence.value?.focus()
}
</script>

<template>
  <section v-if="report" class="report" data-test="report" :aria-label="report.title">
    <header class="report-head">
      <p class="meta">
        <span data-test="revision">{{ t.revision(report.revision) }}</span>
        <span data-test="counts">{{ t.counts(evidenced, rows.length - evidenced) }}</span>
      </p>
      <p v-if="report.summary" dir="auto">{{ report.summary }}</p>
    </header>
    <ReportFindings
      v-model:filter="filter"
      v-model:view="view"
      :shown="shown"
      :groups="groups"
      :selected="selected"
      :picks="tablePicks"
      @select="select"
      @pick="(id, picked) => change(id, { picked })"
    />
    <ReportEvidence v-if="row" ref="evidence" :row="row" />
    <ReportPick v-if="pickRow" :id="pickRow.finding.id" :pick="pickOf(picks, pickRow.finding.id)" @change="change" />
    <ReportChecks v-if="report.checks?.length" :checks="report.checks" :rows="rows" @select="select" />
    <ReportCompare :item="item" />
    <ReportTicket v-if="ticket" :item="item" :path="ticket" :picks="chosen" :hidden="hidden" />
  </section>
</template>

<style scoped>
.report,
.report-head {
  display: grid;
  gap: 8px;
  min-width: 0;
}
.report-head p {
  margin: 0;
}
.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0 12px;
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
