<script setup lang="ts">
/**
 * Der Stapel dieses Rechners unter den Autopiloten (workflows/90): was er beansprucht hat, woran er arbeitet und was
 * wartet, in der Reihenfolge der Arbeit, darunter die Ansprüche anderer Rechner. Zeilen anderer Ordner sind nur zu lesen.
 */
import { computed, nextTick, onMounted, useTemplateRef } from 'vue'
import { pullRequestClaimTexts } from '../../../../shared/i18n/pull-request-claims'
import { useClaimRelease } from '../../composables/use-claim-release'
import { useFollowers } from '../../composables/use-followers'
import { currentLanguage } from '../../composables/use-i18n'
import { useFeatureName, useLaneUntil } from '../../composables/use-lane-until'
import { useFeatureFastlaneOff } from '../../composables/use-mark-switch'
import { useNow } from '../../composables/use-now'
import { usePrMessages } from '../../composables/use-pr-messages'
import type { ForeignRow, StackRow } from '../../pull-requests/stack'
import { claimProblem, stackDetails, titleOf } from '../../pull-requests/stack-lines'
import { usePullRequestStackStore } from '../../stores/pull-request-stack'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { useWorkflowAutopilotsStore } from '../../stores/workflow-autopilots'
import { formatWhen } from '../../util/format'
import { GITHUB, texts } from '../../workflows/autopilots/texts'
import PrMachineName from './PrMachineName.vue'
import PrStackActions from './PrStackActions.vue'
import PrStackRow from './PrStackRow.vue'

const store = usePullRequestStackStore()
const autopilots = useWorkflowAutopilotsStore()
const requests = usePullRequestsStore()
const sure = useClaimRelease()
const section = useTemplateRef('section')
const messages = usePrMessages()
const t = computed(() => pullRequestClaimTexts[currentLanguage()])
const words = computed(() => texts().states)
const now = useNow()
const until = useLaneUntil()
const featureName = useFeatureName()
const featureOff = useFeatureFastlaneOff()

useFollowers([{ follow: () => store.follow() }])
onMounted(() => {
  // Die Titel stehen in der Liste der Pull Requests; das regelmäßige Lesen kennt sie nicht.
  if (!requests.snapshot) void requests.load()
})

const shown = computed(() => !!autopilots.github || store.stack.rows.length > 0 || store.stack.others.length > 0)
const nothing = computed(() => {
  const reason = autopilots.github?.reason
  if (reason) return `${GITHUB} · ${t.value.reasons[reason]}`
  return store.read ? t.value.empty : t.value.reading
})
const problem = computed(() => {
  const found = store.problem
  if (!found) return undefined
  const text =
    found.kind === 'fastlane' ? messages.value.pullRequests.errors[found.reason] : claimProblem(found.reason, t.value)
  return `${t.value.pull(found.pull)} · ${text}`
})
const lineOf = (row: StackRow) => ({
  title: titleOf(row, requests.items, featureName),
  word: words.value[row.state],
  details: stackDetails(row, until.value, now.value),
  tone: row.state === 'running' || row.state === 'needs-you' ? (`status-${row.state}` as const) : undefined
})
const foreignLine = (row: ForeignRow) => ({
  title: titleOf(row, requests.items, featureName),
  word: row.claim.machine ?? t.value.unknown,
  details: [row.claim.since !== null && formatWhen(row.claim.since, now.value), !row.own && row.folder].filter(
    (one) => typeof one === 'string'
  )
})
const nameOf = (row: StackRow) => (row.pull === undefined ? featureName(row) : t.value.pull(row.pull))
const actionsOf = (row: StackRow) => ({
  name: nameOf(row),
  fastlane: row.fastlane,
  // Ohne gelesenes Repository lässt sich an einem Pull Request nichts ändern.
  markable: row.own && (row.pull === undefined || row.repository !== undefined),
  releasable: row.own ? row.claim?.number : undefined,
  busy: store.pending.has(row.key)
})
const foreignActions = ({ key, own, claim }: ForeignRow) => ({
  name: t.value.pull(claim.number),
  releasable: own ? claim.number : undefined,
  busy: store.pending.has(key)
})

function toggle(row: StackRow, on: boolean) {
  if (row.feature === undefined) void store.setFastlane(row, on)
  else if (!on) void featureOff(row.feature)
}
async function release(row: StackRow | ForeignRow) {
  // Der gezeigte Anspruch: Kommt während der Frage ein neuer, gilt die Antwort nicht für ihn.
  const { claim } = row
  if (!claim) return
  if (!(await sure(row.key, claim))) return
  const rows = [...(section.value?.querySelectorAll<HTMLElement>('[data-stack], [data-claim]') ?? [])]
  const at = rows.findIndex(({ dataset }) => (dataset['stack'] ?? dataset['claim']) === row.key)
  await store.release(row, claim)
  await nextTick()
  focusNear(at < 0 ? [] : rows.slice(at))
}
/** Der Knopf war gesperrt oder ist weg: weiter bei ihm, in der nächsten Zeile mit einem Knopf oder an der Überschrift. */
function focusNear(rows: readonly HTMLElement[]) {
  const [row] = rows
  const focused = document.activeElement
  if (focused && focused !== document.body && !row?.contains(focused)) return
  const buttons = rows.filter(({ isConnected }) => isConnected).flatMap((one) => [...one.querySelectorAll('button')])
  const same = row?.isConnected ? row.querySelector<HTMLElement>('[data-release]') : undefined
  const next = same ?? buttons[0] ?? section.value?.querySelector<HTMLElement>('#pr-stack-title')
  next?.focus()
}
</script>
<template>
  <section v-if="shown" ref="section" class="stack" aria-labelledby="pr-stack-title">
    <div class="head">
      <h2 id="pr-stack-title" tabindex="-1">{{ t.stack }}</h2>
      <PrMachineName />
    </div>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="!store.stack.rows.length" class="empty" role="status">{{ nothing }}</p>
    <ol v-else class="rows" aria-labelledby="pr-stack-title">
      <PrStackRow v-for="row in store.stack.rows" :key="row.key" :data-stack="row.key" v-bind="lineOf(row)">
        <PrStackActions v-bind="actionsOf(row)" @fastlane="toggle(row, $event)" @release="release(row)" />
      </PrStackRow>
    </ol>
    <template v-if="store.stack.others.length">
      <h2 id="pr-stack-others">{{ t.others }}</h2>
      <ul class="rows" aria-labelledby="pr-stack-others">
        <PrStackRow v-for="row in store.stack.others" :key="row.key" :data-claim="row.key" v-bind="foreignLine(row)">
          <PrStackActions v-bind="foreignActions(row)" @release="release(row)" />
        </PrStackRow>
      </ul>
    </template>
  </section>
</template>
<style scoped>
.stack {
  margin-bottom: 24px;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
h2 {
  margin: 0 0 10px;
  font-size: var(--text-l);
}
.head h2 {
  margin: 0;
}
.empty {
  margin: 0 0 24px;
  color: var(--muted);
}
.problem {
  margin: 0 0 10px;
  color: var(--red);
}
.rows {
  margin: 0 0 24px;
  padding: 0;
  list-style: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--surface);
}
</style>
