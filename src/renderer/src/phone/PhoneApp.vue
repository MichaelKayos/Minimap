<script setup lang="ts">
/** Remote Control auf dem Handy: oben die Reiter, darunter links bzw. zuerst der gewählte, daneben oder darüber das Geöffnete. */
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import { useConnection } from './composables/use-connection'
import { useNewSession } from './composables/use-new-session'
import { usePulls } from './composables/use-pulls'
import { useInstall } from './composables/use-install'
import { useRemoteText } from './composables/use-remote-text'
import { useSessions } from './composables/use-sessions'
import { useViewFocus } from './composables/use-view-focus'
import { useWide } from './composables/use-wide'
import type { PullFilter } from './pull-list'
import type { Route } from './route'
import { startProblemText } from './start-choice'
import DisconnectedBanner from './views/DisconnectedBanner.vue'
import DeviceView from './views/DeviceView.vue'
import NewSession from './views/NewSession.vue'
import NoticeLine from './views/NoticeLine.vue'
import PairingView from './views/PairingView.vue'
import PullList from './views/PullList.vue'
import PullView from './views/PullView.vue'
import SessionList from './views/SessionList.vue'
import SessionView from './views/SessionView.vue'
import TabBar from './views/TabBar.vue'

const t = useRemoteText()
const { paired, pairing, unsaved, device } = useConnection()
const route = ref<Route>({ tab: 'sessions' })
const wide = useWide()
const settleFocus = useViewFocus(useTemplateRef('panes'))
// Hier statt in der Ansicht: Der Browser bietet den Dialog gleich nach dem Laden an.
const { installed, needsHelp, install } = useInstall()
// Über einer Session fragt nur das Formular nichts von selbst: Dann merkt die Liste, dass der Rechner wieder antwortet.
const { rows, waiting } = useSessions(() => wide.value || !route.value.session || !!route.value.form)
const session = computed(() => {
  const open = route.value.session
  return open && (rows.value?.find((row) => row.id === open.id) ?? open)
})
const pulls = usePulls(() => route.value.tab === 'pulls' && (wide.value || !route.value.pull))
const pull = computed(() => {
  const open = route.value.pull
  return open && (pulls.list.value?.rows.find((row) => row.id === open.id) ?? open)
})
/** Was in der Liste markiert ist. */
const selected = computed(() => (route.value.tab === 'pulls' ? pull.value : session.value)?.id)
const locked = computed(() => !paired.value || pairing.value)
/** Was gerade geschah, bis man weitergeht: Das Geöffnete verschwand, oder eine neue Session blieb ohne Verknüpfung. */
const news = ref<string>()
/** Filter der Pull Requests; sie überleben den Weg in einen und zurück. */
const pullChoice = reactive<{ filter: PullFilter; project: string }>({ filter: 'all', project: '' })
/** Nicht abgeschickte Texte je Session, bis die Seite neu lädt. */
const drafts = reactive(new Map<string, string>())
const draftOf = (id: string): string => drafts.get(id) ?? ''
/** Der Text kam an. Was man inzwischen weiterschrieb, bleibt. */
function clearDraft(id: string, sent: string): void {
  if (drafts.get(id) === sent) drafts.delete(id)
}
/** Das offene Formular: leer für „Neue Session“, sonst die Session, die es fortsetzt, oder der Pull Request. */
const form = computed(() => {
  const { form: open, from, into } = route.value
  return open && ((from && session.value?.id) ?? (into && pull.value?.id) ?? '')
})
/** Ob etwas offen ist; auf dem Handy verdeckt es die Liste. */
const detail = computed(() => form.value !== undefined || !!(session.value ?? pull.value))
const start = useNewSession((row, linked) => {
  // Wer das Formular inzwischen verließ, findet die Session in der Liste.
  if (form.value === start.form.value) go({ ...origin(), session: row })
  if (!linked) news.value = t.value.pulls.unlinked
})
/** Der Grund steht im Formular, zu dem er gehört, sonst über der Liste. */
const problemHere = computed(() => (form.value === start.form.value ? start.problem.value : undefined))
const source = computed(() => {
  const { from } = route.value
  return from && session.value && { ...session.value, ...from }
})
const target = computed(() => {
  const { into } = route.value
  return into && pull.value ? { ...pull.value, projectId: into } : undefined
})
/** Der Auftrag des offenen Formulars. */
const order = computed({
  get: () => start.drafts.get(form.value ?? '') ?? '',
  set: (text) => start.drafts.set(form.value ?? '', text)
})
/** Über dem Geöffneten; auf dem Handy ist die Liste dann verdeckt. */
const banner = computed(() => (detail.value ? news.value : undefined))
const notice = computed(() => {
  if (news.value) return detail.value ? undefined : news.value
  if (start.problem.value && !problemHere.value) return startProblemText(start.problem.value, t.value)
  return unsaved.value ? t.value.unsaved : undefined
})

