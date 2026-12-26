<script setup lang="ts">
/**
 * Ein Pull Request zum Lesen: Stand, laufende Sessions, Beschreibung mit Tickets, Änderungen, Prüfungen und Diskussion.
 * In der Übersicht führt ein Knopf in die Session dazu; fragt der Autopilot, antwortet man dort im Eingabefeld.
 */
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import type { RemoteRow, RemoteStart } from '../../../../../shared/remote'
import type { RemotePull } from '../../../../../shared/remote/pulls'
import { usePrMessages } from '../../../composables/use-pr-messages'
import type { StartProblem } from '../../api/starts'
import { askedQuestion } from '../../pulls/asked-question'
import { useConnection } from '../../composables/use-connection'
import { useHandover } from '../../composables/use-handover'
import { usePull } from '../../composables/use-pull'
import { usePullSessions } from '../../composables/use-pull-sessions'
import { useRemoteText } from '../../composables/use-remote-text'
import { ciOf, failedNames, pullNumber, pullTabWord, stateWords } from '../../pulls/pull-words'
import type { Continuation, PullTab } from '../../route'
import LoadingState from '../ui/LoadingState.vue'
import SessionStart from '../start/SessionStart.vue'
import PullActions from './PullActions.vue'
import PullDock from './PullDock.vue'
import PullNow from './PullNow.vue'
import PullPanel from './PullPanel.vue'
import PullTabs from './PullTabs.vue'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenDock from '../frame/ScreenDock.vue'
import ScreenHeader from '../frame/ScreenHeader.vue'
import ScreenNotice from '../frame/ScreenNotice.vue'
import ScreenView from '../frame/ScreenView.vue'

const props = defineProps<{
  /** Die Zeile der Liste; sie steht da, bis die Einzelheiten geladen sind, und auch ohne sie. */
  pull: RemotePull
  /** Die Liste der Sessions; ohne ist die erste noch unterwegs. */
  rows: RemoteRow[] | undefined
  /** Eine Session dazu beginnt gerade, oder warum es nicht ging. */
  starting: boolean
  problem: StartProblem | undefined
}>()
const emit = defineEmits<{
  back: []
  gone: []
  ci: [ci: NonNullable<RemotePull['ci']>]
  /** Übergeben oder zurückgenommen: Im Backlog steht er jetzt woanders. */
  handed: []
  /** `suggested`: ein Vorschlag für die Nachricht. */
  open: [row: RemoteRow, suggested?: string]
  /** Eine neue Session dazu. */
  session: [from: Continuation, suggested?: string]
  start: [order: Omit<RemoteStart, 'request'>]
  device: []
}>()
/** Die Nachricht im Eingabefeld. */
const prompt = defineModel<string>({ required: true })
const tab = defineModel<PullTab>('tab', { required: true })
const overview = computed(() => tab.value === 'overview')
const t = useRemoteText()
const messages = usePrMessages()
const { online, device } = useConnection()
const { sessions, noWorktree, startIn } = usePullSessions(props.pull.id, () => props.rows)
const { answer, loading, failed, load } = usePull(props.pull.id, () => emit('gone'))

const {
  running: handing,
  problem: unhanded,
  hand
} = useHandover(async () => {
  await load()
  emit('handed')
})
const mayHand = computed(() => device.value.start)
/** Solange hier jemand am Pull Request arbeitet, bekommt ihn der Autopilot nicht. */
const working = computed(() => sessions.value.some(({ status }) => status === 'running' || status === 'needs-you'))

