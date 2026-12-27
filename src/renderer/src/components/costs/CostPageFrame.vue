<script setup lang="ts">
/**
 * Der Rahmen jeder Kostenseite (kosten/06, 07): Kopf mit Zurück-Link, Zeitraum und dem CSV-Knopf
 * für den Umfang der Seite, die ruhigen Hinweise, Laden und Fehler, „nicht gefunden“ und der
 * leere Zeitraum; sonst der Inhalt (Slot). Der Zurück-Link führt dorthin, woher man kam, sonst
 * eine Ebene hinauf (`costsBackLink`). Die Seite rechnet ihr Modell selbst aus `store.context`.
 */
import { computed } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import { useMessages } from '../../composables/use-i18n'
import { costsBackLink } from '../../costs/back-link'
import { costsCsv, exportNoticeText } from '../../costs/csv'
import { scopeTitle } from '../../costs/scope'
import { costNotices } from '../../costs/summary'
import { teamNoticeText } from '../../costs/team'
import type { CostScope } from '../../frame/pages'
import { useCostsStore } from '../../stores/costs'
import { useDialogsStore } from '../../stores/dialogs'
import { useViewStore } from '../../stores/view'
import { useViewHistoryStore } from '../../stores/view-history'
import LoadingNotice from '../ui/LoadingNotice.vue'
import CostEmptyRange from './CostEmptyRange.vue'
import CostsHead from './CostsHead.vue'

const props = defineProps<{
  scope?: CostScope | undefined
  title: string
  /** Der Basisordner oder der Ordner des Features in der Metazeile, ohne `/` am Ende. */
  root?: string | undefined
  /** Die Beschriftung des CSV-Knopfs („CSV des Features“ …). */
  csv: string
  /** Die Sessions der Seite im Zeitraum, jede einmal; ohne sie gibt es keinen CSV-Knopf. */
  ids?: readonly SessionId[] | undefined
  /** `false`: Den Umfang gibt es im Stoff nicht; die Seite zeigt nur „nicht gefunden“. */
  found: boolean
  /** Im Zeitraum gibt es keine Tokens; `lastActiveDay` nennt den letzten Tag mit welchen. */
  empty: boolean
  lastActiveDay?: string | undefined
  /** „Preise konfigurieren“, nur auf der Übersicht. */
  prices?: boolean
}>()
const emit = defineEmits<{ back: [] }>()
defineSlots<{ title?(): unknown; meta?(): unknown; actions?(): unknown; default?(): unknown }>()

const store = useCostsStore()
const view = useViewStore()
const viewHistory = useViewHistoryStore()
const dialogs = useDialogsStore()
const t = useMessages()

const backLink = computed(() => costsBackLink(viewHistory.previous, { data: store.data, scope: props.scope }))
const notices = computed(() => (store.data ? costNotices(store.data) : []))
/** Die ruhigen Worte nach „CSV exportieren“ und „Für das Team speichern“ (kosten/09). */
const statusLines = computed(() => [
  ...(store.exportNotice ? [{ key: 'export', text: exportNoticeText(store.exportNotice) }] : []),
  ...(store.teamNotice ? [{ key: 'team', text: teamNoticeText(store.teamNotice) }] : [])
])
/** Bis der Stoff da ist „Kosten“; gibt es den Umfang nicht, „… nicht gefunden“ (`scopeTitle`). */
const shownTitle = computed(() => {
  if (!store.context) return t.value.costs.title
  return props.found ? props.title : scopeTitle(store.data, props.scope)
})

/** Kopf mit Titel, Metazeile und Aktionen der Seite erst, wenn der Stoff da ist und es den Umfang gibt. */
const shown = computed(() => !!store.context && props.found)
/** Der CSV-Knopf nur mit Sessions im Zeitraum. */
const csvLabel = computed(() => (shown.value && !props.empty && props.ids ? props.csv : undefined))

function back(): void {
  const link = backLink.value
  if (link.history) void viewHistory.back()
  else if (link.up) void view.navigate(link.up.scope ? { type: 'costs', scope: link.up.scope } : { type: 'costs' })
  else emit('back')
}

function exportCsv(): void {
  const { context } = store
  if (!context || !props.ids) return
  void store.exportCsv(t.value.costs.page.export.fileName(context.data.today), costsCsv(context, props.ids))
}
</script>

<template>
  <section class="page has-back costs-page">
    <CostsHead
      v-model:range="store.range"
      v-model:people="store.people"
      :team-switch="store.hasTeam"
      :machines="store.machines"
      :title="shownTitle"
      :back="backLink.label"
      :root="root"
      :custom-prices="!!store.data?.prices.own.length"
      :csv="csvLabel"
      :prices="prices ?? false"
      :exporting="store.exporting"
      @back="back"
      @prices="dialogs.show({ kind: 'cost-prices' })"
      @csv="exportCsv"
    >
      <template v-if="shown" #title><slot name="title">{{ title }}</slot></template>
      <template v-if="shown" #meta><slot name="meta" /></template>
      <template v-if="shown" #actions><slot name="actions" /></template>
    </CostsHead>
    <div class="body">
      <p v-for="notice in notices" :key="notice.key" class="notice" :data-cost-notice="notice.key">
        {{ notice.text }}
      </p>
      <p v-for="line in statusLines" :key="line.key" class="notice" role="status" :data-cost-status="line.key">
        {{ line.text }}
      </p>
      <div v-if="store.failed && !store.data" class="notice" role="alert">
        {{ t.costs.page.loadFailed }}
        <button type="button" class="button" @click="store.retry()">{{ t.costs.page.retry }}</button>
      </div>
      <LoadingNotice v-else-if="!store.context" :label="t.costs.page.loading" />
      <template v-else-if="!found" />
      <CostEmptyRange
        v-else-if="empty"
        :range="store.range"
        :last-active-day="lastActiveDay"
        @show-all="store.range = 'all'"
      />
      <slot v-else />
    </div>
  </section>
</template>
