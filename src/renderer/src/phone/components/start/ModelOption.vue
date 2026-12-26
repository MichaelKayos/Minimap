<script setup lang="ts">
/** Das Modell, gruppiert nach Anbieter; ein Anbieter, der nicht bereit ist, steht mit seinem Zustand dabei. */
import { computed } from 'vue'
import type { RemoteProvider } from '../../../../../shared/remote'
import { useMessages } from '../../../composables/use-i18n'
import { providerShortName } from '../../../sessions/session-identity'
import { useRemoteText } from '../../composables/use-remote-text'
import NativeProviderMark from '../../../components/sessions/NativeProviderMark.vue'
import ComposerChoice from '../composer/ComposerChoice.vue'
import type { StartChoice } from '../../start/start-choice'

const props = defineProps<{ providers: RemoteProvider[]; choice: StartChoice | undefined; arrow?: boolean }>()
const emit = defineEmits<{ pick: [part: Pick<StartChoice, 'provider' | 'model'>] }>()
const t = useRemoteText()
const messages = useMessages()
/** Je Anbieter seine Modelle oder, solange er nicht bereit ist, sein Zustand als Wort. */
const groups = computed(() =>
  props.providers.map(({ id, state, models }) => {
    const name = providerShortName(id, messages.value.providerSettings)
    if (state !== 'ready') return { name, missing: `${name} ${t.value.providerState[state]}`, models: [] }
    return {
      name,
      missing: undefined,
      models: models.map((model) => ({ key: `${id} ${model.id}`, provider: id, model: model.id }))
    }
  })
)
const chosenModel = computed(() => (props.choice ? `${props.choice.provider} ${props.choice.model}` : ''))
const shown = computed(() => props.choice?.model ?? t.value.provider)

function pickModel(value: string): void {
  const found = groups.value.flatMap(({ models }) => models).find(({ key }) => key === value)
  if (found) emit('pick', { provider: found.provider, model: found.model })
}
</script>

<template>
  <ComposerChoice
    v-if="groups.length"
    :label="messages.nativeOptions.model"
    :value="chosenModel"
    :shown="shown"
    :arrow="arrow"
    @pick="pickModel"
  >
    <template v-if="choice" #icon><NativeProviderMark :provider="choice.provider" /></template>
    <option v-if="!choice" value="" disabled>{{ t.provider }}</option>
    <optgroup v-for="group in groups" :key="group.name" :label="group.name">
      <option v-if="group.missing" disabled>{{ group.missing }}</option>
      <option v-for="item in group.models" :key="item.key" :value="item.key">{{ item.model }}</option>
    </optgroup>
  </ComposerChoice>
</template>
