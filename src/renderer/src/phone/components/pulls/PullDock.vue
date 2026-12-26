<script setup lang="ts">
/**
 * Die Antwort auf die Frage des Autopiloten am unteren Rand eines Pull Requests. Sie beginnt eine Session in seinem
 * Worktree: gewählt, geschrieben oder beides; der Agent schreibt sie ins Ticket, nur lesen darf er dann nicht.
 */
import { computed } from 'vue'
import type { RemoteStart } from '../../../../../shared/remote'
import type { RemotePull } from '../../../../../shared/remote/pulls'
import type { StartProblem } from '../../api/starts'
import { useConnection } from '../../composables/use-connection'
import { useOffer } from '../../composables/use-offer'
import { useRemoteText } from '../../composables/use-remote-text'
import { useStartChoice } from '../../composables/use-start-choice'
import { useStartImages } from '../../composables/use-start-images'
import StartDock from '../start/StartDock.vue'
import { startProblemText, writing } from '../../start/start-choice'
import OfferState from '../start/OfferState.vue'
import StartOptions from '../start/StartOptions.vue'
import StartPlace from '../start/StartPlace.vue'
import ScreenNotice from '../frame/ScreenNotice.vue'

const props = defineProps<{
  pull: RemotePull
  /** Die Kennung des Projekts, in dem sein Worktree liegt. */
  project: string
  /** Die gewählte Antwort auf die Frage des Autopiloten. */
  answer: string
  starting: boolean
  problem: StartProblem | undefined
}>()
const emit = defineEmits<{ start: [order: Omit<RemoteStart, 'request'>]; device: [] }>()
const prompt = defineModel<string>({ required: true })
const t = useRemoteText()
const { online } = useConnection()
const { allowed, projects, project, closed, offer: listed, failed, hint, load } = useOffer({ fixed: props.project })

const offer = computed(() => listed.value && writing(listed.value))
const { choice, pick } = useStartChoice(offer)
const { images, attached } = useStartImages(props.pull.id, offer, choice)
const missing = computed(() => hint.value ?? (offer.value?.providers.length ? undefined : t.value.idea.noWriting))
const message = computed(() => [props.answer, prompt.value.trim()].filter(Boolean).join('\n\n'))
const ready = computed(() => online.value && !props.starting && !!choice.value && !!message.value)

function submit(): void {
  if (!ready.value || !choice.value) return
  const folder = { pull: props.pull.id, question: props.pull.question ?? '' }
  emit('start', { ...choice.value, folder, project: project.value, prompt: message.value, ...attached() })
}
</script>

<template>
  <div class="stand">
    <OfferState v-if="allowed" :hint="missing" :offer="offer" :chosen="!!choice" :failed="failed" @retry="load" />
    <p v-if="starting" class="starting" role="status">{{ t.starting }}</p>
  </div>
  <ScreenNotice alert :text="problem && startProblemText(problem, t)" />
  <StartDock
    v-model="prompt"
    :allowed="allowed"
    :images="images"
    rests
    :ready="ready"
    :starting="starting"
    :label="t.ownAnswer"
    :action="t.reply"
    @device="$emit('device')"
    @send="submit"
  >
    <template #place>
      <StartPlace :projects="closed ? [] : (projects ?? [])" :project="project" fixed in-pull :folder="undefined" />
    </template>
    <template v-if="offer" #options><StartOptions :offer="offer" :choice="choice" @pick="pick" /></template>
  </StartDock>
</template>

<style scoped>
.stand {
  flex: none;
  padding: 0 16px;
}

.starting {
  margin: 12px 0 0;
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