const panel = useId()
const shown = useTemplateRef<{ $el: HTMLElement }>('shown')
/** Wechselt den Reiter von einem Knopf aus, der dabei verschwindet: Der Fokus geht auf den neuen Inhalt. */
async function reveal(part: PullTab): Promise<void> {
  tab.value = part
  await nextTick()
  shown.value?.$el.focus()
}
const row = computed(() => answer.value?.row ?? props.pull)
const view = computed(() => answer.value?.view)
const checked = computed(() => ciOf(view.value?.checks))
// Die Liste zeigt danach dasselbe Wort.
watch(answer, () => {
  if (checked.value) emit('ci', checked.value)
})
const failedChecks = computed(() => failedNames(view.value?.checks))
/** Wer von den Prüfungen aus beginnt, will meist, dass sie bestehen. */
const suggested = computed(() =>
  tab.value === 'checks' && failedChecks.value.length
    ? t.value.pulls.fixChecks(failedChecks.value.join(', '))
    : undefined
)
/** Arbeitet hier schon eine Session daran, steht die Frage nur noch zum Lesen da. */
const question = computed(() => {
  if (!row.value.question) return undefined
  const asked = askedQuestion(row.value.question)
  return working.value ? { ...asked, choices: [] } : asked
})
/** Die gewählte Antwort; sie gilt nur für diese Frage. */
const picked = ref('')
watch(
  () => row.value.question,
  () => (picked.value = '')
)
/** Das Projekt, in dem die Antwort auf die Frage des Autopiloten eine Session beginnt. */
const answerIn = computed(() => (row.value.handover === 'question' && !working.value ? startIn.value : undefined))
/** Solange der Autopilot ihn hat, beginnt hier sonst nichts. */
const beginIn = computed(() => (row.value.handover ? undefined : startIn.value))
/** Der Chat zu diesem Pull Request, in dem man weiterschreibt; was dich braucht, zuerst, wie in der Liste. */
const chat = computed(() => sessions.value.find(({ kind, closed }) => kind === 'native' && !closed))
const giving = computed(() => !!row.value.ready && mayHand.value)
/** Außerhalb der Übersicht nur bei roten Prüfungen: Dort geht es darum, dass sie bestehen. */
const acts = computed(() => (overview.value || !!suggested.value) && (giving.value || !!chat.value || !!beginIn.value))
const locked = computed(() => handing.value || !online.value || working.value || props.starting)
const states = computed(() => {
  const ci = checked.value ?? row.value.ci
  return stateWords({ ...row.value, ...(ci && { ci }) }, messages.value.pullRequests, t.value.pulls)
})
const unread = computed(() => {
  if (failed.value) return t.value.pulls.oneUnread
  return view.value?.problem && t.value.pulls.problem[view.value.problem]
})
</script>

<template>
  <ScreenView>
    <template #header>
      <ScreenHeader :title="row.title" long @back="$emit('back')">
        <p class="state">
          <span v-if="row.number !== undefined">{{ pullNumber(row) }}</span>
          <span v-for="word in states" :key="word.text" :class="{ bad: word.bad }">{{ word.text }}</span>
        </p>
      </ScreenHeader>
      <PullTabs v-model="tab" :panel="panel" />
      <ScreenNotice :text="unread">
        <button type="button" class="button" :disabled="loading" @click="load">{{ t.retry }}</button>
      </ScreenNotice>
      <ScreenNotice alert :text="unhanded && t.autopilot.problem[unhanded]" />
    </template>
    <ScreenContent
      :id="panel"
      ref="shown"
      :key="tab"
      role="tabpanel"
      tabindex="0"
      :aria-label="pullTabWord(tab, messages.pullRequests)"
    >
      <PullNow
        v-if="overview"
        v-model:picked="picked"
        :handover="row.handover"
        :allowed="mayHand"
        :locked="locked"
        :question="question"
        :failed="failedChecks"
        :sessions="sessions"
        @hand="hand(row.id, $event)"
        @checks="reveal('checks')"
        @open="$emit('open', $event)"
      />
      <PullPanel v-if="view" :tab="tab" :view="view" :row="row" :no-worktree="noWorktree" />
      <LoadingState v-else-if="loading" />
    </ScreenContent>
    <template #footer>
      <ScreenDock v-if="answerIn && !overview" choice>
        <button type="button" class="button primary" @click="reveal('overview')">{{ t.reply }}</button>
      </ScreenDock>
      <PullDock
        v-else-if="answerIn"
        v-model="prompt"
        :pull="row"
        :project="answerIn"
        :answer="picked"
        :starting="starting"
        :problem="problem"
        @start="$emit('start', $event)"
        @device="$emit('device')"
      />
      <template v-else>
        <PullActions
          v-if="acts"
          :giving="giving && overview"
          :locked="locked"
          :chat="chat"
          :begin-in="beginIn"
          :waits="!online || handing"
          @give="hand(row.id, 'give')"
          @open="$emit('open', $event, suggested)"
          @begin="$emit('session', { projectId: $event }, suggested)"
        />
        <SessionStart
          v-if="beginIn"
          v-model="prompt"
          :pull="{ id: pull.id, project: beginIn }"
          :starting="starting"
          :problem="problem"
          @start="$emit('start', $event)"
        />
      </template>
    </template>
  </ScreenView>
</template>

<style scoped>
.state {
  display: flex;
  gap: 12px;
  min-width: 0;
  margin: 0;
  overflow: hidden;
}
</style>
