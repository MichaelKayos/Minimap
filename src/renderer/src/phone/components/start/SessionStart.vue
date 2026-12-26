<script setup lang="ts">
/**
 * Das Eingabefeld unter jeder Liste und an einem Pull Request (remote-control/49, 52): Die erste Nachricht beginnt eine
 * neue Session. Ort, Rechte und Modell stehen erst da, wenn man schreibt. Ohne das Recht zu starten fehlt es.
 */
import { computed } from 'vue'
import type { RemoteStart } from '../../../../../shared/remote'
import type { StartProblem } from '../../api/starts'
import { useRemoteText } from '../../composables/use-remote-text'
import { useStartForm } from '../../composables/use-start-form'
import { startProblemText } from '../../start/start-choice'
import OfferState from './OfferState.vue'
import StartOptions from './StartOptions.vue'
import StartPlace from './StartPlace.vue'
import StartDock from './StartDock.vue'
import ScreenNote from '../frame/ScreenNote.vue'
import ScreenNotice from '../frame/ScreenNotice.vue'

const props = defineProps<{
  starting: boolean
  problem: StartProblem | undefined
  /** Der Name des Projekts, das anfangs dasteht. */
  named?: string | undefined
  /** Der Pull Request, zu dem sie gehört, mit der Kennung seines Projekts. */
  pull?: { id: string; project: string } | undefined
  /** Was im leeren Feld steht, wenn hier nicht nur eine Session beginnt. */
  placeholder?: string | undefined
}>()
const emit = defineEmits<{ start: [order: Omit<RemoteStart, 'request'>] }>()
const prompt = defineModel<string>({ required: true })
const t = useRemoteText()
const { allowed, offer, failed, hint, load, choose, choice, pick, shown, place, ready, order, images } = useStartForm({
  form: props.pull?.id ?? '',
  fixed: props.pull?.project,
  named: props.named,
  starting: () => props.starting,
  prompt
})
/** Bei einem Pull Request stehen Projekt und Ordner fest. */
const where = computed(() => ({ ...place.value, ...(props.pull && { fixed: true, inPull: true, folder: undefined }) }))
function submit(): void {
  const wanted = order()
  if (wanted) emit('start', props.pull ? { ...wanted, folder: { pull: props.pull.id } } : wanted)
}
</script>

<template>
  <template v-if="allowed">
    <ScreenNote v-if="prompt || failed || (offer && !choice)">
      <OfferState :hint="hint" :offer="offer" :chosen="!!choice" :failed="failed" @retry="load" />
    </ScreenNote>
    <ScreenNotice alert :text="problem && startProblemText(problem, t)" />
    <ScreenNote v-if="starting" role="status">{{ t.starting }}</ScreenNote>
    <StartDock
      v-model="prompt"
      :images="images"
      allowed
      rests
      :ready="ready"
      :starting="starting"
      :hint="placeholder ?? t.newSession"
      @send="submit"
    >
      <template #place><StartPlace v-bind="where" @choose="choose" @pick="pick" /></template>
      <template v-if="shown" #options><StartOptions :offer="shown" :choice="choice" @pick="pick" /></template>
    </StartDock>
  </template>
</template>
