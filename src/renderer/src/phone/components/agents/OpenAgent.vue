<script setup lang="ts">
/** Ein Agent im Ganzen, oder ein neuer: das Formular, darüber eine offene Freigabe, unten Speichern. */
import { computed, ref } from 'vue'
import { useAgent } from '../../composables/use-agent'
import { useConnection } from '../../composables/use-connection'
import { agentKey } from '../../composables/use-agents'
import { usePhone } from '../../composables/use-phone'
import { useRemoteText } from '../../composables/use-remote-text'
import { withTemplate } from '../../agents/agent-fields'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenHeader from '../frame/ScreenHeader.vue'
import ScreenNotice from '../frame/ScreenNotice.vue'
import ScreenView from '../frame/ScreenView.vue'
import LoadingState from '../ui/LoadingState.vue'
import AgentDock from './AgentDock.vue'
import AgentFields from './AgentFields.vue'
import AgentReviewCard from './AgentReviewCard.vue'

const t = useRemoteText()
const { online, device } = useConnection()
const { navigation, agents } = usePhone()
const place = navigation.route.value.agent ?? { project: '' }
const { loaded, failed, problem, acting, draft, changed, load, edit, write, discard, save, approve } = useAgent(
  place,
  agents.drafts,
  () => navigation.lost({ tab: 'device', agents: true }, t.value.agents.gone)
)
const project = computed(() => agents.projects.value?.find(({ id }) => id === place.project))
const allowed = computed(() => device.value.control && device.value.start)
const isNew = place.id === undefined
const title = computed(() => {
  if (isNew) return t.value.agents.create
  return loaded.value?.fields.name ?? project.value?.team?.agents.find(({ id }) => id === place.id)?.name ?? ''
})
const templates = computed(() => (isNew ? (project.value?.team?.templates ?? []) : []))
/** Du, jeder andere Agent des Projekts und was sonst schon eingetragen ist. */
const targets = computed(() => {
  const names = new Map([['human:owner', t.value.agents.you]])
  for (const { id, name } of project.value?.team?.agents ?? []) if (id !== place.id) names.set(`agent:${id}`, name)
  for (const target of draft.value?.fields.allowedTargets ?? []) if (!names.has(target)) names.set(target, target)
  return [...names].map(([value, label]) => ({ value, label }))
})
/** Das Speichern wartet auf ein Ja zu den Rechten. */
const asking = ref(false)
const widens = computed(() =>
  asking.value && draft.value ? t.value.agents.right[draft.value.fields.capabilityProfile] : undefined
)
const saved = ref(false)

function pickTemplate(id: string): void {
  if (!draft.value) return
  const template = templates.value.find((one) => one.id === id)
  edit({ template: id, fields: withTemplate(draft.value.fields, template) })
}
async function store(confirmed: boolean): Promise<void> {
  saved.value = false
  const { id, confirm } = await save(confirmed)
  asking.value = !!confirm
  if (id === undefined) return
  saved.value = true
  void agents.refresh()
  // Den neuen gibt es jetzt: Hier geht es mit ihm weiter, etwa zur Freigabe.
  const here = navigation.route.value.agent
  if (isNew && here && agentKey(here) === agentKey(place)) navigation.openAgent({ project: place.project, id })
}
async function release(): Promise<void> {
  await approve()
  void agents.refresh()
}
function reset(): void {
  discard()
  if (isNew) back()
}
async function reload(): Promise<void> {
  discard()
  await load()
}
const back = (): void => navigation.openAgents(place.id === undefined ? undefined : agentKey(place))
</script>

<template>
  <ScreenView>
    <template #header>
      <ScreenHeader :title="title" @back="back">
        <span v-if="project" class="truncate">{{ project.name }}</span>
      </ScreenHeader>
      <ScreenNotice alert :text="problem && t.agents.problem[problem]">
        <button v-if="problem === 'changed'" type="button" class="button quiet" @click="reload">
          {{ t.agents.reload }}
        </button>
      </ScreenNotice>
    </template>
    <ScreenContent chat>
      <LoadingState v-if="!draft" :failed="failed" @retry="load" />
      <template v-else>
        <AgentReviewCard v-if="loaded?.review && !changed" :review="loaded.review" />
        <AgentFields
          :draft="draft"
          :templates="templates"
          :targets="targets"
          :locked="acting || asking || !allowed"
          @write="write"
          @template="pickTemplate"
        />
      </template>
    </ScreenContent>
    <template v-if="draft" #footer>
      <span class="visually-hidden" role="status">{{ saved && !changed ? t.agents.saved : '' }}</span>
      <AgentDock
        :allowed="allowed"
        :changed="changed || isNew"
        :ready="!!draft.fields.name.trim()"
        :waits="!!loaded?.review"
        :widens="widens"
        :locked="acting || !online"
        @save="store"
        @discard="reset"
        @keep="asking = false"
        @approve="release"
        @device="navigation.toSettings"
      />
    </template>
  </ScreenView>
</template>