/** `from`: die Kennung der Zeile, zu der es zurückgeht. */
function go(next: Route, from?: string): void {
  // Im Formular steht der Grund schon; endet der Start erst danach, sagt ihn die Liste.
  if (problemHere.value) start.problem.value = undefined
  route.value = next
  news.value = undefined
  void settleFocus(from)
}
/** Woher man eine Session öffnete: der Pull Request oder die Liste. */
function origin(): Route {
  const { tab, pull: from } = route.value
  return { tab, ...(from && { pull: from }) }
}
/** Zurück zu dem, worüber das Formular liegt. */
function closeForm(): void {
  const { session: continued } = route.value
  go({ ...origin(), ...(continued && { session: continued }) })
}
function leave(): void {
  go(origin())
  news.value = t.value.gone
}
function leavePull(): void {
  go({ tab: 'pulls' })
  news.value = t.value.pulls.gone
}
// Die Erweiterung ging am Rechner aus: Den Bereich gibt es nicht mehr.
watch(
  () => device.value.pulls,
  (offered) => {
    if (offered) return
    pulls.reset()
    const { tab, session: open } = route.value
    if (tab === 'pulls') go({ tab: 'sessions', ...(open && { session: open }) })
  }
)
watch(paired, (now) => {
  if (now) return
  go({ tab: 'sessions' })
  rows.value = undefined
  pulls.reset()
  drafts.clear()
  start.reset()
})
</script>

<template>
  <div class="remote">
    <PairingView v-if="locked" />
    <template v-else>
      <TabBar :tab="route.tab" :waiting="waiting.length" :pulls="device.pulls" @select="go({ tab: $event })" />
      <DisconnectedBanner />
      <NoticeLine :text="banner" />
      <div ref="panes" class="panes" :class="{ detail }">
        <div class="master">
          <NoticeLine :text="notice" />
          <SessionList
            v-if="route.tab === 'sessions'"
            :rows="rows"
            :selected="selected"
            :creating="form === ''"
            @open="go({ tab: 'sessions', session: $event })"
            @create="go({ tab: 'sessions', form: true })"
          />
          <PullList
            v-else-if="route.tab === 'pulls'"
            v-model:filter="pullChoice.filter"
            v-model:project="pullChoice.project"
            :list="pulls.list.value"
            :failed="pulls.failed.value"
            :selected="selected"
            @open="go({ tab: 'pulls', pull: $event })"
            @retry="pulls.refresh"
          />
          <DeviceView v-else :installed="installed" :needs-help="needsHelp" @install="install" />
        </div>
        <NewSession
          v-if="form !== undefined"
          :key="form"
          v-model="order"
          class="view"
          :source="source"
          :pull="target"
          :starting="start.starting.value"
          :problem="problemHere"
          @start="start.start"
          @back="closeForm"
          @device="go({ tab: 'device' })"
        />
        <SessionView
          v-else-if="session"
          :key="session.id"
          class="view"
          :session="session"
          :draft="draftOf(session.id)"
          :delivered="clearDraft"
          @update:draft="drafts.set(session.id, $event)"
          @back="go(origin(), session.id)"
          @device="go({ tab: 'device' })"
          @continue="go({ ...origin(), session, form: true, from: $event })"
          @gone="leave"
        />
        <PullView
          v-else-if="pull"
          :key="pull.id"
          class="view"
          :pull="pull"
          :rows="rows"
          @open="go({ tab: 'pulls', pull, session: $event })"
          @start="go({ tab: 'pulls', pull, form: true, into: $event })"
          @ci="pulls.noteCi(pull.id, $event)"
          @back="go({ tab: 'pulls' }, pull.id)"
          @gone="leavePull"
        />
      </div>
    </template>
  </div>
</template>
