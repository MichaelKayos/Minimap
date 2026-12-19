<script setup lang="ts">
import { useGuideStore } from '../../stores/guide'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useReviewOrigin } from '../../composables/use-review-origin'
import { computed, nextTick, onMounted, ref, useSlots, useTemplateRef, watch } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import type { ReviewOptions } from '../../../../shared/workflow/review-overview'
import { useMessages } from '../../composables/use-i18n'
import type { ExtraChange } from '../../../../shared/workflow/extra-changes'
import ReviewCoverage from './ReviewCoverage.vue'
import { useReviewOverview } from '../../composables/use-review-overview'
import TicketChanges from '../git-bar/TicketChanges.vue'
import QuickUndo from './QuickUndo.vue'
import GuidedReview from './GuidedReview.vue'
import RecheckPanel from './RecheckPanel.vue'
import type { ReviewNote } from '../../../../shared/workflow/review-notes'
import { correctionCriterion } from '../../workflow/guide-points'
import { reviewFiles } from '../../git-bar/review-files'
import RepeatComparison from './RepeatComparison.vue'
import { useIndependentReviewStore } from '../../stores/independent-review'
import ReviewMeta from './ReviewMeta.vue'
import ReviewTabs from './ReviewTabs.vue'
import ReviewContextPanel from './ReviewContextPanel.vue'
import ReviewFindings from './ReviewFindings.vue'
import { useDecisionAvailable } from '../../composables/use-decision-available'
const props = defineProps<{
  ticket: Ticket
  options?: ReviewOptions
  editingStep?: boolean
  selectStep?: (key: string) => Promise<boolean>
}>()
const board = useWorkflowStateStore()
const featureTitle = computed(
  () => board.features.find((f) => f.id === props.ticket.feature)?.title ?? props.ticket.feature
)
const independent = useIndependentReviewStore()
watch([() => props.ticket.path, () => props.ticket.hash], ([path], _, cleanup) => cleanup(independent.follow(path)), {
  immediate: true
})
const t = useMessages()
const words = computed(() => t.value.workflow.review)
const tab = ref<'overview' | 'changes' | 'notes' | 'runbook'>('overview')
const state = useReviewOverview(props, () => tab.value === 'notes')
const { changes, model, notes, extras, repeats, guide, recheck } = state
function detail() {
  guide.leave()
  tab.value = 'overview'
  void nextTick(() => heading.value?.focus())
}
const showActions = computed(() => tab.value !== 'runbook' || !props.editingStep)
// Ohne sichtbare Entscheidung (Ticket außerhalb der Prüfspalte) übernimmt der erste Befund die Hervorhebung (Q53).
const decisionShown = useDecisionAvailable(() => props.ticket)
const slots = useSlots()
const withActions = () => !!slots['actions'] && decisionShown.value // beim Zeichnen gefragt wie `$slots`
const comparing = ref(false)
const head = computed(() => changes.details?.head ?? null)
const counts = computed(() => model.value.decision.counts)
const guideStore = useGuideStore()
watch(
  counts,
  ({ verified }, _, cleanup) => {
    const path = props.ticket.path
    guideStore.progress = { path, verified, total: props.ticket.criteria.length }
    cleanup(() => {
      if (guideStore.progress?.path === path) guideStore.progress = undefined
    })
  },
  { immediate: true }
)
const extraFile = ref<ExtraChange>()
const selectedFile = computed(() => {
  const file = extraFile.value ?? initial.value
  return file ? { initial: file } : {}
})
function openDiff(item: ExtraChange) {
  initial.value = undefined
  extraFile.value = item
  tab.value = 'changes'
  void nextTick(() => tabs.value?.focus())
}
const { chat, root, initial, unavailable } = useReviewOrigin(props, state, tab, extraFile)
const context = computed(() => ({
  ticket: props.ticket,
  decision: model.value.decision,
  changes,
  notes,
  extras,
  openDiff,
  tab: tab.value
}))
const heading = useTemplateRef('heading')
const panel = useTemplateRef('panel')
const recheckPanel = useTemplateRef('recheckPanel')
const content = useTemplateRef('content')
const coverage = useTemplateRef('coverage')
const tabs = useTemplateRef('tabs')
onMounted(() => heading.value?.focus({ preventScroll: true }))
function showChanges() {
  extraFile.value = undefined
  tab.value = 'changes'
  void nextTick(() => tabs.value?.focus())
}
function changedFile(path: string) {
  if (changes.details) initial.value = reviewFiles(changes.details).find((file) => file.path === path)
  showChanges()
}
async function openRunbookStep(key: string) {
  if (!(await props.selectStep?.(key))) return false
  if (!root.value || tab.value !== 'overview') return true
  tab.value = 'runbook'
  await nextTick()
  root.value?.querySelector<HTMLButtonElement>('[aria-current=step]')?.focus()
  return true
}
async function openCorrection(key: string) {
  const index = correctionCriterion(key, props.ticket.criteria)
  if (index === undefined) return false
  if (model.value.verified.some((row) => row.index === index)) coverage.value?.proofs()
  await nextTick()
  focusCriterion(index)
  return true
}
async function inspectCorrection(note: ReviewNote) {
  const { anchor } = note
  if (anchor.kind === 'lines') {
    chat.origin = { path: props.ticket.path, note, line: true }
    return
  }
  if ((anchor.kind === 'criterion' || anchor.kind === 'test') && (await openCorrection(anchor.key))) return
  if (anchor.kind === 'runbook' && (await openRunbookStep(anchor.key))) return
  if (anchor.kind === 'ticket' && changes.details) {
    showChanges()
    return
  }
  chat.origin = { path: props.ticket.path, note, line: false }
}
function compareRevision() {
  comparing.value = true
  void nextTick(() => content.value?.querySelector<HTMLElement>('.repeat-comparison')?.focus())
}
async function inspectCriterion(index?: number) {
  if (guide.active) guide.leave()
  tab.value = 'overview'
  await nextTick()
  const target = index ?? model.value.open[0]?.index
  if (target !== undefined) focusCriterion(target)
  else heading.value?.focus()
}
function focusCriterion(index: number | undefined) {
  content.value?.querySelector<HTMLElement>('[data-criterion="' + index + '"]')?.focus()
}
</script>
<template>
  <section ref="reviewRoot" class="page review-page" :class="{ 'has-back': !!$slots['back'] }">
    <header>
      <slot name="back" />
      <div class="crumbs">{{ featureTitle }} / {{ words.title }}</div>
      <h1 class="page-title" tabindex="-1" ref="heading"><span>#{{ ticket.number }}</span> {{ ticket.title }}</h1>
      <ReviewMeta :counts="counts" :total="ticket.criteria.length" :head="head" />
    </header>
    <ReviewTabs
      ref="tabs"
      v-model="tab"
      :guide="guide"
      :label="changes.label"
      :ticket-path="ticket.path"
      :notes="!!$slots['notes']"
      :runbook="!!$slots['runbook']"
      @details="detail"
      @changes="showChanges"
    >
      <template #guide><slot name="guide" v-bind="context" /></template>
      <template #series><slot name="series" :ticket="ticket" :guide="guide" /></template>
    </ReviewTabs>
    <QuickUndo />
    <p v-if="unavailable" class="notice" role="status">{{ t.workflow.reviewChat.missing }}</p>
    <GuidedReview
      @inspect="inspectCriterion"
      v-if="guide.active"
      :guide="guide"
      :context="context"
      :repeats="repeats"
      @details="detail"
    >
      <template #point="{ point }"><slot name="point" v-bind="context" :point="point" :guide="guide" /></template>
      <template #actions><slot name="actions" v-bind="context" /></template>
    </GuidedReview>
    <div v-else-if="tab === 'overview'" class="body">
      <div class="review-content" ref="content">
        <RecheckPanel
          ref="recheckPanel"
          :state="recheck"
          :model="model"
          :head="head"
          @inspect="inspectCorrection"
          @file="changedFile"
        />
        <ReviewContextPanel ref="panel" :ticket="ticket" :state="state" />
        <ReviewFindings
          :ticket="ticket"
          :state="state"
          :actions="withActions()"
          @compare="panel?.compare()"
          @verdict="panel?.focus()"
          @correction="recheckPanel?.focus()"
          @diff="openDiff"
          @revision="compareRevision"
          @inspect="focusCriterion"
        />
        <RepeatComparison
          v-if="comparing"
          :rows="[...model.open, ...model.verified]"
          :head="head"
          :repeats="repeats"
          @changes="showChanges"
          @close="comparing = false"
        />
        <ReviewCoverage
          ref="coverage"
          :ticket="ticket"
          :state="state"
          :actions="withActions()"
          @diff="openDiff"
          @changes="showChanges"
        >
          <template #actions><slot name="actions" v-bind="context" /></template>
        </ReviewCoverage>
      </div>
    </div>
    <template v-else>
      <div v-if="tab === 'changes'" class="diff-pane">
        <button v-if="extraFile" type="button" class="button quiet" @click="tab = 'overview'">
          {{ t.workflow.extraChanges.back }}
        </button>
        <TicketChanges :ticket="ticket" :changes="changes" :notes="notes" v-bind="selectedFile"
          ><template #line="data"><slot name="line" v-bind="data" :notes="notes" /></template>
          <template #unavailable>
            <button type="button" class="button quiet inspect-criteria" @click="inspectCriterion()">
              {{ words.showCriteria }}
            </button>
          </template>
        </TicketChanges>
      </div>
      <div v-else class="body">
        <div class="review-content"><slot :name="tab" v-bind="context" /></div>
      </div>
      <slot v-if="showActions" name="actions" v-bind="context" />
    </template>
  </section>
</template>
<style scoped src="./ticket-review.css"></style>
