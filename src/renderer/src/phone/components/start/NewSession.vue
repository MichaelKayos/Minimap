<script setup lang="ts">
/**
 * Ein neuer Chat, noch leer: eine Idee, eine Session zu einem Pull Request oder eine, die eine andere fortsetzt. Mit der ersten Nachricht beginnt sie. Was zur Wahl steht, nennt der Rechner; er prüft es beim Start erneut.
 */
import { computed, ref } from 'vue'
import type { RemoteRow, RemoteStart } from '../../../../../shared/remote'
import type { RemotePull } from '../../../../../shared/remote/pulls'
import type { HandoverParts } from '../../../../../shared/sessions/session-handover'
import { useMessages } from '../../../composables/use-i18n'
import type { StartProblem } from '../../api/starts'
import { useRemoteText } from '../../composables/use-remote-text'
import { useStartForm } from '../../composables/use-start-form'
import StartDock from './StartDock.vue'
import type { Continuation } from '../../route'
import { startProblemText } from '../../start/start-choice'
import ChatMessage from '../chat/ChatMessage.vue'
import HandoverFields from './HandoverFields.vue'
import OfferState from './OfferState.vue'
import StartOptions from './StartOptions.vue'
import StartPlace from './StartPlace.vue'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenHeader from '../frame/ScreenHeader.vue'
import ScreenNotice from '../frame/ScreenNotice.vue'
import ScreenView from '../frame/ScreenView.vue'

const props = defineProps<{
  starting: boolean
  problem: StartProblem | undefined
  /** Die Session, die der neue Chat fortsetzt. */
  source?: (RemoteRow & Continuation) | undefined
  /** Der Pull Request, zu dem sie gehört. */
  pull?: (RemotePull & Continuation) | undefined
  /** Der Name des Projekts, das die Liste gerade zeigt; leer: alle. */
  named?: string | undefined
  /** Er beginnt als Idee, wo eine entstehen kann. */
  idea?: boolean | undefined
}>()
const emit = defineEmits<{
  start: [order: Omit<RemoteStart, 'request'>]
  back: []
  device: []
}>()
const prompt = defineModel<string>({ required: true })
const t = useRemoteText()
const messages = useMessages()
const { allowed, offer, failed, hint, load, choose, choice, pick, shown, place, ready, order, images } = useStartForm({
  form: props.source?.id ?? props.pull?.id ?? '',
  fixed: props.source?.projectId ?? props.pull?.projectId,
  named: props.named,
  source: props.source,
  idea: props.idea,
  starting: () => props.starting,
  prompt
})
const parts = ref<HandoverParts>({ ask: true, latest: true, files: false })
const ideal = computed(() => !props.pull && !props.source && choice.value?.folder === 'idea')
const greeting = computed(() => (ideal.value && !props.starting ? t.value.idea.welcome : undefined))
const title = computed(() => {
  if (props.pull) return props.pull.title
  if (props.source) return messages.value.nativeContinuation.title
  return ideal.value ? t.value.newIdea : t.value.newSession
})
/** In einem Pull Request steht der Ordner fest. */
const where = computed(() => ({ ...place.value, ...(props.pull && { folder: undefined }) }))

function submit(): void {
  const wanted = order()
  if (!wanted) return
  const source = props.source && { source: { session: props.source.id, parts: parts.value } }
  const folder = props.pull ? { pull: props.pull.id } : wanted.folder
  emit('start', { ...wanted, folder, ...source })
}
</script>

<template>
  <ScreenView>
    <template #header><ScreenHeader :title="title" @back="$emit('back')" /></template>
    <ScreenContent :class="{ greets: greeting }" :chat="!!greeting">
      <p v-if="greeting" class="welcome">{{ greeting }}</p>
      <template v-if="allowed">
        <HandoverFields v-if="source" v-model="parts" :title="source.title" :disabled="starting" />
        <OfferState :hint="hint" :offer="offer" :chosen="!!choice" :failed="failed" @retry="load" />
        <template v-if="starting">
          <ChatMessage
            :text="prompt.trim()"
            :images="images.list.length"
            :files="images.files.map(({ name }) => name)"
          />
          <p class="state" role="status">{{ t.starting }}</p>
        </template>
      </template>
    </ScreenContent>
    <template #footer>
      <ScreenNotice alert :text="problem && startProblemText(problem, t)" />
      <StartDock
        v-model="prompt"
        :allowed="allowed"
        :ready="ready"
        :starting="starting"
        :images="images"
        :focused="!source"
        @device="$emit('device')"
        @send="submit"
      >
        <template #place>
          <StartPlace v-bind="where" :fixed="!!source || !!pull" :in-pull="!!pull" @choose="choose" @pick="pick" />
        </template>
        <template v-if="shown" #options><StartOptions :offer="shown" :choice="choice" @pick="pick" /></template>
      </StartDock>
    </template>
  </ScreenView>
</template>

<style scoped>
.greets {
  display: flex;
  flex-direction: column;
}

.welcome {
  margin: auto 0;
  font-size: var(--text-page);
  font-weight: 650;
  text-align: center;
}

.state {
  margin: 12px 0 0;
  color: var(--muted);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}
</style>
